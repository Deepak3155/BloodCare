const campService = require('../services/donationCamp.service');
const { createCampSchema, updateCampSchema, publishCampSchema } = require('../validators/donationCamp.validators');
const { successResponse } = require('../utils/response');

exports.createCamp = async (req, res, next) => {
  try {
    const validatedData = createCampSchema.parse(req.body);
    const camp = await campService.createCamp(req.user.bloodBankId, req.user.branchId, req.user.sub, validatedData);
    return successResponse(res, 201, 'Camp created successfully', camp);
  } catch (error) {
    next(error);
  }
};

exports.updateCamp = async (req, res, next) => {
  try {
    const validatedData = updateCampSchema.parse(req.body);
    const camp = await campService.updateCamp(req.user.branchId, req.params.id, req.user.sub, validatedData);
    return successResponse(res, 200, 'Camp updated successfully', camp);
  } catch (error) {
    next(error);
  }
};

exports.changeCampStatus = async (req, res, next) => {
  try {
    const { status } = publishCampSchema.parse(req.body);
    const camp = await campService.changeCampStatus(req.user.branchId, req.params.id, req.user.sub, status);
    return successResponse(res, 200, 'Camp status updated', camp);
  } catch (error) {
    next(error);
  }
};

exports.cancelCamp = async (req, res, next) => {
  try {
    const camp = await campService.changeCampStatus(req.user.branchId, req.params.id, req.user.sub, 'CANCELLED');
    return successResponse(res, 200, 'Camp cancelled', camp);
  } catch (error) {
    next(error);
  }
};

exports.completeCamp = async (req, res, next) => {
  try {
    const camp = await campService.changeCampStatus(req.user.branchId, req.params.id, req.user.sub, 'COMPLETED');
    return successResponse(res, 200, 'Camp completed', camp);
  } catch (error) {
    next(error);
  }
};

exports.getPublicCamps = async (req, res, next) => {
  try {
    const page = parseInt(req.query.page, 10) || 1;
    const limit = Math.min(Math.max(parseInt(req.query.limit, 10) || 20, 1), 100);
    const result = await campService.getCamps(null, true, {}, page, limit);
    return successResponse(res, 200, 'Public camps retrieved', result);
  } catch (error) {
    next(error);
  }
};

exports.getPublicCampById = async (req, res, next) => {
  try {
    const camp = await campService.getCampById(req.params.id, null, true);
    return successResponse(res, 200, 'Public camp retrieved', camp);
  } catch (error) {
    next(error);
  }
};

exports.getBranchCamps = async (req, res, next) => {
  try {
    const page = parseInt(req.query.page, 10) || 1;
    const limit = Math.min(Math.max(parseInt(req.query.limit, 10) || 20, 1), 100);
    const result = await campService.getCamps(req.user.branchId, false, req.query, page, limit);
    return successResponse(res, 200, 'Branch camps retrieved', result);
  } catch (error) {
    next(error);
  }
};

exports.getBranchCampById = async (req, res, next) => {
  try {
    const camp = await campService.getCampById(req.params.id, req.user.branchId, false);
    return successResponse(res, 200, 'Branch camp retrieved', camp);
  } catch (error) {
    next(error);
  }
};
