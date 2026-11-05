const mongoose = require('mongoose');

const tokenSchema = new mongoose.Schema({
  userId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
  tokenHash: { type: String, required: true },
  type: { type: String, enum: ['PASSWORD_RESET', 'EMAIL_VERIFICATION', 'PHONE_OTP'], required: true },
  expiresAt: { type: Date, required: true },
  usedAt: { type: Date }
}, { timestamps: true });

tokenSchema.index({ userId: 1, type: 1 });
tokenSchema.index({ tokenHash: 1 });

module.exports = mongoose.model('Token', tokenSchema);