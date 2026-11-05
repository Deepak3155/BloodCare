const mongoose = require('mongoose');

const refreshTokenSchema = new mongoose.Schema({
  userId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
  tokenHash: { type: String, required: true },
  sessionId: { type: mongoose.Schema.Types.ObjectId, ref: 'Session', required: true },
  expiresAt: { type: Date, required: true },
  revokedAt: { type: Date },
  replacedByTokenId: { type: mongoose.Schema.Types.ObjectId, ref: 'RefreshToken' },
  createdByIp: { type: String },
  userAgent: { type: String }
}, { timestamps: true });

refreshTokenSchema.index({ userId: 1 });
refreshTokenSchema.index({ tokenHash: 1 });
refreshTokenSchema.index({ sessionId: 1 });

module.exports = mongoose.model('RefreshToken', refreshTokenSchema);