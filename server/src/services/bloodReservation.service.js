const mongoose = require('mongoose');
const { BloodReservation, BloodUnit, BloodComponent, BloodRequest, InventoryTransaction } = require('../models');
const { RESERVATION_STATUS, BLOOD_UNIT_STATUS, TRANSACTION_TYPES, REQUEST_STATUS } = require('../constants');
const auditService = require('./audit.service');

const generateTxCode = async (session) => {
  const count = await InventoryTransaction.countDocuments({}, { session });
  return `TX-${new Date().getFullYear()}-${(count + 1).toString().padStart(8, '0')}`;
};

exports.reserveInventory = async (requestId, { componentId }, staffId, hospitalId, user) => {
  const session = await mongoose.startSession();
  session.startTransaction();
  try {
    const request = await BloodRequest.findOneAndUpdate(
      { 
        _id: requestId, 
        status: { $nin: [REQUEST_STATUS.CANCELLED, REQUEST_STATUS.FULFILLED, REQUEST_STATUS.REJECTED] },
        $expr: { $lt: ["$reservedUnits", "$unitsRequested"] } 
      },
      { 
        $inc: { reservedUnits: 1 },
        $set: { status: REQUEST_STATUS.PARTIALLY_RESERVED } 
      },
      { new: true, session }
    );
    if (!request) throw Object.assign(new Error('Blood Request not found, already cancelled/fulfilled, or fully reserved already'), { statusCode: 400 });

    // Role-based branch and blood bank scoping enforcement
    if (user) {
      if (user.role === 'STAFF') {
        if (user.branchId) {
          if (request.branchId && request.branchId.toString() !== user.branchId.toString()) {
            throw Object.assign(new Error('Access denied: Staff cannot reserve for requests assigned to another branch'), { statusCode: 403 });
          }
        }
      } else if (user.role === 'BLOOD_BANK_ADMIN') {
        if (!user.bloodBankId) {
          throw Object.assign(new Error('Access denied: Blood Bank Admin has no blood bank assignment'), { statusCode: 403 });
        }
        if (request.bloodBankId && request.bloodBankId.toString() !== user.bloodBankId.toString()) {
          throw Object.assign(new Error('Access denied: Blood Bank Admin cannot reserve for requests of another blood bank'), { statusCode: 403 });
        }
      }
    }
    
    // Check component branch ownership before lock
    const compCheck = await BloodComponent.findById(componentId).session(session);
    if (!compCheck) {
      throw Object.assign(new Error('Component not found'), { statusCode: 404 });
    }

    if (user) {
      if (user.role === 'STAFF') {
        if (user.branchId && compCheck.branchId?.toString() !== user.branchId.toString()) {
          throw Object.assign(new Error('Access denied: Staff cannot reserve components belonging to another branch'), { statusCode: 403 });
        }
      } else if (user.role === 'BLOOD_BANK_ADMIN') {
        if (user.bloodBankId && compCheck.bloodBankId?.toString() !== user.bloodBankId.toString()) {
          throw Object.assign(new Error('Access denied: Cannot reserve components outside your blood bank'), { statusCode: 403 });
        }
      }
    }

    // Attempt Atomic Lock on the single Component 
    // Must be AVAILABLE and Not Expired
    const component = await BloodComponent.findOneAndUpdate(
      { _id: componentId, status: BLOOD_UNIT_STATUS.AVAILABLE, expiryDate: { $gt: new Date() } },
      { status: BLOOD_UNIT_STATUS.RESERVED },
      { new: true, session }
    );

    if (!component) {
      throw Object.assign(new Error('Component is no longer AVAILABLE, already RESERVED, or expired. Race condition averted.'), { statusCode: 400 });
    }

    const resCount = await BloodReservation.countDocuments().session(session);
    const settingsService = require('./settings.service');
    const expiryHours = await settingsService.getSettingValue('RESERVATION_EXPIRY_HOURS', request.bloodBankId, 24);

    const reservation = await BloodReservation.create([{
      reservationCode: `RES-${Date.now().toString().slice(-4)}-${resCount + 1}`,
      bloodRequestId: request._id,
      hospitalId: request.hospitalId,
      patientId: request.patientId,
      componentId: component._id,
      reservedBy: staffId,
      expiresAt: new Date(Date.now() + expiryHours * 60 * 60 * 1000),
      status: RESERVATION_STATUS.ACTIVE
    }], { session });

    await InventoryTransaction.create([{
      transactionCode: await generateTxCode(session),
      bloodBankId: component.bloodBankId,
      componentId: component._id,
      transactionType: TRANSACTION_TYPES.RESERVED,
      performedBy: staffId,
      branchId: component.branchId,
      referenceType: 'BloodReservation',
      referenceId: reservation[0]._id,
      reason: `Reserved for request ${request.requestCode}`
    }], { session });

    // Update Request Status to RESERVED if fulfilled
    if (request.reservedUnits === request.unitsRequested) {
      request.status = REQUEST_STATUS.RESERVED;
      await request.save({ session });
    }

    await auditService.createAuditLog({ action: 'INVENTORY_RESERVED', actorUserId: staffId, entityType: 'BloodComponent', entityId: component._id, newValues: { reservationId: reservation[0]._id, notes: 'Component reserved successfully' } }, { session });

    await session.commitTransaction();
    return reservation[0];
  } catch (error) {
    await session.abortTransaction();
    throw error;
  } finally {
    session.endSession();
  }
};

