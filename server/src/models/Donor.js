const mongoose = require('mongoose');
const { BLOOD_GROUPS, DONOR_STATUS, DONOR_AVAILABILITY, VERIFICATION_STATUS } = require('../constants');

const donorSchema = new mongoose.Schema({
  userId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, unique: true },
  donorCode: { type: String, required: true, unique: true },
  dateOfBirth: { type: Date, required: true },
  gender: { type: String, enum: ['MALE', 'FEMALE', 'OTHER'], required: true },
  bloodGroup: { type: String, enum: Object.values(BLOOD_GROUPS) },
  rhFactor: { type: String, enum: ['POSITIVE', 'NEGATIVE'] },
  bloodGroupVerified: { type: Boolean, default: false },
  bloodGroupVerifiedAt: { type: Date },
  bloodGroupVerifiedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
  city: { type: String, required: true },
  state: { type: String, required: true },
  postalCode: { type: String, required: true },
  latitude: { type: Number },
  longitude: { type: Number },
  preferredDonationLocations: [{ type: mongoose.Schema.Types.ObjectId, ref: 'BloodBankBranch' }],
  donorStatus: { type: String, enum: Object.values(DONOR_STATUS), default: DONOR_STATUS.ACTIVE },
  availabilityStatus: { type: String, enum: Object.values(DONOR_AVAILABILITY), default: DONOR_AVAILABILITY.AVAILABLE },
  emergencyAvailability: { type: Boolean, default: false },
  isLiveSharing: { type: Boolean, default: false },
  lastLocationPingAt: { type: Date, default: null },
  cooldownUntil: { type: Date, default: null },
  totalDonations: { type: Number, default: 0 },
  totalPoints: { type: Number, default: 0 },
  lastDonationDate: { type: Date },
  nextEligibleDate: { type: Date },
  preferredContactMethod: { type: String, enum: ['EMAIL', 'PHONE', 'SMS', 'ANY'], default: 'ANY' },
  notificationPreferences: { type: Map, of: Boolean },
  donorConsent: { type: Boolean, required: true },
  privacyConsent: { type: Boolean, required: true },
  consentDate: { type: Date, default: Date.now },
  verificationStatus: { type: String, enum: Object.values(VERIFICATION_STATUS), default: VERIFICATION_STATUS.PENDING },
  verifiedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
  verifiedAt: { type: Date },
  notes: { type: String },
  deletedAt: { type: Date }
}, { timestamps: true });

donorSchema.index({ bloodGroup: 1, rhFactor: 1 });
donorSchema.index({ city: 1, state: 1 });
donorSchema.index({ availabilityStatus: 1 });
donorSchema.index({ emergencyAvailability: 1 });
donorSchema.index({ nextEligibleDate: 1 });
donorSchema.index({ cooldownUntil: 1 });

module.exports = mongoose.model('Donor', donorSchema);