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

bloodIssueSchema.index({ bloodRequestId: 1 });
bloodIssueSchema.index({ hospitalId: 1 });
bloodIssueSchema.index({ componentId: 1 }, { unique: true, partialFilterExpression: { componentId: { $type: 'objectId' } } });
bloodIssueSchema.index({ bloodUnitId: 1 }, { unique: true, partialFilterExpression: { bloodUnitId: { $type: 'objectId' } } });
bloodIssueSchema.index({ reservationId: 1 }, { unique: true, partialFilterExpression: { reservationId: { $type: 'objectId' } } });

module.exports = mongoose.model('BloodIssue', bloodIssueSchema);