const mongoose = require('mongoose');
const { APPOINTMENT_STATUS } = require('../constants');

const appointmentSchema = new mongoose.Schema({
  appointmentCode: { type: String, required: true, unique: true },
  donorId: { type: mongoose.Schema.Types.ObjectId, ref: 'Donor', required: true },
  bloodBankId: { type: mongoose.Schema.Types.ObjectId, ref: 'BloodBank' },
  branchId: { type: mongoose.Schema.Types.ObjectId, ref: 'BloodBankBranch' },
  campId: { type: mongoose.Schema.Types.ObjectId, ref: 'DonationCamp' },
  appointmentDate: { type: Date, required: true },
  startTime: { type: String },
  endTime: { type: String },
  appointmentType: { type: String },
  status: { type: String, enum: Object.values(APPOINTMENT_STATUS), default: APPOINTMENT_STATUS.BOOKED },
  checkedInAt: { type: Date },
  cancelledAt: { type: Date },
  cancellationReason: { type: String }
}, { timestamps: true });

appointmentSchema.index({ donorId: 1 });
appointmentSchema.index({ appointmentDate: 1 });
appointmentSchema.index({ branchId: 1 });
appointmentSchema.index({ status: 1 });

module.exports = mongoose.model('Appointment', appointmentSchema);