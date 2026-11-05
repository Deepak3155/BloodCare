const mongoose = require('mongoose');
const { TRANSFER_STATUS } = require('../constants');

const bloodTransferSchema = new mongoose.Schema({
  transferCode: { type: String, required: true, unique: true },
  sourceBloodBankId: { type: mongoose.Schema.Types.ObjectId, ref: 'BloodBank', required: true },
  sourceBranchId: { type: mongoose.Schema.Types.ObjectId, ref: 'BloodBankBranch', required: true },
  destinationBloodBankId: { type: mongoose.Schema.Types.ObjectId, ref: 'BloodBank', required: true },
  destinationBranchId: { type: mongoose.Schema.Types.ObjectId, ref: 'BloodBankBranch', required: true },
  bloodUnitIds: [{ type: mongoose.Schema.Types.ObjectId, ref: 'BloodUnit' }],
  componentIds: [{ type: mongoose.Schema.Types.ObjectId, ref: 'BloodComponent' }],
  requestedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
  approvedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
  dispatchedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
  receivedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
  requestedAt: { type: Date },
  dispatchedAt: { type: Date },
  receivedAt: { type: Date },
  transportDetails: { type: String },
  temperatureRecords: [{ type: String }],
  status: { type: String, enum: Object.values(TRANSFER_STATUS), default: TRANSFER_STATUS.REQUESTED },
  notes: { type: String }
}, { timestamps: true });

module.exports = mongoose.model('BloodTransfer', bloodTransferSchema);