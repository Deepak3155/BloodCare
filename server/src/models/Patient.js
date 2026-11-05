const mongoose = require('mongoose');
const { BLOOD_GROUPS } = require('../constants');

const patientSchema = new mongoose.Schema({
  patientCode: { type: String, required: true },
  hospitalId: { type: mongoose.Schema.Types.ObjectId, ref: 'Hospital', required: true },
  firstName: { type: String, required: true },
  lastName: { type: String, required: true },
  dateOfBirth: { type: Date },
  gender: { type: String, enum: ['MALE', 'FEMALE', 'OTHER'] },
  bloodGroup: { type: String, enum: Object.values(BLOOD_GROUPS) },
  rhFactor: { type: String, enum: ['POSITIVE', 'NEGATIVE'] },
  bloodGroupVerified: { type: Boolean, default: false },
  bloodGroupVerifiedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
  medicalRecordNumber: { type: String },
  ward: { type: String },
  room: { type: String },
  doctorName: { type: String },
  doctorContact: { type: String },
  diagnosis: { type: String },
  status: { type: String, default: 'ACTIVE' },
  createdBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
  deletedAt: { type: Date }
}, { timestamps: true });

patientSchema.index({ hospitalId: 1, patientCode: 1 }, { unique: true });

module.exports = mongoose.model('Patient', patientSchema);