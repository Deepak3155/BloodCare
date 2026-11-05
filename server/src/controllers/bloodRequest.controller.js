const service = require('../services/bloodRequest.service');
const { createRequestSchema } = require('../validators/bloodRequest.validators');
const { successResponse, errorResponse } = require('../utils/response');

exports.createRequest = async (req, res, next) => {
  try {
    const validated = createRequestSchema.parse(req.body);
    const result = await service.createRequest(req.user.hospitalId, req.user.sub, validated); 
    return successResponse(res, 201, 'Request Created', result);
  } catch (error) {
    if (error.name === 'ZodError') return errorResponse(res, 422, 'Validation Error', error.errors);
    if (error.statusCode) return errorResponse(res, error.statusCode, error.message);
    next(error);
  }
};

exports.getHospitalRequests = async (req, res, next) => {
  try {
    const { page, limit: _, ...filters } = req.query;
    let hospitalId;

    if (req.user.role === 'HOSPITAL') {
      if (typeof filters.hospitalId === 'object') {
        // Strip NoSQL injection attempt
        delete filters.hospitalId;
      } else if (typeof filters.hospitalId === 'string' && filters.hospitalId !== req.user.hospitalId?.toString()) {
        return errorResponse(res, 403, 'Access denied: Cannot access blood requests of another hospital');
      }
      hospitalId = req.user.hospitalId;
    } else if (req.user.role === 'STAFF') {
      if (!req.user.branchId) {
        return errorResponse(res, 403, 'Access denied: Staff account has no branch assignment');
      }
      if (filters.branchId && filters.branchId.toString() !== req.user.branchId.toString()) {
        return errorResponse(res, 403, 'Access denied: Staff restricted to assigned branch');
      }
      if (filters.bloodBankId && req.user.bloodBankId && filters.bloodBankId.toString() !== req.user.bloodBankId.toString()) {
        return errorResponse(res, 403, 'Access denied: Staff restricted to assigned blood bank');
      }
      filters.branchId = req.user.branchId;
      if (req.user.bloodBankId) filters.bloodBankId = req.user.bloodBankId;
      hospitalId = filters.hospitalId;
    } else if (req.user.role === 'BLOOD_BANK_ADMIN') {
      if (!req.user.bloodBankId) {
        return errorResponse(res, 403, 'Access denied: Blood Bank Admin has no blood bank assignment');
      }
      if (filters.bloodBankId && filters.bloodBankId.toString() !== req.user.bloodBankId.toString()) {
        return errorResponse(res, 403, 'Access denied: Blood Bank Admin restricted to assigned blood bank');
      }
      filters.bloodBankId = req.user.bloodBankId;
      hospitalId = filters.hospitalId;
    } else {
      // SUPER_ADMIN has full platform-wide access
      hospitalId = filters.hospitalId;
    }

    const limit = Math.min(Math.max(parseInt(req.query.limit, 10) || 20, 1), 100);
    const result = await service.getHospitalRequests(hospitalId, filters, page, limit);
    return successResponse(res, 200, 'Requests Retrieved', result);
  } catch (error) {
    if (error.statusCode) return errorResponse(res, error.statusCode, error.message);
    next(error);
  }
};

exports.getRequestById = async (req, res, next) => {
  try {
    const { id } = req.params;
    let hospitalId;
    if (req.user.role === 'HOSPITAL') {
      hospitalId = req.user.hospitalId;
    }
    const result = await service.getRequestById(id, hospitalId, req.user);
    return successResponse(res, 200, 'Request Retrieved', result);
  } catch (error) {
    if (error.statusCode) return errorResponse(res, error.statusCode, error.message);
    next(error);
  }
};

exports.cancelRequest = async (req, res, next) => {
  try {
    const { id } = req.params;
    let hospitalId;
    if (req.user.role === 'HOSPITAL') {
      hospitalId = req.user.hospitalId;
    }
    const result = await service.cancelRequest(id, hospitalId, req.user.sub, req.user);
    return successResponse(res, 200, 'Request Cancelled and reservations released', result);
  } catch (error) {
    if (error.statusCode) return errorResponse(res, error.statusCode, error.message);
    next(error);
  }
};
