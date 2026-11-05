const mongoose = require('mongoose');
const { DONATION_TYPES, ELIGIBILITY_STATUS, COLLECTION_STATUS, BLOOD_GROUPS } = require('../constants');

const donationSchema = new mongoose.Schema({
  donationCode: { type: String, required: true, unique: true },
  donorId: { type: mongoose.Schema.Types.ObjectId, ref: 'Donor', required: true },
  bloodBankId: { type: mongoose.Schema.Types.ObjectId, ref: 'BloodBank', required: true },
  branchId: { type: mongoose.Schema.Types.ObjectId, ref: 'BloodBankBranch', required: true },
  appointmentId: { type: mongoose.Schema.Types.ObjectId, ref: 'Appointment' },
  campId: { type: mongoose.Schema.Types.ObjectId, ref: 'DonationCamp' },
  donationType: { type: String, enum: Object.values(DONATION_TYPES), required: true },
  donationDate: { type: Date, required: true },
  startTime: { type: Date },
  endTime: { type: Date },
  collectionVolume: { type: Number },
  collectionUnit: { type: String, default: 'ml' },
  bloodGroup: { type: String, enum: Object.values(BLOOD_GROUPS) },
  rhFactor: { type: String, enum: ['POSITIVE', 'NEGATIVE'] },
  donorScreeningId: { type: mongoose.Schema.Types.ObjectId },
  eligibilityStatus: { type: String, enum: Object.values(ELIGIBILITY_STATUS), default: ELIGIBILITY_STATUS.PENDING },
  collectionStatus: { type: String, enum: Object.values(COLLECTION_STATUS), default: COLLECTION_STATUS.SCHEDULED },
  collectedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
  pointsAwarded: { type: Boolean, default: false },
  notes: { type: String }
}, { timestamps: true });

donationSchema.index({ donorId: 1 });
donationSchema.index({ donationDate: 1 });
donationSchema.index({ bloodBankId: 1 });
donationSchema.index({ branchId: 1 });
donationSchema.index({ collectionStatus: 1 });

module.exports = mongoose.model('Donation', donationSchema);