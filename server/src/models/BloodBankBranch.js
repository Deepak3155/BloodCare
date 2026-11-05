const mongoose = require('mongoose');

const bloodBankBranchSchema = new mongoose.Schema({
  bloodBankId: { type: mongoose.Schema.Types.ObjectId, ref: 'BloodBank', required: true },
  name: { type: String, required: true },
  branchCode: { type: String, required: true },
  registrationNumber: { type: String },
  address: { type: String, required: true },
  city: { type: String, required: true },
  state: { type: String, required: true },
  country: { type: String, required: true },
  postalCode: { type: String, required: true },
  latitude: { type: Number },
  longitude: { type: Number },
  phone: { type: String },
  email: { type: String },
  operatingHours: { type: String },
  storageFacilities: { type: [String] },
  status: { type: String, enum: ['ACTIVE', 'INACTIVE', 'SUSPENDED'], default: 'ACTIVE' }
}, { timestamps: true });

bloodBankBranchSchema.index({ bloodBankId: 1, branchCode: 1 }, { unique: true });
bloodBankBranchSchema.index({ city: 1, state: 1 });
bloodBankBranchSchema.index({ status: 1 });

module.exports = mongoose.model('BloodBankBranch', bloodBankBranchSchema);