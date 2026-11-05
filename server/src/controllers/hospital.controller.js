const hospitalService = require('../services/hospital.service');
const { registerHospitalSchema, updateHospitalProfileSchema, verifyHospitalSchema } = require('../validators/hospital.validators');
const { successResponse } = require('../utils/response');

exports.registerHospital = async (req, res, next) => {
  try {
    const validatedData = registerHospitalSchema.parse(req.body);
    const result = await hospitalService.registerHospital(validatedData);
    return successResponse(res, 201, 'Hospital registered successfully', result);
  } catch (error) {
    next(error);
  }
};

exports.verifyHospital = async (req, res, next) => {
  try {
    const validatedData = verifyHospitalSchema.parse(req.body);
    const result = await hospitalService.verifyHospital(req.params.id, validatedData, req.user);
    return successResponse(res, 200, 'Hospital verification updated successfully', result);
  } catch (error) {
    next(error);
  }
};

exports.getMe = async (req, res, next) => {
  try {
    const result = await hospitalService.getHospitalProfile(req.user.sub);
    return successResponse(res, 200, 'Hospital profile retrieved successfully', result);
  } catch (error) {
    next(error);
  }
};

exports.updateMe = async (req, res, next) => {
  try {
    const validatedData = updateHospitalProfileSchema.parse(req.body);
    const result = await hospitalService.updateHospitalProfile(req.user.sub, validatedData);
    return successResponse(res, 200, 'Hospital profile updated successfully', result);
  } catch (error) {
    next(error);
  }
};

exports.listHospitals = async (req, res, next) => {
  try {
    const result = await hospitalService.listHospitals();
    return successResponse(res, 200, 'Hospitals retrieved successfully', result);
  } catch (error) {
    next(error);
  }
};

exports.getHospital = async (req, res, next) => {
  try {
    const result = await hospitalService.getHospitalById(req.params.id);
    return successResponse(res, 200, 'Hospital retrieved successfully', result);
  } catch (error) {
    next(error);
  }
};
