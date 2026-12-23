const mongoose = require('mongoose');
const {
  EMERGENCY_SEVERITY,
  VERIFICATION_STATUS,
  EMERGENCY_ALERT_STATUS,
  EMERGENCY_STATUS,
  BLOOD_GROUPS,
  COMPONENT_TYPES,
} = require('../constants');

const emergencyRequestSchema = new mongoose.Schema(
  {
    emergencyCode: { type: String, required: true, unique: true },
    bloodRequestId: { type: mongoose.Schema.Types.ObjectId, ref: 'BloodRequest' },
    hospitalId: { type: mongoose.Schema.Types.ObjectId, ref: 'Hospital' },
    patientId: { type: mongoose.Schema.Types.ObjectId, ref: 'Patient' },
    requestedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
    bloodGroup: { type: String, enum: Object.values(BLOOD_GROUPS), required: true },
    rhFactor: { type: String, enum: ['POSITIVE', 'NEGATIVE'], required: true },
    componentType: { type: String, enum: Object.values(COMPONENT_TYPES), required: true },
    unitsRequired: { type: Number, required: true, min: 1 },
    requiredImmediately: { type: Boolean, default: true },
    emergencyType: { type: String },
    severity: { type: String, enum: Object.values(EMERGENCY_SEVERITY), required: true },
    incidentDetails: { type: String },
    hospitalLocation: { type: String },
    contactPerson: { type: String },
    contactPhone: { type: String },
    doctorName: { type: String },
    doctorContact: { type: String },
    verificationStatus: {
      type: String,
      enum: Object.values(VERIFICATION_STATUS),
      default: VERIFICATION_STATUS.PENDING,
    },
    alertStatus: {
      type: String,
      enum: Object.values(EMERGENCY_ALERT_STATUS),
      default: EMERGENCY_ALERT_STATUS.NOT_STARTED,
    },
    status: {
      type: String,
      enum: Object.values(EMERGENCY_STATUS),
      default: EMERGENCY_STATUS.OPEN,
    },
    queuedDonors: [
      {
        donorId: { type: mongoose.Schema.Types.ObjectId, ref: 'Donor', required: true },
        queuedAt: { type: Date, default: Date.now },
        queuedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
      },
    ],
  },
  { timestamps: true }
);

emergencyRequestSchema.index({ severity: 1 });
emergencyRequestSchema.index({ status: 1 });
emergencyRequestSchema.index({ createdAt: 1 });

module.exports = mongoose.model('EmergencyRequest', emergencyRequestSchema);