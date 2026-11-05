const emergencyService = require('../services/emergencyRequest.service');
const { createEmergencyRequestSchema } = require('../validators/emergencyRequest.validators');
const { successResponse, errorResponse } = require('../utils/response');

exports.createEmergencyRequest = async (req, res, next) => {
  try {
    const validatedData = createEmergencyRequestSchema.parse(req.body);
    const hospital = await require('../models/Hospital').findOne({ userId: req.user.sub });
    if (!hospital) return errorResponse(res, 403, 'Hospital not found for user');
    const result = await emergencyService.createEmergencyRequest(hospital._id, req.user.sub, validatedData);
    return successResponse(res, 201, 'Emergency request created successfully', result);
  } catch (error) {
    next(error);
  }
};

exports.escalateEmergencyRequest = async (req, res, next) => {
  try {
    const hospital = await require('../models/Hospital').findOne({ userId: req.user.sub });
    if (!hospital) return errorResponse(res, 403, 'Hospital not found for user');
    const result = await emergencyService.escalateEmergencyRequest(hospital._id, req.params.id, req.user.sub);
    return successResponse(res, 200, 'Emergency request escalated', result);
  } catch (error) {
    next(error);
  }
};

exports.updateEmergencyStatus = async (req, res, next) => {
  try {
    const hospital = await require('../models/Hospital').findOne({ userId: req.user.sub });
    if (!hospital) return errorResponse(res, 403, 'Hospital not found for user');
    const result = await emergencyService.updateEmergencyStatus(hospital._id, req.params.id, req.user.sub, req.body.status);
    return successResponse(res, 200, 'Emergency status updated', result);
  } catch (error) {
    next(error);
  }
};

exports.getEmergencyRequests = async (req, res, next) => {
  try {
    const hospital = await require('../models/Hospital').findOne({ userId: req.user.sub });
    if (!hospital) return errorResponse(res, 403, 'Hospital not found for user');
    const page = parseInt(req.query.page, 10) || 1;
    const limit = Math.min(Math.max(parseInt(req.query.limit, 10) || 20, 1), 100);
    const result = await emergencyService.getEmergencyRequests(hospital._id, page, limit);
    return successResponse(res, 200, 'Emergency requests retrieved', result);
  } catch (error) {
    next(error);
  }
};

exports.getEmergencyRequestById = async (req, res, next) => {
  try {
    const hospital = await require('../models/Hospital').findOne({ userId: req.user.sub });
    if (!hospital) return errorResponse(res, 403, 'Hospital not found for user');
    const result = await emergencyService.getEmergencyRequestById(hospital._id, req.params.id);
    return successResponse(res, 200, 'Emergency request retrieved', result);
  } catch (error) {
    next(error);
  }
};