exports.releaseReservation = async (reservationId, staffId, reason = 'Manually released by staff') => {
  const session = await mongoose.startSession();
  session.startTransaction();
  try {
    const reservation = await BloodReservation.findOneAndUpdate(
      { _id: reservationId, status: RESERVATION_STATUS.ACTIVE },
      { status: RESERVATION_STATUS.RELEASED, releasedAt: new Date(), releaseReason: reason },
      { new: true, session }
    );
    if (!reservation) {
      throw new Error('Active reservation not found or already released/fulfilled');
    }

    if (reservation.componentId) {
      const comp = await BloodComponent.findOneAndUpdate(
        { _id: reservation.componentId, status: BLOOD_UNIT_STATUS.RESERVED },
        { status: BLOOD_UNIT_STATUS.AVAILABLE },
        { new: true, session }
      );
      if (!comp) {
        throw Object.assign(new Error('Cannot release component: Component is not in RESERVED status or already ISSUED'), { statusCode: 400 });
      }
      const txCode = await generateTxCode(session);
      await InventoryTransaction.create([{
        transactionCode: txCode,
        bloodBankId: comp.bloodBankId,
        branchId: comp.branchId,
        componentId: reservation.componentId,
        transactionType: TRANSACTION_TYPES.RELEASED,
        performedBy: staffId,
        referenceType: 'BloodReservation',
        referenceId: reservation._id,
        reason
      }], { session });
    } else if (reservation.bloodUnitId) {
      const unit = await BloodUnit.findOneAndUpdate(
        { _id: reservation.bloodUnitId, status: BLOOD_UNIT_STATUS.RESERVED },
        { status: BLOOD_UNIT_STATUS.AVAILABLE },
        { new: true, session }
      );
      if (!unit) {
        throw Object.assign(new Error('Cannot release unit: Unit is not in RESERVED status or already ISSUED'), { statusCode: 400 });
      }
      const txCode = await generateTxCode(session);
      await InventoryTransaction.create([{
        transactionCode: txCode,
        bloodBankId: unit.bloodBankId,
        branchId: unit.branchId,
        bloodUnitId: reservation.bloodUnitId,
        transactionType: TRANSACTION_TYPES.RELEASED,
        performedBy: staffId,
        referenceType: 'BloodReservation',
        referenceId: reservation._id,
        reason
      }], { session });
    }

    // Decrement reservedUnits on request
    await BloodRequest.updateOne(
      { _id: reservation.bloodRequestId, reservedUnits: { $gt: 0 } },
      { $inc: { reservedUnits: -1 } },
      { session }
    );

    await auditService.createAuditLog(
      {
        action: 'INVENTORY_RELEASED',
        actorUserId: staffId,
        entityType: 'BloodReservation',
        entityId: reservation._id,
        newValues: { reason }
      },
      { session }
    );

    await session.commitTransaction();
    return reservation;
  } catch (error) {
    await session.abortTransaction();
    throw error;
  } finally {
    session.endSession();
  }
};