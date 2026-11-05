const { Donor, User, Donation, Deferral, Appointment, Achievement, DonorAchievement, Certificate, BloodRequest, AuditLog } = require('../models');
const { USER_ROLES, DONOR_STATUS, DONOR_AVAILABILITY, VERIFICATION_STATUS } = require('../constants');
const eligibilityService = require('./donorEligibility.service');
const auditService = require('./audit.service');

// DTO Mappers
const toPublicDTO = (donor, user) => ({
  id: donor._id,
  displayName: user ? `${user.firstName} ${user.lastName.charAt(0)}.` : 'Anonymous',
  bloodGroup: donor.bloodGroup,
  rhFactor: donor.rhFactor,
  city: donor.city,
  state: donor.state,
  availabilityStatus: donor.availabilityStatus,
  emergencyAvailability: donor.emergencyAvailability,
  totalDonations: donor.totalDonations,
  bloodGroupVerified: donor.bloodGroupVerified,
  // No exact address, phone, email, or exact notes
});

const toPrivateDTO = (donor, user, eligibility) => ({
  id: donor._id,
  user: {
    firstName: user.firstName,
    lastName: user.lastName,
    email: user.email,
    phone: user.phone,
    avatar: user.avatar,
    emailVerified: Boolean(user.emailVerified),
    phoneVerified: Boolean(user.phoneVerified)
  },
  donorCode: donor.donorCode,
  dateOfBirth: donor.dateOfBirth,
  gender: donor.gender,
  bloodGroup: donor.bloodGroup,
  rhFactor: donor.rhFactor,
  bloodGroupVerified: donor.bloodGroupVerified,
  bloodGroupVerifiedAt: donor.bloodGroupVerifiedAt,
  donorStatus: donor.donorStatus,
  availabilityStatus: donor.availabilityStatus,
  emergencyAvailability: donor.emergencyAvailability,
  totalDonations: donor.totalDonations,
  totalPoints: donor.totalPoints || 0,
  lastDonationDate: donor.lastDonationDate,
  nextEligibleDate: donor.nextEligibleDate,
  preferredContactMethod: donor.preferredContactMethod,
  notificationPreferences: donor.notificationPreferences,
  city: donor.city,
  state: donor.state,
  postalCode: donor.postalCode,
  verificationStatus: donor.verificationStatus,
  eligibility
});

exports.getMyProfile = async (userId) => {
  const user = await User.findById(userId);
  const donor = await Donor.findOne({ userId });
  if (!donor) throw Object.assign(new Error('Donor profile not found'), { statusCode: 404 });
  const eligibility = await eligibilityService.evaluateDonorEligibility(donor);
  return toPrivateDTO(donor, user, eligibility);
};

exports.updateMyProfile = async (userId, updateData) => {
  const { firstName, lastName, phone, avatar, ...donorData } = updateData;
  
  if (firstName || lastName || phone || avatar) {
    const userUpdates = {};
    if (firstName) userUpdates.firstName = firstName;
    if (lastName) userUpdates.lastName = lastName;
    if (phone) userUpdates.phone = phone;
    if (avatar) userUpdates.avatar = avatar;
    await User.findByIdAndUpdate(userId, userUpdates);
  }

  const donor = await Donor.findOneAndUpdate({ userId }, donorData, { new: true });
  
  await auditService.createAuditLog({
    actorUserId: userId,
    action: 'DONOR_UPDATED',
    entityType: 'Donor',
    entityId: donor._id
  });

  return this.getMyProfile(userId);
};

exports.updateAvailability = async (userId, availabilityStatus) => {
  const donor = await Donor.findOneAndUpdate(
    { userId }, 
    { availabilityStatus }, 
    { new: true }
  );
  
  await auditService.createAuditLog({
    actorUserId: userId,
    action: 'DONOR_AVAILABILITY_CHANGED',
    entityType: 'Donor',
    entityId: donor._id,
    newValues: { availabilityStatus }
  });
  
  return donor;
};

exports.updateEmergencyAvailability = async (userId, emergencyAvailability) => {
  const donor = await Donor.findOne({ userId });
  if (!donor) throw Object.assign(new Error('Donor not found'), { statusCode: 404 });

  if (emergencyAvailability) {
    if (donor.donorStatus === 'SUSPENDED') throw Object.assign(new Error('Suspended account cannot enable emergency availability'), { statusCode: 400 });
    const eligibility = await eligibilityService.evaluateDonorEligibility(donor);
    if (eligibility.status === 'PERMANENTLY_DEFERRED') {
      throw Object.assign(new Error('Permanently deferred donors cannot enable emergency availability'), { statusCode: 400 });
    }
  }

  donor.emergencyAvailability = emergencyAvailability;
  await donor.save();

  await auditService.createAuditLog({
    actorUserId: userId,
    action: 'DONOR_EMERGENCY_AVAILABILITY_CHANGED',
    entityType: 'Donor',
    entityId: donor._id,
    newValues: { emergencyAvailability }
  });

  return donor;
};

