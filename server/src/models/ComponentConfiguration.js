const mongoose = require('mongoose');
const { COMPONENT_TYPES } = require('../constants');

const componentConfigurationSchema = new mongoose.Schema({
  componentType: { type: String, enum: Object.values(COMPONENT_TYPES), required: true, unique: true },
  shelfLifeDays: { type: Number, required: true }, // e.g. 35 or 42 for PRBC, 365 for Plasma
  storageTemperature: { type: String },
  active: { type: Boolean, default: true }
}, { timestamps: true });

module.exports = mongoose.model('ComponentConfiguration', componentConfigurationSchema);
