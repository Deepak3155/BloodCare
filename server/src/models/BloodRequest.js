const mongoose = require('mongoose');
const { URGENCY, REQUEST_STATUS, BLOOD_GROUPS, COMPONENT_TYPES } = require('../constants');

const bloodRequestSchema = new mongoose.Schema({
  requestCode: { type: String, required: true, unique: true },
  hospitalId: { type: mongoose.Schema.Types.ObjectId, ref: 'Hospital', required: true },
  patientId: { type: mongoose.Schema.Types.ObjectId, ref: 'Patient', required: true },
  requestedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
  bloodBankId: { type: mongoose.Schema.Types.ObjectId, ref: 'BloodBank' },
  branchId: { type: mongoose.Schema.Types.ObjectId, ref: 'BloodBankBranch' },
  bloodGroup: { type: String, enum: Object.values(BLOOD_GROUPS), required: true },
  rhFactor: { type: String, enum: ['POSITIVE', 'NEGATIVE'], required: true },
  componentType: { type: String, enum: Object.values(COMPONENT_TYPES), required: true },
  unitsRequested: { type: Number, required: true, min: 1 },
  reservedUnits: { type: Number, default: 0, min: 0 },
  fulfilledUnits: { type: Number, default: 0, min: 0 },
  urgency: { type: String, enum: Object.values(URGENCY), default: URGENCY.ROUTINE },
  requiredBy: { type: Date, required: true },
  clinicalIndication: { type: String },
  doctorName: { type: String },
  doctorContact: { type: String },
  requestNotes: { type: String },
  status: { type: String, enum: Object.values(REQUEST_STATUS), default: REQUEST_STATUS.PENDING },
  approvedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
  approvedAt: { type: Date },
  rejectedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
  rejectedAt: { type: Date },
  rejectionReason: { type: String },
  fulfilledAt: { type: Date }
}, { timestamps: true });

bloodRequestSchema.index({ hospitalId: 1 });
bloodRequestSchema.index({ patientId: 1 });
bloodRequestSchema.index({ bloodGroup: 1, rhFactor: 1 });
bloodRequestSchema.index({ urgency: 1 });
bloodRequestSchema.index({ status: 1 });
bloodRequestSchema.index({ requiredBy: 1 });
bloodRequestSchema.index({ createdAt: 1 });

module.exports = mongoose.model('BloodRequest', bloodRequestSchema);