exports.searchDonors = async (queryData) => {
  const { bloodGroup, city, state, availabilityStatus, emergencyAvailability, page = 1, limit = 20 } = queryData;
  
  const filter = { 
    deletedAt: { $exists: false },
    donorStatus: DONOR_STATUS.ACTIVE,
    availabilityStatus: { $ne: DONOR_AVAILABILITY.DO_NOT_CONTACT }
  };
  
  if (bloodGroup) filter.bloodGroup = bloodGroup;
  if (city) filter.city = new RegExp(city, 'i');
  if (state) filter.state = new RegExp(state, 'i');
  if (availabilityStatus) filter.availabilityStatus = availabilityStatus;
  if (emergencyAvailability !== undefined) filter.emergencyAvailability = emergencyAvailability;

  const safePage = Math.max(Number(page) || 1, 1);
  const safeLimit = Math.min(Math.max(Number(limit) || 20, 1), 100);
  const skip = (safePage - 1) * safeLimit;

  const donors = await Donor.find(filter)
    .populate('userId', 'firstName lastName')
    .sort({ totalDonations: -1, _id: 1 })
    .skip(skip)
    .limit(safeLimit)
    .lean();

  const total = await Donor.countDocuments(filter);

  return {
    items: donors.map(d => toPublicDTO(d, d.userId)),
    pagination: { page: safePage, limit: safeLimit, total, pages: Math.ceil(total / safeLimit) }
  };
};

exports.listDonors = async (filters, page = 1, limit = 20) => {
  const skip = (page - 1) * limit;
  const safeLimit = Math.min(limit, 100);
  
  // Basic query mapping for admin list
  const query = { deletedAt: { $exists: false } };
  if (filters.bloodGroup) query.bloodGroup = filters.bloodGroup;
  if (filters.donorStatus) query.donorStatus = filters.donorStatus;
  if (filters.verificationStatus) query.verificationStatus = filters.verificationStatus;

  const donors = await Donor.find(query)
    .populate('userId', 'firstName lastName email phone')
    .skip(skip)
    .limit(safeLimit)
    .lean();

  const total = await Donor.countDocuments(query);

  return {
    items: donors.map(d => ({
      id: d._id,
      userId: d.userId._id,
      firstName: d.userId.firstName,
      lastName: d.userId.lastName,
      email: d.userId.email,
      phone: d.userId.phone,
      donorCode: d.donorCode,
      bloodGroup: d.bloodGroup,
      rhFactor: d.rhFactor,
      city: d.city,
      donorStatus: d.donorStatus,
      verificationStatus: d.verificationStatus,
      totalDonations: d.totalDonations
    })),
    pagination: { page, limit: safeLimit, total, pages: Math.ceil(total / safeLimit) }
  };
};

exports.getDonorById = async (id) => {
  const donor = await Donor.findById(id).populate('userId', 'firstName lastName email phone avatar');
  if (!donor) throw Object.assign(new Error('Donor not found'), { statusCode: 404 });
  const eligibility = await eligibilityService.evaluateDonorEligibility(donor);
  return toPrivateDTO(donor, donor.userId, eligibility);
};

exports.verifyDonor = async (id, data, adminUserId) => {
  const donor = await Donor.findById(id);
  if (!donor) throw Object.assign(new Error('Donor not found'), { statusCode: 404 });

  if (donor.userId.toString() === adminUserId.toString()) {
    throw Object.assign(new Error('You cannot verify your own profile'), { statusCode: 403 });
  }

  donor.verificationStatus = data.verificationStatus;
  donor.verifiedBy = adminUserId;
  donor.verifiedAt = new Date();

  if (data.bloodGroup && data.rhFactor && data.verificationStatus === VERIFICATION_STATUS.VERIFIED) {
    donor.bloodGroup = data.bloodGroup;
    donor.rhFactor = data.rhFactor;
    donor.bloodGroupVerified = true;
    donor.bloodGroupVerifiedAt = new Date();
    donor.bloodGroupVerifiedBy = adminUserId;
  }

  await donor.save();

  await auditService.createAuditLog({
    actorUserId: adminUserId,
    action: data.verificationStatus === VERIFICATION_STATUS.VERIFIED ? 'DONOR_VERIFIED' : 'DONOR_REJECTED',
    entityType: 'Donor',
    entityId: donor._id,
    newValues: { verificationStatus: data.verificationStatus }
  });

  return donor;
};

