const mongoose = require('mongoose');

const webhookEventSchema = new mongoose.Schema({
  provider: { type: String, required: true },
  eventId: { type: String, required: true },
  eventType: { type: String, required: true },
  receivedAt: { type: Date, default: Date.now },
  processedAt: { type: Date },
  status: { type: String, enum: ['PENDING', 'PROCESSED', 'FAILED'], default: 'PENDING' },
  providerResourceId: { type: String },
  errorInformation: { type: String }
}, { timestamps: true });

// Unique compound index preventing duplicate processing of the same provider event
webhookEventSchema.index({ provider: 1, eventId: 1 }, { unique: true });

module.exports = mongoose.model('WebhookEvent', webhookEventSchema);
