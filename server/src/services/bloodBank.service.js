const mongoose = require('mongoose');
const { BloodBank, BloodBankBranch } = require('../models');
const { generateCode } = require('./sequence.service');
const auditService = require('./audit.service');
const { USER_ROLES } = require('../constants');
const { validateCoordinates, calculateDistanceKm } = require('../utils/geolocation');

exports.createBloodBank = async (data, adminId) => {
  const session = await mongoose.startSession();
  session.startTransaction();
  try {
    const bloodBank = new BloodBank({
      ...data,
      createdBy: adminId
    });
    await bloodBank.save({ session });

    await auditService.createAuditLog({
      action: 'BLOOD_BANK_CREATED',
      actorUserId: adminId,
      entityType: 'BloodBank',
      entityId: bloodBank._id,
      details: { name: bloodBank.name, registrationNumber: bloodBank.registrationNumber }
    }, { session });

    await session.commitTransaction();
    session.endSession();
    return bloodBank;
  } catch (error) {
    await session.abortTransaction();
    session.endSession();
    throw error;
  }
};

exports.getBloodBanks = async (query = {}, page = 1, limit = 20) => {
  const skip = (page - 1) * limit;
  const [banks, total, branchCounts] = await Promise.all([
    BloodBank.find(query).sort({ createdAt: -1 }).skip(skip).limit(limit).lean(),
    BloodBank.countDocuments(query),
    BloodBankBranch.aggregate([
      { $group: { _id: '$bloodBankId', count: { $sum: 1 } } }
    ])
  ]);

  const branchCountMap = new Map(branchCounts.map(b => [b._id ? b._id.toString() : '', b.count]));
  const bloodBanks = banks.map(b => ({
    ...b,
    branchCount: branchCountMap.get(b._id.toString()) || 0
  }));

  return {
    bloodBanks,
    pagination: {
      total,
      page,
      limit,
      pages: Math.ceil(total / limit),
      totalPages: Math.ceil(total / limit)
    }
  };
};

exports.getBloodBankById = async (id) => {
  const bank = await BloodBank.findById(id).lean();
  if (!bank) {
    const error = new Error('Blood Bank not found');
    error.statusCode = 404;
    throw error;
  }
  const branches = await BloodBankBranch.find({ bloodBankId: id }).lean();
  return { ...bank, branches };
};

exports.updateBloodBank = async (id, data, adminId) => {
  const session = await mongoose.startSession();
  session.startTransaction();
  try {
    const bank = await BloodBank.findByIdAndUpdate(id, { $set: data }, { new: true, session });
    if (!bank) {
      const error = new Error('Blood Bank not found');
      error.statusCode = 404;
      throw error;
    }
    
    await auditService.createAuditLog({
      action: 'BLOOD_BANK_UPDATED',
      actorUserId: adminId,
      entityType: 'BloodBank',
      entityId: bank._id,
      details: data
    }, { session });

    await session.commitTransaction();
    session.endSession();
    return bank;
  } catch (error) {
    await session.abortTransaction();
    session.endSession();
    throw error;
  }
};

exports.createBranch = async (bloodBankId, data, adminUser) => {
  const session = await mongoose.startSession();
  session.startTransaction();
  try {
    const bank = await BloodBank.findById(bloodBankId).session(session);
    if (!bank) {
      const error = new Error('Blood Bank not found');
      error.statusCode = 404;
      throw error;
    }
    
    if (adminUser.role === USER_ROLES.BLOOD_BANK_ADMIN && bank._id.toString() !== adminUser.bloodBankId.toString()) {
      const error = new Error('Not authorized to create branch for this blood bank');
      error.statusCode = 403;
      throw error;
    }

    const branchCode = await generateCode('BR', 'BranchCode', 4, session);

    const branch = new BloodBankBranch({
      ...data,
      bloodBankId,
      branchCode
    });
    await branch.save({ session });

    await auditService.createAuditLog({
      action: 'BRANCH_CREATED',
      actorUserId: adminUser.sub,
      entityType: 'BloodBankBranch',
      entityId: branch._id,
      details: { name: branch.name, branchCode }
    }, { session });

    await session.commitTransaction();
    session.endSession();
    return branch;
  } catch (error) {
    await session.abortTransaction();
    session.endSession();
    throw error;
  }
};

