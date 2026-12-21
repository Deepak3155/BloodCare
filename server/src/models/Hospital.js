const mongoose = require('mongoose');
const { VERIFICATION_STATUS } = require('../constants');

const hospitalSchema = new mongoose.Schema({
  userId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: false },
  bloodBankId: { type: mongoose.Schema.Types.ObjectId, ref: 'BloodBank', required: false },
  hospitalCode: { type: String, required: true, unique: true },
  legalName: { type: String, required: true },
  displayName: { type: String },
  registrationNumber: { type: String, required: true, unique: true },
  licenseNumber: { type: String },
  address: { type: String, required: true },
  city: { type: String, required: true },
  state: { type: String, required: true },
  country: { type: String, required: true },
  postalCode: { type: String, required: true },
  latitude: { type: Number },
  longitude: { type: Number },
  phone: { type: String, required: true },
  email: { type: String, required: true },
  emergencyPhone: { type: String },
  website: { type: String },
  emergencyDepartment: { type: Boolean, default: false },
  authorizedContact: { type: String },
  verificationStatus: { type: String, enum: Object.values(VERIFICATION_STATUS), default: VERIFICATION_STATUS.PENDING },
  verifiedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
  verifiedAt: { type: Date },
  rejectionReason: { type: String },
  verificationNotes: { type: String },
  status: { type: String, enum: ['ACTIVE', 'INACTIVE', 'SUSPENDED'], default: 'ACTIVE' },
  deletedAt: { type: Date }
}, { timestamps: true });

hospitalSchema.index({ city: 1, state: 1 });
hospitalSchema.index({ verificationStatus: 1 });
hospitalSchema.index({ status: 1 });

module.exports = mongoose.model('Hospital', hospitalSchema);