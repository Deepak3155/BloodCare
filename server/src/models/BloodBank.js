const mongoose = require('mongoose');

const bloodBankSchema = new mongoose.Schema({
  name: { type: String, required: true },
  registrationNumber: { type: String, required: true, unique: true },
  licenseNumber: { type: String },
  organizationType: { type: String },
  address: { type: String, required: true },
  city: { type: String, required: true },
  state: { type: String, required: true },
  country: { type: String, required: true },
  postalCode: { type: String, required: true },
  latitude: { type: Number },
  longitude: { type: Number },
  contactPhone: { type: String, required: true },
  contactEmail: { type: String, required: true },
  website: { type: String },
  operatingHours: { type: String },
  emergencyContact: { type: String },
  status: { type: String, enum: ['ACTIVE', 'INACTIVE', 'SUSPENDED'], default: 'ACTIVE' },
  createdBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User' }
}, { timestamps: true });

bloodBankSchema.index({ licenseNumber: 1 });

module.exports = mongoose.model('BloodBank', bloodBankSchema);