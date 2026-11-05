const mongoose = require('mongoose');
const { BloodTransfer, BloodComponent, BloodBankBranch, InventoryTransaction } = require('../models');
const { BLOOD_UNIT_STATUS, TRANSFER_STATUS, TRANSACTION_TYPES } = require('../constants');
const auditService = require('./audit.service');
const sequenceService = require('./sequence.service');

exports.requestTransfer = async (payload, userContext) => {
  const { destinationBranchId, componentIds, notes } = payload;
  const { branchId: sourceBranchId, bloodBankId: sourceBloodBankId, sub: actorUserId } = userContext;

  if (!sourceBranchId || !sourceBloodBankId) {
    const err = new Error('User does not belong to a valid branch');
    err.statusCode = 403;
    throw err;
  }

  if (sourceBranchId.toString() === destinationBranchId.toString()) {
    const err = new Error('Source and destination branches must be distinct');
    err.statusCode = 400;
    throw err;
  }

  if (!componentIds || componentIds.length === 0) {
    const err = new Error('No components specified for transfer');
    err.statusCode = 400;
    throw err;
  }

  const session = await mongoose.startSession();
  session.startTransaction();

  try {
    const destBranch = await BloodBankBranch.findById(destinationBranchId).session(session);
    if (!destBranch) {
      const err = new Error('Destination branch not found');
      err.statusCode = 404;
      throw err;
    }

    const updateResult = await BloodComponent.updateMany(
      {
        _id: { $in: componentIds },
        branchId: sourceBranchId,
        status: BLOOD_UNIT_STATUS.AVAILABLE
      },
      { $set: { status: BLOOD_UNIT_STATUS.RESERVED } },
      { session }
    );

    if (updateResult.modifiedCount !== componentIds.length) {
      const err = new Error('One or more components are unavailable or not owned by the source branch');
      err.statusCode = 400;
      throw err;
    }

    const transferCode = await sequenceService.generateCode('TRF', 'BloodTransfer', 6, session);

    const transfers = await BloodTransfer.create([{
      transferCode,
      sourceBloodBankId,
      sourceBranchId,
      destinationBloodBankId: destBranch.bloodBankId,
      destinationBranchId: destBranch._id,
      componentIds,
      requestedBy: actorUserId,
      requestedAt: new Date(),
      status: TRANSFER_STATUS.REQUESTED,
      notes
    }], { session });

    const transfer = transfers[0];

    await auditService.createAuditLog({
      action: 'TRANSFER_REQUESTED',
      actorUserId,
      entityType: 'BloodTransfer',
      entityId: transfer._id,
      newValues: { componentIds, destinationBranchId }
    }, { session });

    await session.commitTransaction();
    return transfer;
  } catch (error) {
    await session.abortTransaction();
    throw error;
  } finally {
    session.endSession();
  }
};

exports.dispatchTransfer = async (transferId, payload, userContext) => {
  const { branchId: sourceBranchId, bloodBankId: sourceBloodBankId, sub: actorUserId } = userContext;

  if (!sourceBranchId || !sourceBloodBankId) {
    const err = new Error('User does not belong to a valid branch');
    err.statusCode = 403;
    throw err;
  }

  const session = await mongoose.startSession();
  session.startTransaction();

  try {
    const transfer = await BloodTransfer.findOneAndUpdate(
      {
        _id: transferId,
        sourceBranchId,
        status: { $in: [TRANSFER_STATUS.REQUESTED, TRANSFER_STATUS.APPROVED, TRANSFER_STATUS.PREPARING] }
      },
      {
        $set: {
          status: TRANSFER_STATUS.DISPATCHED,
          dispatchedBy: actorUserId,
          dispatchedAt: new Date(),
          transportDetails: payload.transportDetails || ''
        }
      },
      { new: true, session }
    );

    if (!transfer) {
      const err = new Error('Transfer not found, unauthorized, or not in a valid state for dispatch');
      err.statusCode = 404;
      throw err;
    }

    const updateResult = await BloodComponent.updateMany(
      {
        _id: { $in: transfer.componentIds },
        branchId: sourceBranchId,
        status: BLOOD_UNIT_STATUS.RESERVED
      },
      { $set: { status: BLOOD_UNIT_STATUS.TRANSFERRING } },
      { session }
    );

    if (updateResult.modifiedCount !== transfer.componentIds.length) {
      const err = new Error('One or more components are not in RESERVED state or not owned by the source branch');
      err.statusCode = 400;
      throw err;
    }

    const txs = [];
    for (const compId of transfer.componentIds) {
      const txCode = await sequenceService.generateCode('TX', 'InventoryTransaction', 8, session);
      txs.push({
        transactionCode: txCode,
        componentId: compId,
        bloodBankId: sourceBloodBankId,
        branchId: sourceBranchId,
        transactionType: TRANSACTION_TYPES.TRANSFER_OUT,
        previousStatus: BLOOD_UNIT_STATUS.RESERVED,
        newStatus: BLOOD_UNIT_STATUS.TRANSFERRING,
        performedBy: actorUserId,
        referenceType: 'BloodTransfer',
        referenceId: transfer._id,
        reason: payload.notes || 'Transfer dispatched'
      });
    }
    await InventoryTransaction.insertMany(txs, { session });

    await auditService.createAuditLog({
      action: 'TRANSFER_DISPATCHED',
      actorUserId,
      entityType: 'BloodTransfer',
      entityId: transfer._id,
      newValues: { status: TRANSFER_STATUS.DISPATCHED, transportDetails: payload.transportDetails }
    }, { session });

    await session.commitTransaction();
    return transfer;
  } catch (error) {
    await session.abortTransaction();
    throw error;
  } finally {
    session.endSession();
  }
};

