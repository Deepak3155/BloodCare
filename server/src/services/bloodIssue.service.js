const mongoose = require('mongoose');
const { BloodReservation, BloodComponent, BloodIssue, BloodRequest, InventoryTransaction, Patient } = require('../models');
const { RESERVATION_STATUS, BLOOD_UNIT_STATUS, TRANSACTION_TYPES, REQUEST_STATUS, ISSUE_STATUS } = require('../constants');
const auditService = require('./audit.service');

const generateIssueCode = async (session) => {
  const count = await BloodIssue.countDocuments({}, { session });
  return `ISS-${new Date().getFullYear()}-${(count + 1).toString().padStart(6, '0')}`;
};

const generateTxCode = async (session) => {
  const count = await InventoryTransaction.countDocuments({}, { session });
  return `TX-${new Date().getFullYear()}-${(count + 1).toString().padStart(8, '0')}`;
};

exports.issueBlood = async (payload, staffId, user = null) => {
  const { reservationId, componentId } = payload;
  if (!reservationId || !componentId) throw new Error('Missing required fields');

  const session = await mongoose.startSession();
  session.startTransaction();
  
  try {
    const reservation = await BloodReservation.findOneAndUpdate(
      { _id: reservationId, status: RESERVATION_STATUS.ACTIVE },
      { status: RESERVATION_STATUS.FULFILLED },
      { new: true, session }
    );
    
    if (!reservation) {
      throw Object.assign(new Error('Active reservation not found or already fulfilled'), { statusCode: 400 });
    }

    if (reservation.componentId.toString() !== componentId.toString()) {
      throw Object.assign(new Error('Component does not match reservation'), { statusCode: 400 });
    }
    
    const request = await BloodRequest.findById(reservation.bloodRequestId).session(session);
    if (!request || request.hospitalId.toString() !== reservation.hospitalId.toString()) {
      throw Object.assign(new Error('Invalid request or hospital ownership mismatch'), { statusCode: 400 });
    }
    
    const patient = await Patient.findById(reservation.patientId).session(session);
    if (!patient || patient.hospitalId.toString() !== reservation.hospitalId.toString()) {
      throw Object.assign(new Error('Patient does not exist or does not belong to the hospital'), { statusCode: 400 });
    }

    const component = await BloodComponent.findOneAndUpdate(
      { _id: componentId, status: BLOOD_UNIT_STATUS.RESERVED },
      { status: BLOOD_UNIT_STATUS.ISSUED },
      { new: true, session }
    );
    if (!component) {
      throw Object.assign(new Error('Component is not available for issue or already issued'), { statusCode: 400 });
    }

    if (component.expiryDate && new Date(component.expiryDate) <= new Date()) {
      throw Object.assign(new Error('Cannot issue expired blood component'), { statusCode: 400 });
    }

    if (user && user.role === 'STAFF') {
      if (!user.branchId || (component.branchId && component.branchId.toString() !== user.branchId.toString())) {
        throw Object.assign(new Error('Access denied: Staff restricted to assigned branch'), { statusCode: 403 });
      }
      if (!user.bloodBankId || (component.bloodBankId && component.bloodBankId.toString() !== user.bloodBankId.toString())) {
        throw Object.assign(new Error('Access denied: Staff restricted to assigned blood bank'), { statusCode: 403 });
      }
    }

    if (user && user.role === 'BLOOD_BANK_ADMIN') {
      if (!user.bloodBankId || (component.bloodBankId && component.bloodBankId.toString() !== user.bloodBankId.toString())) {
        throw Object.assign(new Error('Access denied: Blood bank admin restricted to assigned blood bank'), { statusCode: 403 });
      }
    }
    
    request.fulfilledUnits = (request.fulfilledUnits || 0) + 1;
    if (request.fulfilledUnits >= request.unitsRequested) {
      request.status = REQUEST_STATUS.FULFILLED;
    } else {
      request.status = REQUEST_STATUS.PARTIALLY_FULFILLED;
    }
    await request.save({ session });

    const issueCode = await generateIssueCode(session);
    const bloodIssueArray = await BloodIssue.create([{
      issueCode,
      bloodRequestId: request._id,
      reservationId: reservation._id,
      hospitalId: request.hospitalId,
      patientId: request.patientId,
      componentId: component._id,
      issuedBy: staffId,
      issueStatus: ISSUE_STATUS.ISSUED
    }], { session });
    
    const bloodIssue = bloodIssueArray[0];

    const txCode = await generateTxCode(session);
    await InventoryTransaction.create([{
      transactionCode: txCode,
      bloodBankId: component.bloodBankId,
      componentId: component._id,
      transactionType: TRANSACTION_TYPES.ISSUED,
      performedBy: staffId,
      branchId: component.branchId,
      referenceType: 'BloodIssue',
      referenceId: bloodIssue._id,
      reason: `Issued for request ${request.requestCode}`
    }], { session });

    await auditService.createAuditLog({
      action: 'BLOOD_ISSUED',
      actorUserId: staffId,
      entityType: 'BloodIssue',
      entityId: bloodIssue._id,
      newValues: { 
        reservationId: reservation._id,
        componentId: component._id
      }
    }, { session });

    await session.commitTransaction();
    return bloodIssue;
  } catch (error) {
    await session.abortTransaction();
    throw error;
  } finally {
    session.endSession();
  }
};
