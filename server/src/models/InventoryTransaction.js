const mongoose = require('mongoose');
const { TRANSACTION_TYPES } = require('../constants');

const inventoryTransactionSchema = new mongoose.Schema({
  transactionCode: { type: String, required: true, unique: true },
  bloodUnitId: { type: mongoose.Schema.Types.ObjectId, ref: 'BloodUnit' },
  componentId: { type: mongoose.Schema.Types.ObjectId, ref: 'BloodComponent' },
  bloodBankId: { type: mongoose.Schema.Types.ObjectId, ref: 'BloodBank', required: true },
  branchId: { type: mongoose.Schema.Types.ObjectId, ref: 'BloodBankBranch', required: true },
  transactionType: { type: String, enum: Object.values(TRANSACTION_TYPES), required: true },
  previousStatus: { type: String },
  newStatus: { type: String },
  sourceLocationId: { type: mongoose.Schema.Types.ObjectId, ref: 'StorageLocation' },
  destinationLocationId: { type: mongoose.Schema.Types.ObjectId, ref: 'StorageLocation' },
  quantity: { type: Number, default: 1 },
  performedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
  referenceType: { type: String },
  referenceId: { type: mongoose.Schema.Types.ObjectId },
  reason: { type: String },
  metadata: { type: Map, of: mongoose.Schema.Types.Mixed }
}, { timestamps: true });

inventoryTransactionSchema.index({ bloodUnitId: 1 });
inventoryTransactionSchema.index({ componentId: 1 });
inventoryTransactionSchema.index({ transactionType: 1 });
inventoryTransactionSchema.index({ branchId: 1 });
inventoryTransactionSchema.index({ createdAt: 1 });
inventoryTransactionSchema.index({ referenceType: 1, referenceId: 1 });

module.exports = mongoose.model('InventoryTransaction', inventoryTransactionSchema);