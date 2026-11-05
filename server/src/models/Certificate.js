const mongoose = require('mongoose');

const certificateSchema = new mongoose.Schema({
  certificateCode: { type: String, required: true, unique: true },
  donorId: { type: mongoose.Schema.Types.ObjectId, ref: 'Donor', required: true },
  donationId: { type: mongoose.Schema.Types.ObjectId, ref: 'Donation' },
  certificateType: { type: String, required: true },
  issueDate: { type: Date, required: true },
  documentUrl: { type: String },
  verificationHash: { type: String },
  status: { type: String, default: 'ACTIVE' }
}, { timestamps: true });

// Smallest justified schema change: partial unique index for active certificates
// to ensure exact idempotency under high concurrency.
certificateSchema.index({ donationId: 1 }, { unique: true, partialFilterExpression: { status: 'ACTIVE' } });

module.exports = mongoose.model('Certificate', certificateSchema);
