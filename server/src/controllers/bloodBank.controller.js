const bloodBankService = require('../services/bloodBank.service');
const { createBloodBankSchema, updateBloodBankSchema } = require('../validators/bloodBank.validators');
const { createBranchSchema, updateBranchSchema } = require('../validators/branch.validators');
const { successResponse } = require('../utils/response');

exports.createBloodBank = async (req, res, next) => {
  try {
    const validatedData = createBloodBankSchema.parse(req.body);
    const result = await bloodBankService.createBloodBank(validatedData, req.user.sub);
    return successResponse(res, 201, 'Blood Bank created successfully', result);
  } catch (error) {
    next(error);
  }
};

exports.getBloodBanks = async (req, res, next) => {
  try {
    const page = parseInt(req.query.page, 10) || 1;
    const limit = Math.min(Math.max(parseInt(req.query.limit, 10) || 20, 1), 100);
    const filter = {};
    if (req.query.search && typeof req.query.search === 'string') {
      const cleanSearch = req.query.search.trim().replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
      filter.$or = [
        { name: { $regex: cleanSearch, $options: 'i' } },
        { city: { $regex: cleanSearch, $options: 'i' } },
        { registrationNumber: { $regex: cleanSearch, $options: 'i' } }
      ];
    }
    if (req.query.status) {
      filter.status = req.query.status;
    }
    const result = await bloodBankService.getBloodBanks(filter, page, limit);
    return successResponse(res, 200, 'Blood Banks retrieved successfully', result);
  } catch (error) {
    next(error);
  }
};

exports.getBloodBankById = async (req, res, next) => {
  try {
    const result = await bloodBankService.getBloodBankById(req.params.id);
    return successResponse(res, 200, 'Blood Bank retrieved successfully', result);
  } catch (error) {
    next(error);
  }
};

exports.updateBloodBank = async (req, res, next) => {
  try {
    const validatedData = updateBloodBankSchema.parse(req.body);
    const result = await bloodBankService.updateBloodBank(req.params.id, validatedData, req.user.sub);
    return successResponse(res, 200, 'Blood Bank updated successfully', result);
  } catch (error) {
    next(error);
  }
};

exports.createBranch = async (req, res, next) => {
  try {
    const validatedData = createBranchSchema.parse(req.body);
    const result = await bloodBankService.createBranch(req.params.bloodBankId, validatedData, req.user);
    return successResponse(res, 201, 'Branch created successfully', result);
  } catch (error) {
    next(error);
  }
};

exports.getAllBranches = async (req, res, next) => {
  try {
    const page = parseInt(req.query.page, 10) || 1;
    const limit = Math.min(Math.max(parseInt(req.query.limit, 10) || 20, 1), 100);
    const filter = {};
    if (req.query.search && typeof req.query.search === 'string') {
      const cleanSearch = req.query.search.trim().replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
      filter.$or = [
        { name: { $regex: cleanSearch, $options: 'i' } },
        { branchCode: { $regex: cleanSearch, $options: 'i' } },
        { city: { $regex: cleanSearch, $options: 'i' } }
      ];
    }
    if (req.query.bloodBankId) {
      filter.bloodBankId = req.query.bloodBankId;
    }
    if (req.query.status) {
      filter.status = req.query.status;
    }
    const coords = (req.query.latitude && req.query.longitude) ? {
      latitude: parseFloat(req.query.latitude),
      longitude: parseFloat(req.query.longitude)
    } : null;
    const result = await bloodBankService.getAllBranches(filter, page, limit, coords);
    return successResponse(res, 200, 'Branches retrieved successfully', result);
  } catch (error) { next(error); }
};

exports.getBranches = async (req, res, next) => {
  try {
    const page = parseInt(req.query.page, 10) || 1;
    const limit = Math.min(Math.max(parseInt(req.query.limit, 10) || 20, 1), 100);
    const result = await bloodBankService.getBranches(req.params.bloodBankId, {}, page, limit);
    return successResponse(res, 200, 'Branches retrieved successfully', result);
  } catch (error) {
    next(error);
  }
};

exports.getBranchById = async (req, res, next) => {
  try {
    const result = await bloodBankService.getBranchById(req.params.id, req.user);
    return successResponse(res, 200, 'Branch retrieved successfully', result);
  } catch (error) {
    next(error);
  }
};

exports.updateBranch = async (req, res, next) => {
  try {
    const validatedData = updateBranchSchema.parse(req.body);
    const result = await bloodBankService.updateBranch(req.params.id, validatedData, req.user);
    return successResponse(res, 200, 'Branch updated successfully', result);
  } catch (error) {
    next(error);
  }
};
