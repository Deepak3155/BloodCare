const mongoose = require('mongoose');
const { CAMP_STATUS } = require('../constants');

const donationCampSchema = new mongoose.Schema({
  campCode: { type: String, required: true, unique: true },
  name: { type: String, required: true },
  organizer: { type: String },
  bloodBankId: { type: mongoose.Schema.Types.ObjectId, ref: 'BloodBank' },
  branchId: { type: mongoose.Schema.Types.ObjectId, ref: 'BloodBankBranch' },
  location: { type: String },
  address: { type: String },
  city: { type: String },
  state: { type: String },
  postalCode: { type: String },
  latitude: { type: Number },
  longitude: { type: Number },
  startDate: { type: Date, required: true },
  endDate: { type: Date },
  startTime: { type: String },
  endTime: { type: String },
  expectedDonors: { type: Number },
  registrationLimit: { type: Number },
  bookedCount: { type: Number, default: 0 },
  contactName: { type: String },
  contactPhone: { type: String },
  description: { type: String },
  status: { type: String, enum: Object.values(CAMP_STATUS), default: CAMP_STATUS.DRAFT },
  createdBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User' }
}, { timestamps: true });

module.exports = mongoose.model('DonationCamp', donationCampSchema);