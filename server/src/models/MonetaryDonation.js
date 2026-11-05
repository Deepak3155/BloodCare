const mongoose = require('mongoose');
const { MONETARY_DONATION_PURPOSE } = require('../constants');

const monetaryDonationSchema = new mongoose.Schema({
  donationCode: { type: String, required: true, unique: true },
  donorUserId: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
  donorName: { type: String, required: true },
  donorEmail: { type: String },
  amount: { type: Number, required: true },
  currency: { type: String, default: 'USD' },
  purpose: { type: String, enum: Object.values(MONETARY_DONATION_PURPOSE), default: MONETARY_DONATION_PURPOSE.GENERAL_FUND },
  paymentTransactionId: { type: mongoose.Schema.Types.ObjectId, ref: 'PaymentTransaction' },
  anonymous: { type: Boolean, default: false },
  receiptRequired: { type: Boolean, default: false },
  receiptEmail: { type: String },
  status: { type: String, default: 'COMPLETED' },
  donatedAt: { type: Date, default: Date.now }
}, { timestamps: true });

module.exports = mongoose.model('MonetaryDonation', monetaryDonationSchema);