exports.updateDonorStatus = async (id, data, adminUserId) => {
  const donor = await Donor.findById(id);
  if (!donor) throw Object.assign(new Error('Donor not found'), { statusCode: 404 });

  // Simple state machine validation
  if (donor.donorStatus === 'DEFERRED' && data.donorStatus === 'ACTIVE') {
    const eligibility = await eligibilityService.evaluateDonorEligibility(donor);
    if (!eligibility.eligible) {
      throw Object.assign(new Error('Cannot activate donor. Active deferrals exist.'), { statusCode: 400 });
    }
  }

  donor.donorStatus = data.donorStatus;
  await donor.save();

  await auditService.createAuditLog({
    actorUserId: adminUserId,
    action: 'DONOR_STATUS_CHANGED',
    entityType: 'Donor',
    entityId: donor._id,
    newValues: { donorStatus: data.donorStatus }
  });

  return donor;
};

exports.createDeferral = async (id, data, adminUserId) => {
  const donor = await Donor.findById(id);
  if (!donor) throw Object.assign(new Error('Donor not found'), { statusCode: 404 });

  if (!data.permanent && (!data.endDate || new Date(data.endDate) <= new Date(data.startDate))) {
    throw Object.assign(new Error('Temporary deferrals must have a valid future end date'), { statusCode: 400 });
  }

  const deferral = await Deferral.create({
    donorId: donor._id,
    ...data,
    createdBy: adminUserId
  });

  donor.donorStatus = 'DEFERRED';
  await donor.save();

  await auditService.createAuditLog({
    actorUserId: adminUserId,
    action: 'DONOR_DEFERRED',
    entityType: 'Donor',
    entityId: donor._id,
    newValues: { deferralId: deferral._id }
  });

  return deferral;
};

exports.getDonationHistory = async (donorId) => {
  return Donation.find({ donorId })
    .populate('bloodBankId', 'name')
    .populate('branchId', 'name city')
    .sort('-donationDate')
    .lean();
};

exports.getAppointmentHistory = async (donorId) => {
  return Appointment.find({ donorId })
    .populate('bloodBankId', 'name')
    .sort('-appointmentDate')
    .lean();
};

exports.getAchievements = async (donorId) => {
  return DonorAchievement.find({ donorId })
    .populate('achievementId')
    .lean();
};

exports.getCertificates = async (donorId) => {
  return Certificate.find({ donorId }).sort('-issueDate').lean();
};

exports.getRequestHistory = async (userId) => {
  return BloodRequest.find({ requestedBy: userId }).sort('-requestedAt').lean();
};

exports.getDonorStats = async (userId) => {
  const donor = await Donor.findOne({ userId });
  if (!donor) throw Object.assign(new Error('Donor not found'), { statusCode: 404 });
  
  const achievementsCount = await DonorAchievement.countDocuments({ donorId: donor._id });
  const certificatesCount = await Certificate.countDocuments({ donorId: donor._id });
  const eligibility = await eligibilityService.evaluateDonorEligibility(donor);

  return {
    totalDonations: donor.totalDonations,
    completedDonations: donor.totalDonations,
    lastDonationDate: donor.lastDonationDate,
    nextEligibleDate: eligibility.nextEligibleDate,
    currentAvailability: donor.availabilityStatus,
    emergencyAvailability: donor.emergencyAvailability,
    achievementsCount,
    certificatesCount
  };
};

exports.getDonorHistoryTimeline = async (donorId) => {
  const deferrals = await Deferral.find({ donorId }).lean();
  const donations = await Donation.find({ donorId }).lean();
  const achievements = await DonorAchievement.find({ donorId }).populate('achievementId').lean();
  
  // Merging and sorting events
  const timeline = [];
  deferrals.forEach(d => timeline.push({ type: 'DEFERRAL', date: d.createdAt, data: d }));
  donations.forEach(d => timeline.push({ type: 'DONATION', date: d.donationDate, data: d }));
  achievements.forEach(a => timeline.push({ type: 'ACHIEVEMENT', date: a.awardedAt, data: a }));

  return timeline.sort((a, b) => new Date(b.date) - new Date(a.date));
};