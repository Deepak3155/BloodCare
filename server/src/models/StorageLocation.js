const mongoose = require('mongoose');
const { STORAGE_TYPES, STORAGE_STATUS } = require('../constants');

const storageLocationSchema = new mongoose.Schema({
  bloodBankId: { type: mongoose.Schema.Types.ObjectId, ref: 'BloodBank', required: true },
  branchId: { type: mongoose.Schema.Types.ObjectId, ref: 'BloodBankBranch', required: true },
  locationCode: { type: String, required: true },
  name: { type: String, required: true },
  storageType: { type: String, enum: Object.values(STORAGE_TYPES), required: true },
  temperatureRange: { type: String },
  capacity: { type: Number },
  currentOccupancy: { type: Number, default: 0 },
  status: { type: String, enum: Object.values(STORAGE_STATUS), default: STORAGE_STATUS.ACTIVE },
  monitoringEnabled: { type: Boolean, default: false }
}, { timestamps: true });

module.exports = mongoose.model('StorageLocation', storageLocationSchema);