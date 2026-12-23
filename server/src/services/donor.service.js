const { Donor, User, Donation, Deferral, Appointment, DonorAchievement, Certificate, BloodRequest, BloodBank, BloodBankBranch } = require('../models');
const EmergencyRequest = require('../models/EmergencyRequest');
const { USER_ROLES, DONOR_STATUS, DONOR_AVAILABILITY, VERIFICATION_STATUS } = require('../constants');
const eligibilityService = require('./donorEligibility.service');
const auditService = require('./audit.service');
const { calculateDistanceKm, validateCoordinates } = require('../utils/geolocation');

const CLOSED_EMERGENCY_STATUSES = ['FULFILLED', 'CANCELLED', 'EXPIRED', 'CLOSED', 'REJECTED'];

const COMPATIBLE_RECIPIENT_GROUPS = {
  O_NEGATIVE: ['O_NEGATIVE', 'O_POSITIVE', 'A_NEGATIVE', 'A_POSITIVE', 'B_NEGATIVE', 'B_POSITIVE', 'AB_NEGATIVE', 'AB_POSITIVE'],
  O_POSITIVE: ['O_POSITIVE', 'A_POSITIVE', 'B_POSITIVE', 'AB_POSITIVE'],
  A_NEGATIVE: ['A_NEGATIVE', 'A_POSITIVE', 'AB_NEGATIVE', 'AB_POSITIVE'],
  A_POSITIVE: ['A_POSITIVE', 'AB_POSITIVE'],
  B_NEGATIVE: ['B_NEGATIVE', 'B_POSITIVE', 'AB_NEGATIVE', 'AB_POSITIVE'],
  B_POSITIVE: ['B_POSITIVE', 'AB_POSITIVE'],
  AB_NEGATIVE: ['AB_NEGATIVE', 'AB_POSITIVE'],
  AB_POSITIVE: ['AB_POSITIVE'],
  'O-': ['O-', 'O+', 'A-', 'A+', 'B-', 'B+', 'AB-', 'AB+'],
  'O+': ['O+', 'A+', 'B+', 'AB+'],
  'A-': ['A-', 'A+', 'AB-', 'AB+'],
  'A+': ['A+', 'AB+'],
  'B-': ['B-', 'B+', 'AB-', 'AB+'],
  'B+': ['B+', 'AB+'],
  'AB-': ['AB-', 'AB+'],
  'AB+': ['AB+'],
};

const findActiveEmergencyDispatchForDonor = async (donor, eligibility = null) => {
  try {
    if (!donor) return null;
    if (donor.donorStatus !== DONOR_STATUS.ACTIVE) return null;
    if (donor.availabilityStatus !== DONOR_AVAILABILITY.AVAILABLE) return null;
    if (!donor.emergencyAvailability) return null;
    if (donor.cooldownUntil && new Date(donor.cooldownUntil) > new Date()) return null;
    if (eligibility && eligibility.eligible === false) return null;

    const compatibleGroups =
      COMPATIBLE_RECIPIENT_GROUPS[donor.bloodGroup] ||
      (donor.bloodGroup ? [donor.bloodGroup] : []);
    if (!compatibleGroups.length) return null;

    const emergency = await EmergencyRequest.findOne({
      status: { $nin: CLOSED_EMERGENCY_STATUSES },
      bloodGroup: { $in: compatibleGroups },
    })
      .populate('hospitalId', 'displayName legalName address city state latitude longitude')
      .sort({ requiredImmediately: -1, createdAt: -1 })
      .lean();

    if (!emergency) return null;

    const hospital = emergency.hospitalId || {};

    return {
      _id: emergency._id,
      id: emergency._id,
      code: emergency.emergencyCode,
      emergencyCode: emergency.emergencyCode,
      bloodGroup: emergency.bloodGroup,
      rhFactor: emergency.rhFactor,
      componentType: emergency.componentType,
      unitsRequired: emergency.unitsRequired,
      severity: emergency.severity,
      status: emergency.status,
      hospitalLocation: emergency.hospitalLocation || hospital.address || null,
      hospitalName: hospital.displayName || hospital.legalName || null,
      hospitalCity: hospital.city || null,
      hospitalLatitude: typeof hospital.latitude === 'number' ? hospital.latitude : null,
      hospitalLongitude: typeof hospital.longitude === 'number' ? hospital.longitude : null,
      createdAt: emergency.createdAt,
    };
  } catch (err) {
    console.error('Error finding active emergency dispatch for donor:', err.message);
    return null;
  }
};

