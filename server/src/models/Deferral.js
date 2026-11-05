const mongoose = require('mongoose');
const { DEFERRAL_TYPES, DEFERRAL_STATUS } = require('../constants');

const deferralSchema = new mongoose.Schema({
  donorId: { type: mongoose.Schema.Types.ObjectId, ref: 'Donor', required: true },
  donationId: { type: mongoose.Schema.Types.ObjectId, ref: 'Donation' },
  deferralType: { type: String, enum: Object.values(DEFERRAL_TYPES), required: true },
  reasonCode: { type: String, required: true },
  reason: { type: String, required: true },
  startDate: { type: Date, required: true },
  endDate: { type: Date },
  permanent: { type: Boolean, default: false },
  status: { type: String, enum: Object.values(DEFERRAL_STATUS), default: DEFERRAL_STATUS.ACTIVE },
  recordedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
  approvedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
  notes: { type: String }
}, { timestamps: true });

module.exports = mongoose.model('Deferral', deferralSchema);