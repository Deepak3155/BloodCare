const mongoose = require('mongoose');
const { COMPONENT_TYPES, BLOOD_UNIT_STATUS, QUALITY_STATUS, BLOOD_GROUPS } = require('../constants');

const bloodComponentSchema = new mongoose.Schema({
  componentCode: { type: String, required: true, unique: true },
  parentUnitId: { type: mongoose.Schema.Types.ObjectId, ref: 'BloodUnit', required: true },
  donationId: { type: mongoose.Schema.Types.ObjectId, ref: 'Donation', required: true },
  donorId: { type: mongoose.Schema.Types.ObjectId, ref: 'Donor', required: true },
  bloodBankId: { type: mongoose.Schema.Types.ObjectId, ref: 'BloodBank', required: true },
  branchId: { type: mongoose.Schema.Types.ObjectId, ref: 'BloodBankBranch', required: true },
  componentType: { type: String, enum: Object.values(COMPONENT_TYPES), required: true },
  bloodGroup: { type: String, enum: Object.values(BLOOD_GROUPS), required: true },
  rhFactor: { type: String, enum: ['POSITIVE', 'NEGATIVE'], required: true },
  preparationDate: { type: Date, required: true },
  expiryDate: { type: Date, required: true },
  volume: { type: Number, required: true },
  volumeUnit: { type: String, default: 'ml' },
  storageTemperature: { type: String },
  storageLocationId: { type: mongoose.Schema.Types.ObjectId, ref: 'StorageLocation' },
  status: { type: String, enum: Object.values(BLOOD_UNIT_STATUS), default: BLOOD_UNIT_STATUS.COLLECTED },
  qualityStatus: { type: String, enum: Object.values(QUALITY_STATUS), default: QUALITY_STATUS.PENDING }
}, { timestamps: true });

bloodComponentSchema.index({ parentUnitId: 1 });
bloodComponentSchema.index({ componentType: 1 });
bloodComponentSchema.index({ status: 1 });
bloodComponentSchema.index({ expiryDate: 1 });

module.exports = mongoose.model('BloodComponent', bloodComponentSchema);
bloodComponentSchema.index({ status: 1, expiryDate: 1, bloodGroup: 1, rhFactor: 1, componentType: 1 });
