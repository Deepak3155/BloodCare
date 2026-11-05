const mongoose = require('mongoose');

const sessionSchema = new mongoose.Schema({
  userId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
  ip: { type: String },
  userAgent: { type: String },
  lastUsedAt: { type: Date, default: Date.now },
  revokedAt: { type: Date }
}, { timestamps: true });

sessionSchema.index({ userId: 1 });

module.exports = mongoose.model('Session', sessionSchema);