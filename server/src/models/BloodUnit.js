const mongoose = require('mongoose');
const { BLOOD_UNIT_STATUS, QUALITY_STATUS, BLOOD_GROUPS } = require('../constants');

const bloodUnitSchema = new mongoose.Schema({
  unitCode: { type: String, required: true, unique: true },
  donationId: { type: mongoose.Schema.Types.ObjectId, ref: 'Donation', required: true },
  donorId: { type: mongoose.Schema.Types.ObjectId, ref: 'Donor', required: true },
  bloodBankId: { type: mongoose.Schema.Types.ObjectId, ref: 'BloodBank', required: true },
  branchId: { type: mongoose.Schema.Types.ObjectId, ref: 'BloodBankBranch', required: true },
  parentUnitId: { type: mongoose.Schema.Types.ObjectId, ref: 'BloodUnit' },
  bloodGroup: { type: String, enum: Object.values(BLOOD_GROUPS) },
  rhFactor: { type: String, enum: ['POSITIVE', 'NEGATIVE'] },
  collectionDate: { type: Date, required: true },
  collectionTime: { type: Date },
  volume: { type: Number, required: true },
  volumeUnit: { type: String, default: 'ml' },
  anticoagulant: { type: String },
  batchNumber: { type: String },
  lotNumber: { type: String },
  expiryDate: { type: Date, required: true },
  storageLocationId: { type: mongoose.Schema.Types.ObjectId, ref: 'StorageLocation' },
  status: { type: String, enum: Object.values(BLOOD_UNIT_STATUS), default: BLOOD_UNIT_STATUS.COLLECTED },
  qualityStatus: { type: String, enum: Object.values(QUALITY_STATUS), default: QUALITY_STATUS.PENDING },
  currentOwnerType: { type: String, enum: ['BLOOD_BANK', 'HOSPITAL', 'PATIENT'], required: true },
  currentOwnerId: { type: mongoose.Schema.Types.ObjectId, required: true }
}, { timestamps: true });

bloodUnitSchema.index({ donationId: 1 });
bloodUnitSchema.index({ donorId: 1 });
bloodUnitSchema.index({ bloodGroup: 1, rhFactor: 1 });
bloodUnitSchema.index({ status: 1 });
bloodUnitSchema.index({ expiryDate: 1 });
bloodUnitSchema.index({ branchId: 1 });
bloodUnitSchema.index({ bloodBankId: 1 });
bloodUnitSchema.index({ bloodGroup: 1, rhFactor: 1, status: 1, expiryDate: 1 });

module.exports = mongoose.model('BloodUnit', bloodUnitSchema);