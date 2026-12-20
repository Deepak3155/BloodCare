const donorService = require('../services/donor.service');
const { 
  updateProfileSchema, updateAvailabilitySchema, updateEmergencySchema, 
  verifyDonorSchema, statusSchema, deferralSchema, searchSchema 
} = require('../validators/donor.validators');
const { successResponse, errorResponse } = require('../utils/response');
const { Donor } = require('../models');

exports.getMyProfile = async (req, res, next) => {
  try {
    const profile = await donorService.getMyProfile(req.user.sub);
    return successResponse(res, 200, 'Profile retrieved', { profile });
  } catch (error) {
    next(error);
  }
};

exports.updateMyProfile = async (req, res, next) => {
  try {
    const validatedData = updateProfileSchema.parse(req.body);
    const profile = await donorService.updateMyProfile(req.user.sub, validatedData);
    return successResponse(res, 200, 'Profile updated', { profile });
  } catch (error) {
    if (error.name === 'ZodError') return errorResponse(res, 422, 'Validation Error', error.errors);
    next(error);
  }
};

exports.getMyStats = async (req, res, next) => {
  try {
    const stats = await donorService.getDonorStats(req.user.sub);
    return successResponse(res, 200, 'Stats retrieved', { stats });
  } catch (error) {
    next(error);
  }
};

exports.getMyDonations = async (req, res, next) => {
  try {
    const donor = await Donor.findOne({ userId: req.user.sub });
    if (!donor) return errorResponse(res, 404, 'Donor not found');
    const donations = await donorService.getDonationHistory(donor._id);
    return successResponse(res, 200, 'Donations retrieved', { donations });
  } catch (error) {
    next(error);
  }
};

exports.getMyAppointments = async (req, res, next) => {
  try {
    const donor = await Donor.findOne({ userId: req.user.sub });
    if (!donor) return errorResponse(res, 404, 'Donor not found');
    const appointments = await donorService.getAppointmentHistory(donor._id);
    return successResponse(res, 200, 'Appointments retrieved', { appointments });
  } catch (error) {
    next(error);
  }
};

exports.getMyAchievements = async (req, res, next) => {
  try {
    const donor = await Donor.findOne({ userId: req.user.sub });
    if (!donor) return errorResponse(res, 404, 'Donor not found');
    const achievements = await donorService.getAchievements(donor._id);
    return successResponse(res, 200, 'Achievements retrieved', { achievements });
  } catch (error) {
    next(error);
  }
};

exports.getMyCertificates = async (req, res, next) => {
  try {
    const donor = await Donor.findOne({ userId: req.user.sub });
    if (!donor) return errorResponse(res, 404, 'Donor not found');
    const certificates = await donorService.getCertificates(donor._id);
    return successResponse(res, 200, 'Certificates retrieved', { certificates });
  } catch (error) {
    next(error);
  }
};

exports.getMyRequests = async (req, res, next) => {
  try {
    const requests = await donorService.getRequestHistory(req.user.sub);
    return successResponse(res, 200, 'Requests retrieved', { requests });
  } catch (error) {
    next(error);
  }
};

exports.updateAvailability = async (req, res, next) => {
  try {
    const { availabilityStatus } = updateAvailabilitySchema.parse(req.body);
    const donor = await donorService.updateAvailability(req.user.sub, availabilityStatus);
    return successResponse(res, 200, 'Availability updated', { availabilityStatus: donor.availabilityStatus });
  } catch (error) {
    if (error.name === 'ZodError') return errorResponse(res, 422, 'Validation Error', error.errors);
    next(error);
  }
};

exports.updateEmergencyAvailability = async (req, res, next) => {
  try {
    const { emergencyAvailability } = updateEmergencySchema.parse(req.body);
    const donor = await donorService.updateEmergencyAvailability(req.user.sub, emergencyAvailability);
    return successResponse(res, 200, 'Emergency availability updated', { emergencyAvailability: donor.emergencyAvailability });
  } catch (error) {
    if (error.name === 'ZodError') return errorResponse(res, 422, 'Validation Error', error.errors);
    next(error);
  }
};

exports.searchDonors = async (req, res, next) => {
  try {
    const queryData = searchSchema.parse(req.query);
    const result = await donorService.searchDonors(queryData);
    return successResponse(res, 200, 'Donors found', result);
  } catch (error) {
    if (error.name === 'ZodError') return errorResponse(res, 422, 'Validation Error', error.errors);
    next(error);
  }
};

exports.listDonors = async (req, res, next) => {
  try {
    // Hospital users cannot access voluntary donor registry
    if (req.user && req.user.role === 'HOSPITAL') {
      const auditService = require('../services/audit.service');
      await auditService.createAuditLog({
        actorUserId: req.user.sub,
        action: 'UNAUTHORIZED_DONOR_ACCESS_ATTEMPT',
        entityType: 'Donor',
        entityId: req.user.sub,
        details: { reason: 'Hospital users cannot access voluntary donor registry', role: req.user.role }
      });
      return errorResponse(res, 403, 'Access denied: Hospital users cannot access voluntary donor registry.');
    }

    const { page, limit, ...filters } = req.query;
    const result = await donorService.listDonors(filters, Number(page) || 1, Math.min(Math.max(Number(limit) || 20, 1), 100));
    return successResponse(res, 200, 'Donors retrieved', result);
  } catch (error) {
    next(error);
  }
};

exports.getDonor = async (req, res, next) => {
  try {
    const profile = await donorService.getDonorById(req.params.id, req.user);
    return successResponse(res, 200, 'Donor retrieved', { profile });
  } catch (error) {
    next(error);
  }
};

exports.verifyDonor = async (req, res, next) => {
  try {
    const validatedData = verifyDonorSchema.parse(req.body);
    const donor = await donorService.verifyDonor(req.params.id, validatedData, req.user.sub);
    return successResponse(res, 200, 'Donor verification updated', { donor });
  } catch (error) {
    if (error.name === 'ZodError') return errorResponse(res, 422, 'Validation Error', error.errors);
    next(error);
  }
};

exports.updateDonorStatus = async (req, res, next) => {
  try {
    const validatedData = statusSchema.parse(req.body);
    const donor = await donorService.updateDonorStatus(req.params.id, validatedData, req.user.sub);
    return successResponse(res, 200, 'Donor status updated', { donor });
  } catch (error) {
    if (error.name === 'ZodError') return errorResponse(res, 422, 'Validation Error', error.errors);
    next(error);
  }
};

exports.createDeferral = async (req, res, next) => {
  try {
    const validatedData = deferralSchema.parse(req.body);
    const deferral = await donorService.createDeferral(req.params.id, validatedData, req.user.sub);
    return successResponse(res, 201, 'Deferral created', { deferral });
  } catch (error) {
    if (error.name === 'ZodError') return errorResponse(res, 422, 'Validation Error', error.errors);
    next(error);
  }
};

exports.getDonorHistory = async (req, res, next) => {
  try {
    const history = await donorService.getDonorHistoryTimeline(req.params.id);
    return successResponse(res, 200, 'Donor history retrieved', { history });
  } catch (error) {
    next(error);
  }
};
