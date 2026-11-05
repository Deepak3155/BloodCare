const mongoose = require('mongoose');

const donorAchievementSchema = new mongoose.Schema({
  donorId: { type: mongoose.Schema.Types.ObjectId, ref: 'Donor', required: true },
  achievementId: { type: mongoose.Schema.Types.ObjectId, ref: 'Achievement', required: true },
  awardedAt: { type: Date, default: Date.now },
  progress: { type: Number, default: 100 },
  metadata: { type: Map, of: mongoose.Schema.Types.Mixed }
}, { timestamps: true });

donorAchievementSchema.index({ donorId: 1, achievementId: 1 }, { unique: true });

module.exports = mongoose.model('DonorAchievement', donorAchievementSchema);