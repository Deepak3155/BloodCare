const labService = require('../services/laboratory.service');
const { startTestingSchema, recordResultsSchema, verifyResultSchema, componentSeparationSchema } = require('../validators/laboratory.validators');
const { successResponse, errorResponse } = require('../utils/response');

exports.getQueue = async (req, res, next) => {
  try {
    const { page, limit, ...filters } = req.query;
    const result = await labService.getQueue(filters, Number(page) || 1, Math.min(Math.max(Number(limit) || 20, 1), 100), req.user);
    return successResponse(res, 200, 'Laboratory queue retrieved', result);
  } catch (error) {
    if (error.statusCode) return errorResponse(res, error.statusCode, error.message);
    next(error);
  }
};

exports.startTesting = async (req, res, next) => {
  try {
    const validatedData = startTestingSchema.parse(req.body);
    const result = await labService.startTesting(req.params.id, validatedData, req.user.sub, req.user);
    return successResponse(res, 200, 'Testing started', result);
  } catch (error) {
    if (error.name === 'ZodError') return errorResponse(res, 422, 'Validation Error', error.errors);
    if (error.statusCode) return errorResponse(res, error.statusCode, error.message);
    next(error);
  }
};

exports.recordResults = async (req, res, next) => {
  try {
    const validatedData = recordResultsSchema.parse(req.body);
    const labResult = await labService.recordResults(req.params.id, validatedData, req.user.sub, req.user);
    return successResponse(res, 200, 'Results recorded', { labResult });
  } catch (error) {
    if (error.name === 'ZodError') return errorResponse(res, 422, 'Validation Error', error.errors);
    if (error.statusCode) return errorResponse(res, error.statusCode, error.message);
    next(error);
  }
};

exports.verifyAndRelease = async (req, res, next) => {
  try {
    const validatedData = verifyResultSchema.parse(req.body);
    const result = await labService.verifyAndRelease(req.params.id, validatedData, req.user.sub, req.user);
    return successResponse(res, 200, 'Verification completed', result);
  } catch (error) {
    if (error.name === 'ZodError') return errorResponse(res, 422, 'Validation Error', error.errors);
    if (error.statusCode) return errorResponse(res, error.statusCode, error.message);
    next(error);
  }
};

exports.separateComponents = async (req, res, next) => {
  try {
    const validatedData = componentSeparationSchema.parse(req.body);
    const components = await labService.separateComponents(req.params.id, validatedData, req.user.sub, req.user);
    return successResponse(res, 201, 'Components separated successfully', { components });
  } catch (error) {
    if (error.name === 'ZodError') return errorResponse(res, 422, 'Validation Error', error.errors);
    if (error.statusCode) return errorResponse(res, error.statusCode, error.message);
    next(error);
  }
};
