const mongoose = require('mongoose');
const { DonationCamp } = require('../models');
const { CAMP_STATUS } = require('../constants');
const { generateCode } = require('./sequence.service');
const auditService = require('./audit.service');

exports.createCamp = async (bloodBankId, branchId, staffId, data) => {
  const session = await mongoose.startSession();
  session.startTransaction();

  try {
    const campCode = await generateCode('CAMP', 'DonationCamp', 6);

    const [camp] = await DonationCamp.create([{
      ...data,
      campCode,
      bloodBankId,
      branchId,
      createdBy: staffId
    }], { session });

    await auditService.createAuditLog({
      action: 'CAMP_CREATED',
      actorUserId: staffId,
      entityType: 'DonationCamp',
      entityId: camp._id,
      newValues: { ...data, campCode, bloodBankId, branchId }
    }, { session });

    await session.commitTransaction();
    return camp;
  } catch (error) {
    await session.abortTransaction();
    throw error;
  } finally {
    session.endSession();
  }
};

exports.updateCamp = async (branchId, campId, staffId, data) => {
  const session = await mongoose.startSession();
  session.startTransaction();

  try {
    const camp = await DonationCamp.findOne({ _id: campId, branchId }).session(session);
    if (!camp) {
      const error = new Error('Camp not found or unauthorized');
      error.statusCode = 404;
      throw error;
    }

    if (data.registrationLimit && data.registrationLimit < camp.bookedCount) {
      const error = new Error('Cannot reduce capacity below current bookings');
      error.statusCode = 400;
      throw error;
    }

    const oldValues = camp.toObject();
    Object.assign(camp, data);
    await camp.save({ session });

    await auditService.createAuditLog({
      action: 'CAMP_UPDATED',
      actorUserId: staffId,
      entityType: 'DonationCamp',
      entityId: camp._id,
      oldValues,
      newValues: data
    }, { session });

    await session.commitTransaction();
    return camp;
  } catch (error) {
    await session.abortTransaction();
    throw error;
  } finally {
    session.endSession();
  }
};

exports.changeCampStatus = async (branchId, campId, staffId, newStatus) => {
  const session = await mongoose.startSession();
  session.startTransaction();

  try {
    const camp = await DonationCamp.findOne({ _id: campId, branchId }).session(session);
    if (!camp) {
      const error = new Error('Camp not found or unauthorized');
      error.statusCode = 404;
      throw error;
    }

    // Basic transitions
    const validTransitions = {
      [CAMP_STATUS.DRAFT]: [CAMP_STATUS.UPCOMING, CAMP_STATUS.ACTIVE, CAMP_STATUS.CANCELLED],
      [CAMP_STATUS.UPCOMING]: [CAMP_STATUS.ACTIVE, CAMP_STATUS.CANCELLED, CAMP_STATUS.DRAFT],
      [CAMP_STATUS.ACTIVE]: [CAMP_STATUS.COMPLETED, CAMP_STATUS.CANCELLED],
      [CAMP_STATUS.COMPLETED]: [],
      [CAMP_STATUS.CANCELLED]: []
    };

    if (!validTransitions[camp.status].includes(newStatus) && camp.status !== newStatus) {
      const error = new Error(`Cannot transition from ${camp.status} to ${newStatus}`);
      error.statusCode = 400;
      throw error;
    }

    if (camp.status === newStatus) {
      await session.abortTransaction();
      return camp;
    }

    const oldStatus = camp.status;
    camp.status = newStatus;
    await camp.save({ session });

    let action = 'CAMP_UPDATED';
    if ([CAMP_STATUS.ACTIVE, CAMP_STATUS.UPCOMING].includes(newStatus) && oldStatus === CAMP_STATUS.DRAFT) action = 'CAMP_PUBLISHED';
    if (newStatus === CAMP_STATUS.CANCELLED) action = 'CAMP_CANCELLED';
    if (newStatus === CAMP_STATUS.COMPLETED) action = 'CAMP_COMPLETED';

    await auditService.createAuditLog({
      action,
      actorUserId: staffId,
      entityType: 'DonationCamp',
      entityId: camp._id,
      oldValues: { status: oldStatus },
      newValues: { status: newStatus }
    }, { session });

    await session.commitTransaction();
    return camp;
  } catch (error) {
    await session.abortTransaction();
    throw error;
  } finally {
    session.endSession();
  }
};

exports.getCamps = async (branchId, isPublic = false, filters = {}, page = 1, limit = 20) => {
  const skip = (page - 1) * limit;
  const query = {};
  
  if (branchId) query.branchId = branchId;
  
  if (isPublic) {
    query.status = { $in: [CAMP_STATUS.UPCOMING, CAMP_STATUS.ACTIVE] };
  } else if (filters.status) {
    query.status = filters.status;
  }

  const [items, total] = await Promise.all([
    DonationCamp.find(query).sort({ startDate: 1 }).skip(skip).limit(limit).lean(),
    DonationCamp.countDocuments(query)
  ]);

  return { items, total, page, limit, totalPages: Math.ceil(total / limit) };
};

exports.getCampById = async (campId, branchId, isPublic = false) => {
  const query = { _id: campId };
  if (branchId) query.branchId = branchId;
  if (isPublic) query.status = { $in: [CAMP_STATUS.UPCOMING, CAMP_STATUS.ACTIVE] };

  const camp = await DonationCamp.findOne(query).lean();
  if (!camp) {
    const error = new Error('Camp not found');
    error.statusCode = 404;
    throw error;
  }
  return camp;
};
