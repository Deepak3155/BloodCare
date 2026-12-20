const staffService = require('../services/staff.service');
const { createStaffSchema, updateStaffProfileSchema, updateStaffStatusSchema } = require('../validators/staff.validators');
const { successResponse } = require('../utils/response');

exports.createStaff = async (req, res, next) => {
  try {
    const validatedData = createStaffSchema.parse(req.body);
    const result = await staffService.createStaff(validatedData, req.user);
    return successResponse(res, 201, 'Staff created successfully', result);
  } catch (error) {
    next(error);
  }
};

exports.getStaffProfile = async (req, res, next) => {
  try {
    const result = await staffService.getStaffProfile(req.user.sub);
    return successResponse(res, 200, 'Staff profile retrieved successfully', result);
  } catch (error) {
    next(error);
  }
};

exports.updateStaffProfile = async (req, res, next) => {
  try {
    const validatedData = updateStaffProfileSchema.parse(req.body);
    const result = await staffService.updateStaffProfile(req.user.sub, validatedData);
    return successResponse(res, 200, 'Staff profile updated successfully', result);
  } catch (error) {
    next(error);
  }
};

exports.getStaffList = async (req, res, next) => {
  try {
    const page = parseInt(req.query.page, 10) || 1;
    const limit = Math.min(Math.max(parseInt(req.query.limit, 10) || 20, 1), 100);
    const filter = {};
    if (req.query.search) filter.search = req.query.search;
    if (req.query.bloodBankId) filter.bloodBankId = req.query.bloodBankId;
    if (req.query.branchId) filter.branchId = req.query.branchId;
    if (req.query.employmentStatus) filter.employmentStatus = req.query.employmentStatus;
    const result = await staffService.getStaffList(req.user, filter, page, limit);
    return successResponse(res, 200, 'Staff list retrieved successfully', result);
  } catch (error) {
    next(error);
  }
};

exports.getStaffById = async (req, res, next) => {
  try {
    const result = await staffService.getStaffById(req.params.id, req.user);
    return successResponse(res, 200, 'Staff retrieved successfully', result);
  } catch (error) {
    next(error);
  }
};

exports.updateStaffStatus = async (req, res, next) => {
  try {
    const validatedData = updateStaffStatusSchema.parse(req.body);
    const result = await staffService.updateStaffStatus(req.params.id, validatedData.status, req.user);
    return successResponse(res, 200, 'Staff status updated successfully', result);
  } catch (error) {
    next(error);
  }
};
