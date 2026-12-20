const donationService = require('../services/donation.service');
const { completeCollectionSchema } = require('../validators/donation.validators');
const { successResponse, errorResponse } = require('../utils/response');

exports.completeCollection = async (req, res, next) => {
  try {
    const validatedData = completeCollectionSchema.parse(req.body);
    const result = await donationService.completeCollection(req.params.id, validatedData, req.user.sub, req.user);
    return successResponse(res, 200, 'Collection completed and Blood Unit created', result);
  } catch (error) {
    if (error.name === 'ZodError') return errorResponse(res, 422, 'Validation Error', error.errors);
    if (error.statusCode) return errorResponse(res, error.statusCode, error.message);
    next(error);
  }
};

exports.getDonations = async (req, res, next) => {
  try {
    const { page, limit, ...filters } = req.query;
    const safeLimit = Math.min(Math.max(Number(limit) || 50, 1), 100);
    const result = await donationService.getDonations(filters, Number(page) || 1, safeLimit, req.user);
    return successResponse(res, 200, 'Donations retrieved', result);
  } catch (error) {
    if (error.statusCode) return errorResponse(res, error.statusCode, error.message);
    next(error);
  }
};
