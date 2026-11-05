const settingsService = require('../services/settings.service');
const { updateSettingSchema } = require('../validators/settings.validators');
const { successResponse } = require('../utils/response');

exports.getAllSettings = async (req, res, next) => {
  try {
    const filters = req.query || {};
    const settings = await settingsService.getAllSettings(req.user, filters);
    return successResponse(res, 200, 'Settings retrieved successfully', settings);
  } catch (error) {
    if (error.message === 'Unauthorized') {
      res.status(403);
    }
    next(error);
  }
};

exports.updateSetting = async (req, res, next) => {
  try {
    const payload = updateSettingSchema.parse(req.body);
    
    // Convert undefined bloodBankId to null explicitly for schema alignment if SUPER_ADMIN intends global
    if (payload.bloodBankId === undefined) {
       payload.bloodBankId = req.user.role === 'SUPER_ADMIN' ? null : req.user.bloodBankId.toString();
    }

    const setting = await settingsService.updateSetting(req.user, payload);
    return successResponse(res, 200, 'Setting updated successfully', setting);
  } catch (error) {
    console.error('Settings error:', error);
    if (error.name === 'VersionError') {
      res.status(409);
      error.message = 'Concurrent modification detected. Please refresh and try again.';
    }
    if (error.message.includes('Unauthorized')) {
      return res.status(403).json({ success: false, error: error.message });
    }
    next(error);
  }
};
