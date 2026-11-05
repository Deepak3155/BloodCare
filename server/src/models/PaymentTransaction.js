const mongoose = require('mongoose');
const { PAYMENT_STATUS } = require('../constants');

const paymentTransactionSchema = new mongoose.Schema({
  transactionId: { type: String, required: true, unique: true },
  provider: { type: String, required: true },
  providerOrderId: { type: String },
  providerPaymentId: { type: String },
  providerSignature: { type: String },
  userId: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
  amount: { type: Number, required: true },
  currency: { type: String, default: 'USD' },
  purpose: { type: String },
  status: { type: String, enum: Object.values(PAYMENT_STATUS), default: PAYMENT_STATUS.CREATED },
  failureReason: { type: String },
  verifiedAt: { type: Date },
  metadata: { type: Map, of: mongoose.Schema.Types.Mixed }
}, { timestamps: true });

module.exports = mongoose.model('PaymentTransaction', paymentTransactionSchema);