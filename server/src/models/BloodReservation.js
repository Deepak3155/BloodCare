const mongoose = require('mongoose');
const { RESERVATION_STATUS } = require('../constants');

const bloodReservationSchema = new mongoose.Schema({
  reservationCode: { type: String, required: true, unique: true },
  bloodRequestId: { type: mongoose.Schema.Types.ObjectId, ref: 'BloodRequest', required: true },
  hospitalId: { type: mongoose.Schema.Types.ObjectId, ref: 'Hospital', required: true },
  patientId: { type: mongoose.Schema.Types.ObjectId, ref: 'Patient', required: true },
  
  bloodUnitId: { type: mongoose.Schema.Types.ObjectId, ref: 'BloodUnit' },
  componentId: { type: mongoose.Schema.Types.ObjectId, ref: 'BloodComponent' },
  
  reservedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
  reservedAt: { type: Date, default: Date.now },
  expiresAt: { type: Date, required: true },
  status: { type: String, enum: Object.values(RESERVATION_STATUS), default: RESERVATION_STATUS.ACTIVE },
  releasedAt: { type: Date },
  releaseReason: { type: String }
}, { timestamps: true });

// Ensure one unit cannot have multiple ACTIVE reservations
bloodReservationSchema.index({ bloodUnitId: 1 }, { unique: true, partialFilterExpression: { status: RESERVATION_STATUS.ACTIVE, bloodUnitId: { $type: 'objectId' } } });
bloodReservationSchema.index({ componentId: 1 }, { unique: true, partialFilterExpression: { status: RESERVATION_STATUS.ACTIVE, componentId: { $type: 'objectId' } } });

module.exports = mongoose.model('BloodReservation', bloodReservationSchema);