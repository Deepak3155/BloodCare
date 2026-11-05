const mongoose = require('mongoose');
const { Patient, BloodRequest, BloodIssue } = require('../models');
const { generateCode } = require('./sequence.service');
const auditService = require('./audit.service');

exports.createPatient = async (hospitalId, createdBy, data) => {
  const session = await mongoose.startSession();
  session.startTransaction();

  try {
    // Generate code outside the transaction to prevent Write Conflict on concurrent requests
    const patientCode = await generateCode('PAT', 'Patient', 6);

    const [patient] = await Patient.create([{
      ...data,
      patientCode,
      hospitalId,
      createdBy
    }], { session });

    await auditService.createAuditLog({
      action: 'PATIENT_CREATED',
      actorUserId: createdBy,
      entityType: 'Patient',
      entityId: patient._id,
      newValues: { patientCode, hospitalId, ...data }
    }, { session });

    await session.commitTransaction();
    return patient;
  } catch (error) {
    await session.abortTransaction();
    throw error;
  } finally {
    session.endSession();
  }
};

exports.updatePatient = async (hospitalId, patientId, updatedBy, data) => {
  const session = await mongoose.startSession();
  session.startTransaction();

  try {
    const patient = await Patient.findOne({ _id: patientId, hospitalId }).session(session);
    if (!patient) {
      const error = new Error('Patient not found or unauthorized');
      error.statusCode = 404;
      throw error;
    }

    const oldValues = patient.toObject();
    Object.assign(patient, data);
    await patient.save({ session });

    await auditService.createAuditLog({
      action: 'PATIENT_UPDATED',
      actorUserId: updatedBy,
      entityType: 'Patient',
      entityId: patient._id,
      oldValues,
      newValues: data
    }, { session });

    await session.commitTransaction();
    return patient;
  } catch (error) {
    await session.abortTransaction();
    throw error;
  } finally {
    session.endSession();
  }
};

exports.getPatientById = async (hospitalId, patientId) => {
  const patient = await Patient.findOne({ _id: patientId, hospitalId }).lean();
  if (!patient) {
    const error = new Error('Patient not found or unauthorized');
    error.statusCode = 404;
    throw error;
  }
  return patient;
};

exports.getPatients = async (hospitalId, filters = {}, page = 1, limit = 20) => {
  const skip = (page - 1) * limit;
  const query = { hospitalId };

  if (filters.search) {
    query.$or = [
      { firstName: new RegExp(filters.search, 'i') },
      { lastName: new RegExp(filters.search, 'i') },
      { patientCode: new RegExp(filters.search, 'i') },
      { medicalRecordNumber: new RegExp(filters.search, 'i') }
    ];
  }

  const [items, total] = await Promise.all([
    Patient.find(query).sort({ createdAt: -1 }).skip(skip).limit(limit).lean(),
    Patient.countDocuments(query)
  ]);

  return { items, total, page, limit, totalPages: Math.ceil(total / limit) };
};
