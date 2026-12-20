const mongoose = require('mongoose');
const {
  Donor, Donation, BloodComponent, BloodRequest, BloodTransfer,
  EmergencyRequest, Hospital, DonationCamp, MonetaryDonation, DonorAchievement,
  BloodBank, AuditLog
} = require('../models');

// Helper to construct scope query based on RBAC
const getScopeQuery = (user, branchIdFilter) => {
  const query = {};
  if (user.role === 'SUPER_ADMIN') {
    if (branchIdFilter) query.branchId = new mongoose.Types.ObjectId(branchIdFilter);
  } else if (user.role === 'BLOOD_BANK_ADMIN') {
    query.bloodBankId = user.bloodBankId;
    if (branchIdFilter) query.branchId = new mongoose.Types.ObjectId(branchIdFilter);
  } else if (user.role === 'STAFF') {
    query.bloodBankId = user.bloodBankId;
    // Staff may be restricted to a specific branch if branchId is set on their profile
    if (user.branchId) query.branchId = user.branchId;
    else if (branchIdFilter) query.branchId = new mongoose.Types.ObjectId(branchIdFilter);
  } else {
    // If somehow a non-admin gets here
    query._id = null; // force empty
  }
  return query;
};

// Date range helper
const getDateQuery = (startDate, endDate, dateField = 'createdAt') => {
  const dateQuery = {};
  if (startDate) dateQuery.$gte = new Date(startDate);
  if (endDate) dateQuery.$lte = new Date(endDate);
  return Object.keys(dateQuery).length ? { [dateField]: dateQuery } : {};
};

exports.getDashboardSummary = async (user, filters = {}) => {
  const scope = getScopeQuery(user, filters.branchId);
  const dateQ = getDateQuery(filters.startDate, filters.endDate);

  const isSuperAdmin = user.role === 'SUPER_ADMIN';

  const [
    totalDonors,
    donationsCompleted,
    availableComponents,
    pendingRequests,
    monetaryTotal,
    registeredBloodBanks,
    registeredHospitals,
    activeBloodRequests,
    pendingRequestsCount,
    approvedReservedRequestsCount,
    fulfilledRequestsCount,
    emergencyRequestsCount,
    recentActivity,
    hospitalsOverview
  ] = await Promise.all([
    Donor.countDocuments({ ...dateQ }),
    Donation.countDocuments({ ...scope, ...dateQ, collectionStatus: 'COLLECTED' }),
    BloodComponent.countDocuments({ ...scope, ...getDateQuery(filters.startDate, filters.endDate, 'expiryDate'), status: 'AVAILABLE' }),
    BloodRequest.countDocuments({ ...scope, ...dateQ, status: { $in: ['SUBMITTED', 'PENDING', 'UNDER_REVIEW'] } }),
    MonetaryDonation.aggregate([
      { $match: { status: 'COMPLETED', ...dateQ } },
      { $group: { _id: '$currency', total: { $sum: '$amount' } } }
    ]),
    // Platform-wide counts (for Super Admin)
    isSuperAdmin ? BloodBank.countDocuments({}) : 0,
    isSuperAdmin ? Hospital.countDocuments({}) : 0,
    BloodRequest.countDocuments({ 
      ...scope, 
      status: { $in: ['SUBMITTED', 'PENDING', 'UNDER_REVIEW', 'APPROVED', 'PARTIALLY_RESERVED', 'RESERVED', 'PARTIALLY_FULFILLED'] } 
    }),
    // Request status breakdown (distinct statuses, separating emergency severity)
    BloodRequest.countDocuments({ ...scope, status: { $in: ['SUBMITTED', 'PENDING', 'UNDER_REVIEW'] } }),
    BloodRequest.countDocuments({ ...scope, status: { $in: ['APPROVED', 'PARTIALLY_RESERVED', 'RESERVED'] } }),
    BloodRequest.countDocuments({ ...scope, status: 'FULFILLED' }),
    EmergencyRequest.countDocuments({ status: { $in: ['OPEN', 'MATCHING', 'PARTIALLY_FULFILLED'] } }),
    // Persisted activity from AuditLog for Super Admin
    isSuperAdmin
      ? AuditLog.find({}).sort({ timestamp: -1 }).limit(10).populate('actorUserId', 'firstName lastName email role').lean()
      : [],
    // Concise hospital overview for Super Admin
    isSuperAdmin
      ? Hospital.find({}).sort({ createdAt: -1 }).limit(6).select('hospitalCode legalName displayName city state verificationStatus status createdAt').lean()
      : []
  ]);

  return {
    totalDonors,
    donationsCompleted,
    availableComponents,
    pendingRequests,
    revenue: monetaryTotal,
    // Enterprise platform KPIs
    registeredBloodBanks,
    registeredHospitals,
    registeredDonors: totalDonors,
    activeBloodRequests,
    requestBreakdown: {
      pending: pendingRequestsCount,
      approvedReserved: approvedReservedRequestsCount,
      fulfilled: fulfilledRequestsCount,
      emergency: emergencyRequestsCount
    },
    recentActivity,
    hospitalsOverview
  };
};