exports.getAllBranches = async (query = {}, page = 1, limit = 20, coords = null) => {
  const skip = (page - 1) * limit;
  const filter = { ...query };

  // If valid coordinates are provided, compute distance and sort by proximity
  if (coords && validateCoordinates(coords.latitude, coords.longitude)) {
    const userLat = Number(coords.latitude);
    const userLon = Number(coords.longitude);

    const allMatching = await BloodBankBranch.find(filter)
      .populate('bloodBankId', 'name registrationNumber city')
      .lean();

    const withDistance = allMatching.map((branch) => {
      const hasBranchCoords = validateCoordinates(branch.latitude, branch.longitude);
      const distanceKm = hasBranchCoords
        ? calculateDistanceKm(userLat, userLon, branch.latitude, branch.longitude)
        : null;
      return { ...branch, distanceKm };
    });

    withDistance.sort((a, b) => {
      if (a.distanceKm !== null && b.distanceKm !== null) return a.distanceKm - b.distanceKm;
      if (a.distanceKm !== null) return -1;
      if (b.distanceKm !== null) return 1;
      return 0;
    });

    const total = withDistance.length;
    const items = withDistance.slice(skip, skip + limit);
    return { items, pagination: { total, page, limit, pages: Math.ceil(total / limit) } };
  }

  const items = await BloodBankBranch.find(filter)
    .populate('bloodBankId', 'name registrationNumber city')
    .sort({ createdAt: -1 })
    .skip(skip)
    .limit(limit)
    .lean();
  const total = await BloodBankBranch.countDocuments(filter);
  return { items, pagination: { total, page, limit, pages: Math.ceil(total / limit) } };
};

exports.getBranches = async (bloodBankId, query = {}, page = 1, limit = 20) => {
  const skip = (page - 1) * limit;
  const filter = { ...query, bloodBankId };
  const branches = await BloodBankBranch.find(filter).skip(skip).limit(limit);
  const total = await BloodBankBranch.countDocuments(filter);
  return {
    branches,
    pagination: {
      total,
      page,
      limit,
      pages: Math.ceil(total / limit),
      totalPages: Math.ceil(total / limit)
    }
  };
};

exports.getBranchById = async (id, currentUser) => {
  const branch = await BloodBankBranch.findById(id);
  if (!branch) {
    const error = new Error('Branch not found');
    error.statusCode = 404;
    throw error;
  }
  if (currentUser.role === USER_ROLES.BLOOD_BANK_ADMIN || currentUser.role === USER_ROLES.STAFF) {
    if (currentUser.bloodBankId && branch.bloodBankId.toString() !== currentUser.bloodBankId.toString()) {
      const error = new Error('Not authorized to access this branch');
      error.statusCode = 403;
      throw error;
    }
  }
  return branch;
};

exports.updateBranch = async (id, data, adminUser) => {
  const session = await mongoose.startSession();
  session.startTransaction();
  try {
    const branchToUpdate = await BloodBankBranch.findById(id).session(session);
    if (!branchToUpdate) {
      const error = new Error('Branch not found');
      error.statusCode = 404;
      throw error;
    }
    
    if (adminUser.role === USER_ROLES.BLOOD_BANK_ADMIN) {
      if (branchToUpdate.bloodBankId.toString() !== adminUser.bloodBankId.toString()) {
        const error = new Error('Not authorized to modify this branch');
        error.statusCode = 403;
        throw error;
      }
    }

    const updatedBranch = await BloodBankBranch.findByIdAndUpdate(id, { $set: data }, { new: true, session });
    
    await auditService.createAuditLog({
      action: 'BRANCH_UPDATED',
      actorUserId: adminUser.sub,
      entityType: 'BloodBankBranch',
      entityId: id,
      details: data
    }, { session });

    await session.commitTransaction();
    session.endSession();
    return updatedBranch;
  } catch (error) {
    await session.abortTransaction();
    session.endSession();
    throw error;
  }
};
