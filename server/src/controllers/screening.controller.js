const screeningService = require('../services/screening.service');
const { createScreeningSchema, screeningDecisionSchema } = require('../validators/screening.validators');
const { successResponse, errorResponse } = require('../utils/response');

exports.createScreening = async (req, res, next) => {
  try {
    const validatedData = createScreeningSchema.parse(req.body);
    const screening = await screeningService.createScreening(validatedData, req.user.sub, req.user);
    return successResponse(res, 201, 'Screening created', { screening });
  } catch (error) {
    if (error.name === 'ZodError') return errorResponse(res, 422, 'Validation Error', error.errors);
    if (error.statusCode) return errorResponse(res, error.statusCode, error.message);
    next(error);
  }
};

exports.recordDecision = async (req, res, next) => {
  try {
    const validatedData = screeningDecisionSchema.parse(req.body);
    const screening = await screeningService.recordDecision(req.params.id, validatedData, req.user.sub, req.user);
    return successResponse(res, 200, 'Screening decision recorded', { screening });
  } catch (error) {
    if (error.name === 'ZodError') return errorResponse(res, 422, 'Validation Error', error.errors);
    if (error.statusCode) return errorResponse(res, error.statusCode, error.message);
    next(error);
  }
};
