const mongoose = require('mongoose');

const screeningResponseSchema = new mongoose.Schema({
  questionCode: { type: String, required: true },
  answer: { type: mongoose.Schema.Types.Mixed, required: true },
  notes: { type: String }
}, { _id: false });

const donorScreeningSchema = new mongoose.Schema({
  screeningCode: { type: String, required: true, unique: true },
  donorId: { type: mongoose.Schema.Types.ObjectId, ref: 'Donor', required: true },
  appointmentId: { type: mongoose.Schema.Types.ObjectId, ref: 'Appointment', required: true },
  donationId: { type: mongoose.Schema.Types.ObjectId, ref: 'Donation' },
  screeningDate: { type: Date, required: true, default: Date.now },
  conductedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
  vitals: {
    bloodPressure: String,
    pulse: Number,
    temperature: Number,
    hemoglobin: Number,
    weight: Number
  },
  responses: [screeningResponseSchema],
  screeningOutcome: { type: String, enum: ['PENDING', 'ELIGIBLE', 'DEFERRED', 'INELIGIBLE', 'REQUIRES_REVIEW'], default: 'PENDING' },
  deferralId: { type: mongoose.Schema.Types.ObjectId, ref: 'Deferral' },
  notes: { type: String }
}, { timestamps: true });

donorScreeningSchema.index({ donorId: 1 });
donorScreeningSchema.index({ appointmentId: 1 });

module.exports = mongoose.model('DonorScreening', donorScreeningSchema);