exports.getInventoryReport = async (user, filters = {}) => {
  const scope = getScopeQuery(user, filters.branchId);
  const match = { ...scope };
  if (filters.bloodGroup) match.bloodGroup = filters.bloodGroup;
  if (filters.componentType) match.componentType = filters.componentType;
  if (filters.status) match.status = filters.status;

  const inventoryStats = await BloodComponent.aggregate([
    { $match: match },
    { $group: {
      _id: {
        bloodGroup: '$bloodGroup',
        rhFactor: '$rhFactor',
        componentType: '$componentType',
        status: '$status'
      },
      count: { $sum: 1 },
      volume: { $sum: '$volume' }
    }},
    { $sort: { '_id.bloodGroup': 1, '_id.componentType': 1, '_id.status': 1 } }
  ]);

  return inventoryStats.map(stat => ({
    bloodGroup: stat._id.bloodGroup,
    rhFactor: stat._id.rhFactor,
    componentType: stat._id.componentType,
    status: stat._id.status,
    count: stat.count,
    volume: stat.volume
  }));
};

exports.getDonationReport = async (user, filters = {}) => {
  const scope = getScopeQuery(user, filters.branchId);
  const match = { ...scope, ...getDateQuery(filters.startDate, filters.endDate, 'donationDate') };
  if (filters.bloodGroup) match.bloodGroup = filters.bloodGroup;
  if (filters.status) match.collectionStatus = filters.status;

  const donationStats = await Donation.aggregate([
    { $match: match },
    { $group: {
      _id: {
        status: '$collectionStatus',
        bloodGroup: '$bloodGroup'
      },
      count: { $sum: 1 },
      totalVolume: { $sum: '$collectionVolume' }
    }},
    { $sort: { '_id.status': 1, '_id.bloodGroup': 1 } }
  ]);

  return donationStats;
};

exports.getBloodRequestReport = async (user, filters = {}) => {
  const scope = getScopeQuery(user, filters.branchId);
  const match = { ...scope, ...getDateQuery(filters.startDate, filters.endDate, 'requestDate') };

  return await BloodRequest.aggregate([
    { $match: match },
    { $group: {
      _id: {
        status: '$status',
        priority: '$priority'
      },
      count: { $sum: 1 }
    }}
  ]);
};

exports.getEmergencyRequestReport = async (user, filters = {}) => {
  const scope = getScopeQuery(user, filters.branchId);
  const match = { ...scope, ...getDateQuery(filters.startDate, filters.endDate) };

  return await EmergencyRequest.aggregate([
    { $match: match },
    { $group: {
      _id: {
        status: '$status',
        bloodGroup: '$bloodGroup'
      },
      count: { $sum: 1 },
      unitsRequired: { $sum: '$unitsRequired' }
    }}
  ]);
};

exports.getTransferReport = async (user, filters = {}) => {
  const scope = getScopeQuery(user, filters.branchId); // For transfers, we must match source or destination branch
  const match = { ...getDateQuery(filters.startDate, filters.endDate, 'transferDate') };
  
  if (scope.bloodBankId) {
    match.$or = [
      { sourceBloodBankId: scope.bloodBankId },
      { destinationBloodBankId: scope.bloodBankId }
    ];
  }
  if (scope.branchId) {
    match.$or = [
      { sourceBranchId: scope.branchId },
      { destinationBranchId: scope.branchId }
    ];
  }

  return await BloodTransfer.aggregate([
    { $match: match },
    { $group: {
      _id: '$status',
      count: { $sum: 1 }
    }}
  ]);
};

exports.getDonorReport = async (user, filters = {}) => {
  const match = { ...getDateQuery(filters.startDate, filters.endDate) };
  if (filters.bloodGroup) match.bloodGroup = filters.bloodGroup;

  return await Donor.aggregate([
    { $match: match },
    { $group: {
      _id: {
        bloodGroup: '$bloodGroup',
        status: '$donorStatus'
      },
      count: { $sum: 1 },
      totalDonations: { $sum: '$totalDonations' },
      avgPoints: { $avg: '$totalPoints' }
    }}
  ]);
};

exports.getCampReport = async (user, filters = {}) => {
  const scope = getScopeQuery(user, filters.branchId);
  const match = { ...scope, ...getDateQuery(filters.startDate, filters.endDate, 'startDate') };

  return await DonationCamp.aggregate([
    { $match: match },
    { $group: {
      _id: '$status',
      count: { $sum: 1 },
      totalCapacity: { $sum: '$expectedDonors' },
      totalBooked: { $sum: '$bookedCount' }
    }}
  ]);
};

exports.getHospitalReport = async (user, filters = {}) => {
  const match = { ...getDateQuery(filters.startDate, filters.endDate) };

  return await Hospital.aggregate([
    { $match: match },
    { $group: {
      _id: '$verificationStatus',
      count: { $sum: 1 }
    }}
  ]);
};

exports.getMonetaryDonationReport = async (user, filters = {}) => {
  const match = { 
    status: 'COMPLETED', 
    ...getDateQuery(filters.startDate, filters.endDate, 'donatedAt') 
  };

  return await MonetaryDonation.aggregate([
    { $match: match },
    { $group: {
      _id: {
        purpose: '$purpose',
        currency: '$currency'
      },
      count: { $sum: 1 },
      totalAmount: { $sum: '$amount' }
    }}
  ]);
};

exports.getAchievementReport = async (user, filters = {}) => {
  const match = { ...getDateQuery(filters.startDate, filters.endDate, 'awardedAt') };

  return await DonorAchievement.aggregate([
    { $match: match },
    { $group: {
      _id: '$achievementId',
      earnedCount: { $sum: 1 }
    }},
    { $lookup: {
      from: 'achievements',
      localField: '_id',
      foreignField: '_id',
      as: 'achievementDetails'
    }},
    { $unwind: '$achievementDetails' },
    { $project: {
      _id: 1,
      earnedCount: 1,
      name: '$achievementDetails.name',
      points: '$achievementDetails.points'
    }},
    { $sort: { earnedCount: -1 } }
  ]);
};