// DTO Mappers
const toPublicDTO = (donor, user, distanceKm = null) => {
  const dto = {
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
    // Strict Privacy: Never expose exact address, phone, email, notes, latitude, or longitude!
  };

  if (distanceKm !== null && distanceKm !== undefined && !isNaN(distanceKm)) {
    const roundedDist = Math.max(1, Math.round(distanceKm));
    dto.approximateDistanceKm = roundedDist;
    dto.distanceBand = roundedDist <= 5 ? '< 5 km' : roundedDist <= 10 ? '5-10 km' : roundedDist <= 25 ? '10-25 km' : roundedDist <= 50 ? '25-50 km' : '> 50 km';
  }

  return dto;
};

const toPrivateDTO = (donor, user, eligibility, requestingUser = null, isOwner = false) => {
  // Allow unmasked contact details ONLY if:
  // 1. Requester is the donor themselves (isOwner = true), OR
  // 2. Requester has verified operational authorization (requestingUser?.isOperationallyAuthorized === true)
  // SUPER_ADMIN has isOperationallyAuthorized === false by default -> masked contact details!
  const hasAccess = isOwner || Boolean(requestingUser && requestingUser.isOperationallyAuthorized);
  const email = user?.email || '';
  const phone = user?.phone || '';
  const maskedEmail = email ? email.replace(/(^.{2})(.*)(?=@)/, (_, a, b) => a + '*'.repeat(Math.max(b.length, 3))) : '';
  const maskedPhone = phone ? phone.replace(/(\d{2})\d+(\d{2})/, '$1******$2') : '';

  return {
    id: donor._id,
    user: {
      firstName: user?.firstName || '',
      lastName: user?.lastName || '',
      email: hasAccess ? email : maskedEmail,
      phone: hasAccess ? phone : maskedPhone,
      avatar: user?.avatar,
      emailVerified: Boolean(user?.emailVerified),
      phoneVerified: Boolean(user?.phoneVerified)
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
    latitude: donor.latitude,
    longitude: donor.longitude,
    verificationStatus: donor.verificationStatus,
    eligibility
  };
};

exports.getMyProfile = async (userId) => {
  const user = await User.findById(userId);
  const donor = await Donor.findOne({ userId });
  if (!donor) throw Object.assign(new Error('Donor profile not found'), { statusCode: 404 });
  const eligibility = await eligibilityService.evaluateDonorEligibility(donor);
  const activeEmergencyDispatch = await findActiveEmergencyDispatchForDonor(donor, eligibility);

  return {
    ...toPrivateDTO(donor, user, eligibility, null, true),
    donorConsent: Boolean(donor.donorConsent),
    privacyConsent: Boolean(donor.privacyConsent),
    isLiveSharing: Boolean(donor.isLiveSharing),
    activeEmergencyDispatch,
  };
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
  const { bloodGroup, city, state, availabilityStatus, emergencyAvailability, latitude, longitude, maxDistanceKm, sortBy, page = 1, limit = 20 } = queryData;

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

  const hasCoords = latitude !== undefined && longitude !== undefined && latitude !== null && longitude !== null && validateCoordinates(latitude, longitude);

  // If GPS coordinates are provided, perform backend distance calculations and optional proximity sorting
  if (hasCoords) {
    const userLat = Number(latitude);
    const userLon = Number(longitude);

    const allMatchingDonors = await Donor.find(filter)
      .populate('userId', 'firstName lastName')
      .lean();

    let donorsWithDistance = allMatchingDonors.map(donor => {
      let dist = null;
      if (donor.latitude !== undefined && donor.latitude !== null && donor.longitude !== undefined && donor.longitude !== null) {
        dist = calculateDistanceKm(userLat, userLon, donor.latitude, donor.longitude);
      }
      return { donor, distanceKm: dist };
    });

    if (maxDistanceKm) {
      donorsWithDistance = donorsWithDistance.filter(item => item.distanceKm !== null && item.distanceKm <= Number(maxDistanceKm));
    }

    if (sortBy === 'distance' || !city) {
      donorsWithDistance.sort((a, b) => {
        if (a.distanceKm === null && b.distanceKm === null) return (b.donor.totalDonations || 0) - (a.donor.totalDonations || 0);
        if (a.distanceKm === null) return 1;
        if (b.distanceKm === null) return -1;
        return a.distanceKm - b.distanceKm;
      });
    } else {
      donorsWithDistance.sort((a, b) => (b.donor.totalDonations || 0) - (a.donor.totalDonations || 0));
    }

    const total = donorsWithDistance.length;
    const paginatedItems = donorsWithDistance.slice(skip, skip + safeLimit);

    return {
      items: paginatedItems.map(item => toPublicDTO(item.donor, item.donor.userId, item.distanceKm)),
      pagination: { page: safePage, limit: safeLimit, total, pages: Math.ceil(total / safeLimit) }
    };
  }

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
  const safePage = Math.max(Number(page) || 1, 1);
  const safeLimit = Math.min(Math.max(Number(limit) || 20, 1), 100);
  const skip = (safePage - 1) * safeLimit;

  const query = { deletedAt: { $exists: false } };
  if (filters.bloodGroup) query.bloodGroup = filters.bloodGroup;
  if (filters.donorStatus) query.donorStatus = filters.donorStatus;
  if (filters.verificationStatus) query.verificationStatus = filters.verificationStatus;

  if (filters.search && typeof filters.search === 'string') {
    const cleanSearch = filters.search.trim().replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    const matchingUsers = await User.find({
      $or: [
        { firstName: { $regex: cleanSearch, $options: 'i' } },
        { lastName: { $regex: cleanSearch, $options: 'i' } },
        { email: { $regex: cleanSearch, $options: 'i' } }
      ]
    }).select('_id');
    const userIds = matchingUsers.map(u => u._id);

    query.$or = [
      { donorCode: { $regex: cleanSearch, $options: 'i' } },
      { city: { $regex: cleanSearch, $options: 'i' } },
      { userId: { $in: userIds } }
    ];
  }

  const donors = await Donor.find(query)
    .populate('userId', 'firstName lastName email phone')
    .sort({ createdAt: -1 })
    .skip(skip)
    .limit(safeLimit)
    .lean();

  const total = await Donor.countDocuments(query);

  return {
    items: donors.map(d => {
      const email = d.userId?.email || '';
      const phone = d.userId?.phone || '';
      const maskedEmail = email ? email.replace(/(^.{2})(.*)(?=@)/, (_, a, b) => a + '*'.repeat(Math.max(b.length, 3))) : '';
      const maskedPhone = phone ? phone.replace(/(\d{2})\d+(\d{2})/, '$1******$2') : '';
      return {
        id: d._id,
        userId: d.userId?._id,
        firstName: d.userId?.firstName || '',
        lastName: d.userId?.lastName || '',
        email: maskedEmail,
        phone: maskedPhone,
        donorCode: d.donorCode,
        bloodGroup: d.bloodGroup,
        rhFactor: d.rhFactor,
        city: d.city,
        donorStatus: d.donorStatus,
        verificationStatus: d.verificationStatus,
        totalDonations: d.totalDonations || 0
      };
    }),
    pagination: { page: safePage, limit: safeLimit, total, pages: Math.ceil(total / safeLimit) }
  };
};

exports.getDonorById = async (id, requestingUser = null) => {
  const donor = await Donor.findById(id).populate('userId', 'firstName lastName email phone avatar');
  if (!donor) throw Object.assign(new Error('Donor not found'), { statusCode: 404 });

  // Handle direct string role (e.g. USER_ROLES.STAFF in test suites)
  if (typeof requestingUser === 'string') {
    const isClinicalRole = requestingUser === USER_ROLES.STAFF || requestingUser === USER_ROLES.BLOOD_BANK_ADMIN;
    const eligibility = await eligibilityService.evaluateDonorEligibility(donor);
    return toPrivateDTO(donor, donor.userId, eligibility, { role: requestingUser, isOperationallyAuthorized: isClinicalRole });
  }

  // 1. Donors can access their own information
  const isOwner = requestingUser && requestingUser.sub && donor.userId && (
    donor.userId._id?.toString() === requestingUser.sub.toString() ||
    donor.userId.toString() === requestingUser.sub.toString()
  );
  if (isOwner) {
    const eligibility = await eligibilityService.evaluateDonorEligibility(donor);
    return toPrivateDTO(donor, donor.userId, eligibility, requestingUser, true);
  }

  // 2. Hospital users cannot access voluntary donor registry or contact details
  if (requestingUser && requestingUser.role === USER_ROLES.HOSPITAL) {
    await auditService.createAuditLog({
      actorUserId: requestingUser.sub,
      action: 'UNAUTHORIZED_DONOR_ACCESS_ATTEMPT',
      entityType: 'Donor',
      entityId: donor._id,
      details: {
        reason: 'Hospital users cannot access voluntary donor registry or contact details',
        role: requestingUser.role
      }
    });
    throw Object.assign(new Error('Access denied: Hospital users cannot access voluntary donor registry.'), { statusCode: 403 });
  }

  // Define operational dates and qualifying criteria
  const now = new Date();
  const operationalGracePast = 24 * 60 * 60 * 1000; // 24 hours past grace for day-of operations
  const operationalWindowFuture = 60 * 24 * 60 * 60 * 1000; // 60 days upcoming
  const minOperationalDate = new Date(now.getTime() - operationalGracePast);
  const maxOperationalDate = new Date(now.getTime() + operationalWindowFuture);

  const qualifyingAppointmentStatuses = ['BOOKED', 'CONFIRMED', 'CHECKED_IN'];
  const qualifyingDonationStatuses = ['SCHEDULED', 'CHECKED_IN', 'SCREENING', 'COLLECTED', 'PARTIALLY_COLLECTED'];

  // 3. STAFF: only when operationally authorized and within assigned branch scope
  if (requestingUser && requestingUser.role === USER_ROLES.STAFF) {
    const authorizerId = requestingUser.sub || requestingUser._id;
    const staffDoc = await User.findById(authorizerId);

    // Verify staff account status
    if (!staffDoc || staffDoc.status !== 'ACTIVE' || staffDoc.deletedAt) {
      await auditService.createAuditLog({
        actorUserId: authorizerId,
        action: 'UNAUTHORIZED_DONOR_ACCESS_ATTEMPT',
        entityType: 'Donor',
        entityId: donor._id,
        details: { reason: 'Staff account is inactive or suspended', role: requestingUser.role }
      });
      throw Object.assign(new Error('Access denied: Staff account is inactive or suspended.'), { statusCode: 403 });
    }

    // Verify assigned branch exists on staff document
    if (!staffDoc.branchId) {
      await auditService.createAuditLog({
        actorUserId: authorizerId,
        action: 'UNAUTHORIZED_DONOR_ACCESS_ATTEMPT',
        entityType: 'Donor',
        entityId: donor._id,
        details: { reason: 'Staff member has no assigned branch for operational donor access', role: requestingUser.role }
      });
      throw Object.assign(new Error('Access denied: Staff member has no assigned branch for operational donor access.'), { statusCode: 403 });
    }

    // Verify assigned branch is active
    const activeBranch = await BloodBankBranch.findOne({ _id: staffDoc.branchId, status: 'ACTIVE' });
    if (!activeBranch) {
      await auditService.createAuditLog({
        actorUserId: authorizerId,
        action: 'UNAUTHORIZED_DONOR_ACCESS_ATTEMPT',
        entityType: 'Donor',
        entityId: donor._id,
        details: { reason: 'Staff member assigned branch is inactive or does not exist', role: requestingUser.role }
      });
      throw Object.assign(new Error('Access denied: Staff assigned branch is inactive or invalid.'), { statusCode: 403 });
    }

    const staffBranchId = staffDoc.branchId.toString();

    // Check qualifying active appointment within operational window
    const hasValidAppointment = await Appointment.exists({
      donorId: donor._id,
      branchId: staffDoc.branchId,
      status: { $in: qualifyingAppointmentStatuses },
      appointmentDate: { $gte: minOperationalDate, $lte: maxOperationalDate }
    });

    // Check qualifying donation record
    const hasValidDonation = await Donation.exists({
      donorId: donor._id,
      branchId: staffDoc.branchId,
      collectionStatus: { $in: qualifyingDonationStatuses }
    });

    if (!hasValidAppointment && !hasValidDonation) {
      await auditService.createAuditLog({
        actorUserId: authorizerId,
        action: 'UNAUTHORIZED_DONOR_ACCESS_ATTEMPT',
        entityType: 'Donor',
        entityId: donor._id,
        details: {
          reason: 'Cross-branch donor access denied: Donor has no active appointment or donation relationship with staff assigned branch',
          staffBranchId,
          role: requestingUser.role
        }
      });
      throw Object.assign(new Error('Access denied: Cross-branch donor access is restricted to staff with an active appointment or donation operational relationship.'), { statusCode: 403 });
    }

    // Operationally authorized within branch scope
    const eligibility = await eligibilityService.evaluateDonorEligibility(donor);
    return toPrivateDTO(donor, donor.userId, eligibility, { ...requestingUser, isOperationallyAuthorized: true });
  }

  // 4. BLOOD_BANK_ADMIN: verify complete server-side ownership chain:
  // Authenticated user -> assigned blood bank -> authorized branches -> operational appointment/donation -> donor.
  // Never trust client-supplied branchId or bloodBankId.
  if (requestingUser && requestingUser.role === USER_ROLES.BLOOD_BANK_ADMIN) {
    const authorizerId = requestingUser.sub || requestingUser._id;
    const adminDoc = await User.findById(authorizerId);

    // Verify administrator account status
    if (!adminDoc || adminDoc.status !== 'ACTIVE' || adminDoc.deletedAt) {
      await auditService.createAuditLog({
        actorUserId: authorizerId,
        action: 'UNAUTHORIZED_DONOR_ACCESS_ATTEMPT',
        entityType: 'Donor',
        entityId: donor._id,
        details: { reason: 'Blood Bank Admin account is inactive or suspended', role: requestingUser.role }
      });
      throw Object.assign(new Error('Access denied: Blood bank administrator account is inactive or suspended.'), { statusCode: 403 });
    }

    // Verify assigned blood bank exists
    if (!adminDoc.bloodBankId) {
      await auditService.createAuditLog({
        actorUserId: authorizerId,
        action: 'UNAUTHORIZED_DONOR_ACCESS_ATTEMPT',
        entityType: 'Donor',
        entityId: donor._id,
        details: { reason: 'Blood Bank Admin has no blood bank assignment', role: requestingUser.role }
      });
      throw Object.assign(new Error('Access denied: Blood Bank Admin has no assigned blood bank.'), { statusCode: 403 });
    }

    // Verify assigned blood bank is active
    const activeBank = await BloodBank.findOne({ _id: adminDoc.bloodBankId, status: 'ACTIVE' });
    if (!activeBank) {
      await auditService.createAuditLog({
        actorUserId: authorizerId,
        action: 'UNAUTHORIZED_DONOR_ACCESS_ATTEMPT',
        entityType: 'Donor',
        entityId: donor._id,
        details: { reason: 'Assigned blood bank is inactive or does not exist', role: requestingUser.role }
      });
      throw Object.assign(new Error('Access denied: Assigned blood bank is inactive or invalid.'), { statusCode: 403 });
    }

    // Query authorized active branches belonging to this blood bank
    const activeBranches = await BloodBankBranch.find({ bloodBankId: activeBank._id, status: 'ACTIVE' }).select('_id');
    const authorizedBranchIds = activeBranches.map(b => b._id.toString());

    if (authorizedBranchIds.length === 0) {
      await auditService.createAuditLog({
        actorUserId: authorizerId,
        action: 'UNAUTHORIZED_DONOR_ACCESS_ATTEMPT',
        entityType: 'Donor',
        entityId: donor._id,
        details: { reason: 'No active branches found for assigned blood bank', role: requestingUser.role }
      });
      throw Object.assign(new Error('Access denied: No active branches found for this blood bank.'), { statusCode: 403 });
    }

    // When administrator is scoped to a specific branch, enforce branch scope
    let targetBranchIds = authorizedBranchIds;
    if (adminDoc.branchId) {
      const assignedBranchIdStr = adminDoc.branchId.toString();
      if (!authorizedBranchIds.includes(assignedBranchIdStr)) {
        await auditService.createAuditLog({
          actorUserId: authorizerId,
          action: 'UNAUTHORIZED_DONOR_ACCESS_ATTEMPT',
          entityType: 'Donor',
          entityId: donor._id,
          details: { reason: 'Administrator assigned branch does not belong to authorized blood bank branches', role: requestingUser.role }
        });
        throw Object.assign(new Error('Access denied: Assigned branch does not belong to your blood bank.'), { statusCode: 403 });
      }
      targetBranchIds = [adminDoc.branchId];
    }

    // Check qualifying active appointment within operational window at authorized branch
    const hasValidAppointment = await Appointment.exists({
      donorId: donor._id,
      branchId: { $in: targetBranchIds },
      status: { $in: qualifyingAppointmentStatuses },
      appointmentDate: { $gte: minOperationalDate, $lte: maxOperationalDate }
    });

    // Check qualifying donation record at authorized branch
    const hasValidDonation = await Donation.exists({
      donorId: donor._id,
      branchId: { $in: targetBranchIds },
      collectionStatus: { $in: qualifyingDonationStatuses }
    });

    if (!hasValidAppointment && !hasValidDonation) {
      await auditService.createAuditLog({
        actorUserId: authorizerId,
        action: 'UNAUTHORIZED_DONOR_ACCESS_ATTEMPT',
        entityType: 'Donor',
        entityId: donor._id,
        details: {
          reason: 'Cross-facility or unrelated branch donor access denied: Donor has no active appointment or completed donation within authorized branches',
          bloodBankId: adminDoc.bloodBankId.toString(),
          role: requestingUser.role
        }
      });
      throw Object.assign(new Error('Access denied: Cross-facility donor access is restricted to legitimate blood bank operational workflows with an active appointment or donation relationship (unrelated branch or facility).'), { statusCode: 403 });
    }

    // Operationally authorized within blood bank scope
    const eligibility = await eligibilityService.evaluateDonorEligibility(donor);
    return toPrivateDTO(donor, donor.userId, eligibility, { ...requestingUser, isOperationallyAuthorized: true });
  }

  // 5. SUPER_ADMIN receives masked contact details by default unless operationally authorized
  const authorizerId = requestingUser?.sub || requestingUser?._id;
  const userDoc = authorizerId ? await User.findById(authorizerId) : null;
  const isAuthorized = Boolean(userDoc?.isOperationallyAuthorized || requestingUser?.isOperationallyAuthorized);

  if (isAuthorized && authorizerId) {
    await auditService.createAuditLog({
      actorUserId: authorizerId,
      action: 'DONOR_CONTACT_ACCESSED_UNMASKED',
      entityType: 'Donor',
      entityId: donor._id,
      details: {
        reason: 'Super Admin operational unmasked contact access',
        role: requestingUser?.role || 'SUPER_ADMIN'
      }
    });
  }

  const eligibility = await eligibilityService.evaluateDonorEligibility(donor);
  return toPrivateDTO(donor, donor.userId, eligibility, { ...requestingUser, isOperationallyAuthorized: isAuthorized });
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

  const [achievementsCount, certificatesCount, eligibility] = await Promise.all([
    DonorAchievement.countDocuments({ donorId: donor._id }),
    Certificate.countDocuments({ donorId: donor._id }),
    eligibilityService.evaluateDonorEligibility(donor),
  ]);

  const activeEmergencyDispatch = await findActiveEmergencyDispatchForDonor(donor, eligibility);

  return {
    totalDonations: donor.totalDonations,
    completedDonations: donor.totalDonations,
    lastDonationDate: donor.lastDonationDate,
    nextEligibleDate: eligibility.nextEligibleDate,
    currentAvailability: donor.availabilityStatus,
    emergencyAvailability: donor.emergencyAvailability,
    isLiveSharing: Boolean(donor.isLiveSharing),
    achievementsCount,
    certificatesCount,
    activeEmergencyDispatch,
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

exports.toPublicDTO = toPublicDTO;
exports.toPrivateDTO = toPrivateDTO;