exports.receiveTransfer = async (transferId, payload, userContext) => {
  const { branchId: destBranchId, bloodBankId: destBloodBankId, sub: actorUserId } = userContext;

  if (!destBranchId || !destBloodBankId) {
    const err = new Error('User does not belong to a valid branch');
    err.statusCode = 403;
    throw err;
  }

  const session = await mongoose.startSession();
  session.startTransaction();

  try {
    const transfer = await BloodTransfer.findOneAndUpdate(
      {
        _id: transferId,
        destinationBranchId: destBranchId,
        status: { $in: [TRANSFER_STATUS.DISPATCHED, TRANSFER_STATUS.IN_TRANSIT] }
      },
      {
        $set: {
          status: TRANSFER_STATUS.RECEIVED,
          receivedBy: actorUserId,
          receivedAt: new Date(),
          notes: payload.notes || undefined
        }
      },
      { new: true, session }
    );

    if (!transfer) {
      const err = new Error('Transfer not found, unauthorized, or not in a valid state for receipt');
      err.statusCode = 404;
      throw err;
    }

    const updateResult = await BloodComponent.updateMany(
      {
        _id: { $in: transfer.componentIds },
        status: BLOOD_UNIT_STATUS.TRANSFERRING
      },
      { 
        $set: { 
          status: BLOOD_UNIT_STATUS.AVAILABLE,
          branchId: destBranchId
        } 
      },
      { session }
    );

    if (updateResult.modifiedCount !== transfer.componentIds.length) {
      const err = new Error('One or more components are not in TRANSFERRING state or missing');
      err.statusCode = 400;
      throw err;
    }

    const txs = [];
    for (const compId of transfer.componentIds) {
      const txCode = await sequenceService.generateCode('TX', 'InventoryTransaction', 8, session);
      txs.push({
        transactionCode: txCode,
        componentId: compId,
        bloodBankId: destBloodBankId,
        branchId: destBranchId,
        transactionType: TRANSACTION_TYPES.TRANSFER_IN,
        previousStatus: BLOOD_UNIT_STATUS.TRANSFERRING,
        newStatus: BLOOD_UNIT_STATUS.AVAILABLE,
        performedBy: actorUserId,
        referenceType: 'BloodTransfer',
        referenceId: transfer._id,
        reason: payload.notes || 'Transfer received'
      });
    }
    await InventoryTransaction.insertMany(txs, { session });

    await auditService.createAuditLog({
      action: 'TRANSFER_RECEIVED',
      actorUserId,
      entityType: 'BloodTransfer',
      entityId: transfer._id,
      newValues: { status: TRANSFER_STATUS.RECEIVED }
    }, { session });

    await session.commitTransaction();
    return transfer;
  } catch (error) {
    await session.abortTransaction();
    throw error;
  } finally {
    session.endSession();
  }
};
