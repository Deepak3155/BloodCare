const { BloodUnit, BloodComponent } = require('../models');
const { BLOOD_UNIT_STATUS } = require('../constants');

exports.getAvailability = async (filters = {}, user = null) => {
  const now = new Date();
  const match = { 
    status: BLOOD_UNIT_STATUS.AVAILABLE, 
    expiryDate: { $gt: now },
    bloodGroup: { $exists: true, $nin: [null, '', 'UNKNOWN'] },
    rhFactor: { $exists: true, $nin: [null, '', 'UNKNOWN'] }
  };
  if (filters.bloodGroup) match.bloodGroup = filters.bloodGroup;

  let branchIdFilter = filters.branchId;
  let bloodBankIdFilter = filters.bloodBankId;

  if (user) {
    if (user.role === 'STAFF' && user.branchId) {
      branchIdFilter = user.branchId;
    } else if (user.role === 'BLOOD_BANK_ADMIN' && user.bloodBankId) {
      bloodBankIdFilter = user.bloodBankId;
    }
  }

  if (branchIdFilter) match.branchId = branchIdFilter;
  if (bloodBankIdFilter) match.bloodBankId = bloodBankIdFilter;

  const branchFilter = branchIdFilter ? { branchId: branchIdFilter } : (bloodBankIdFilter ? { bloodBankId: bloodBankIdFilter } : {});

  // Group by blood group and component type
  const [units, components, statusCounts, latestComponent] = await Promise.all([
    BloodUnit.aggregate([
      { $match: match },
      { $group: { _id: { bloodGroup: "$bloodGroup", rhFactor: "$rhFactor" }, count: { $sum: 1 } } }
    ]),
    BloodComponent.aggregate([
      { $match: match },
      { $group: { _id: { bloodGroup: "$bloodGroup", rhFactor: "$rhFactor", componentType: "$componentType" }, count: { $sum: 1 } } }
    ]),
    BloodComponent.aggregate([
      { $match: branchFilter },
      { $group: { _id: "$status", count: { $sum: 1 } } }
    ]),
    BloodComponent.findOne(branchFilter).sort({ updatedAt: -1 }).select('updatedAt').lean()
  ]);

  const statusBreakdown = {
    AVAILABLE: 0,
    RESERVED: 0,
    QUARANTINED: 0,
    EXPIRED: 0,
    OTHER: 0
  };

  statusCounts.forEach((sc) => {
    if (statusBreakdown[sc._id] !== undefined) {
      statusBreakdown[sc._id] += sc.count;
    } else if (sc._id === BLOOD_UNIT_STATUS.TESTING) {
      statusBreakdown.QUARANTINED += sc.count;
    } else {
      statusBreakdown.OTHER += sc.count;
    }
  });

  const lastUpdated = latestComponent?.updatedAt 
    ? new Date(latestComponent.updatedAt).toISOString() 
    : now.toISOString();

  return { units, components, statusBreakdown, lastUpdated };
};

exports.getInventoryList = async (filters = {}, page = 1, limit = 50, user = null) => {
  const skip = (page - 1) * limit;
  const match = {};
  if (filters.status) match.status = filters.status;
  if (filters.bloodGroup) match.bloodGroup = filters.bloodGroup;
  if (filters.rhFactor) match.rhFactor = filters.rhFactor;
  if (filters.componentType) match.componentType = filters.componentType;

  if (user) {
    if (user.role === 'STAFF') {
      if (user.branchId) match.branchId = user.branchId;
    } else if (user.role === 'BLOOD_BANK_ADMIN') {
      if (user.bloodBankId) match.bloodBankId = user.bloodBankId;
      if (filters.branchId) match.branchId = filters.branchId;
    } else if (user.role === 'SUPER_ADMIN') {
      if (filters.branchId) match.branchId = filters.branchId;
      if (filters.bloodBankId) match.bloodBankId = filters.bloodBankId;
    }
  } else {
    if (filters.branchId) match.branchId = filters.branchId;
  }
  
  const [items, total] = await Promise.all([
    BloodComponent.find(match).populate('branchId').sort({ expiryDate: 1 }).skip(skip).limit(limit).lean(),
    BloodComponent.countDocuments(match)
  ]);
  
  return { items, total, page, limit, totalPages: Math.ceil(total / limit) };
};