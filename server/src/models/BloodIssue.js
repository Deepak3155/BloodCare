const mongoose = require('mongoose');
const { ISSUE_STATUS, TRANSFUSION_STATUS } = require('../constants');

const bloodIssueSchema = new mongoose.Schema({
  issueCode: { type: String, required: true, unique: true },
  bloodRequestId: { type: mongoose.Schema.Types.ObjectId, ref: 'BloodRequest', required: true },
  reservationId: { type: mongoose.Schema.Types.ObjectId, ref: 'BloodReservation' },
  hospitalId: { type: mongoose.Schema.Types.ObjectId, ref: 'Hospital', required: true },
  patientId: { type: mongoose.Schema.Types.ObjectId, ref: 'Patient', required: true },
  bloodUnitId: { type: mongoose.Schema.Types.ObjectId, ref: 'BloodUnit' },
  componentId: { type: mongoose.Schema.Types.ObjectId, ref: 'BloodComponent' },
  issuedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
  issuedAt: { type: Date, default: Date.now },
  receivedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
  receivedAt: { type: Date },
  issueStatus: { type: String, enum: Object.values(ISSUE_STATUS), default: ISSUE_STATUS.ISSUED },
  transfusionStatus: { type: String, enum: Object.values(TRANSFUSION_STATUS), default: TRANSFUSION_STATUS.NOT_RECORDED },
  returnStatus: { type: String },
  notes: { type: String }
}, { timestamps: true });

module.exports = mongoose.model('BloodIssue', bloodIssueSchema);