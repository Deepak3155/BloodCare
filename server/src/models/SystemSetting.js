const mongoose = require('mongoose');

const systemSettingSchema = new mongoose.Schema({
  settingKey: { type: String, required: true, uppercase: true, trim: true },
  bloodBankId: { type: mongoose.Schema.Types.ObjectId, ref: 'BloodBank', default: null },
  settingValue: { type: mongoose.Schema.Types.Mixed, required: true },
  dataType: { type: String, enum: ['STRING', 'NUMBER', 'BOOLEAN', 'JSON'], default: 'STRING' },
  description: { type: String }
}, { 
  timestamps: true,
  optimisticConcurrency: true
});

// A setting key must be unique per blood bank (or unique globally if bloodBankId is null)
systemSettingSchema.index({ settingKey: 1, bloodBankId: 1 }, { unique: true });

module.exports = mongoose.model('SystemSetting', systemSettingSchema);
