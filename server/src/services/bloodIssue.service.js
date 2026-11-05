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

exports.issueBlood = async (payload, staffId) => {
  const { reservationId, componentId } = payload;
  if (!reservationId || !componentId) throw new Error('Missing required fields');

  const session = await mongoose.startSession();
  session.startTransaction();
  
  try {
    const reservation = await BloodReservation.findOne({
      _id: reservationId,
      status: RESERVATION_STATUS.ACTIVE
    }).session(session);
    
    if (!reservation) {
      throw new Error('Active reservation not found');
    }

    if (reservation.componentId.toString() !== componentId.toString()) {
      throw new Error('Component does not match reservation');
    }
    
    const request = await BloodRequest.findById(reservation.bloodRequestId).session(session);
    if (!request || request.hospitalId.toString() !== reservation.hospitalId.toString()) {
      throw new Error('Invalid request or hospital ownership mismatch');
    }
    
    const patient = await Patient.findById(reservation.patientId).session(session);
    if (!patient || patient.hospitalId.toString() !== reservation.hospitalId.toString()) {
      throw new Error('Patient does not exist or does not belong to the hospital');
    }

    const component = await BloodComponent.findOneAndUpdate(
      { _id: componentId, status: BLOOD_UNIT_STATUS.RESERVED },
      { status: BLOOD_UNIT_STATUS.ISSUED },
      { new: true, session }
    );
    
    if (!component) {
      throw new Error('Component is not available for issue or already issued');
    }

    reservation.status = RESERVATION_STATUS.FULFILLED;
    await reservation.save({ session });
    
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
