const patientService = require('../services/patient.service');
const { createPatientSchema, updatePatientSchema } = require('../validators/patient.validators');
const { successResponse } = require('../utils/response');

exports.createPatient = async (req, res, next) => {
  try {
    const validatedData = createPatientSchema.parse(req.body);
    const patient = await patientService.createPatient(req.user.hospitalId, req.user.sub, validatedData);
    return successResponse(res, 201, 'Patient created successfully', patient);
  } catch (error) {
    next(error);
  }
};

exports.getPatients = async (req, res, next) => {
  try {
    const page = parseInt(req.query.page, 10) || 1;
    const limit = Math.min(Math.max(parseInt(req.query.limit, 10) || 20, 1), 100);
    const search = req.query.search;
    
    const result = await patientService.getPatients(req.user.hospitalId, { search }, page, limit);
    return successResponse(res, 200, 'Patients retrieved', result);
  } catch (error) {
    next(error);
  }
};

exports.getPatientById = async (req, res, next) => {
  try {
    const patient = await patientService.getPatientById(req.user.hospitalId, req.params.id);
    return successResponse(res, 200, 'Patient retrieved', patient);
  } catch (error) {
    next(error);
  }
};

exports.updatePatient = async (req, res, next) => {
  try {
    const validatedData = updatePatientSchema.parse(req.body);
    const patient = await patientService.updatePatient(req.user.hospitalId, req.params.id, req.user.sub, validatedData);
    return successResponse(res, 200, 'Patient updated successfully', patient);
  } catch (error) {
    next(error);
  }
};
