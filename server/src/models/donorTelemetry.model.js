const mongoose = require('mongoose');

const donorTelemetrySchema = new mongoose.Schema(
  {
    donorId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Donor',
      required: true,
      index: true,
    },
    emergencyId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'EmergencyRequest',
      required: true,
      index: true,
    },
    liveLocation: {
      type: {
        type: String,
        enum: ['Point'],
        default: 'Point',
      },
      coordinates: {
        // [longitude, latitude] — GeoJSON order
        type: [Number],
        required: true,
      },
    },
    accuracyMeters: {
      type: Number,
      default: null,
      min: 0,
    },
    trackingMode: {
      type: String,
      enum: ['SNAPSHOT', 'SCOPED_LIVE'],
      default: 'SCOPED_LIVE',
    },
    isActive: {
      type: Boolean,
      default: true,
      index: true,
    },
    locationUpdatedAt: {
      type: Date,
      default: Date.now,
      index: true,
    },
    expiresAt: {
      type: Date,
      required: true,
      index: { expireAfterSeconds: 0 }, // TTL auto-cleanup for privacy
    },
    stoppedAt: {
      type: Date,
      default: null,
    },
    stopReason: {
      type: String,
      enum: ['MANUAL_STOP', 'REQUEST_CLOSED', 'EXPIRED', 'DISCONNECTED', null],
      default: null,
    },
  },
  { timestamps: true }
);

donorTelemetrySchema.index({ liveLocation: '2dsphere' });
donorTelemetrySchema.index({ donorId: 1, emergencyId: 1 }, { unique: true });

module.exports = mongoose.model('DonorTelemetry', donorTelemetrySchema);