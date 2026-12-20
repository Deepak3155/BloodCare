const { SystemSetting, AuditLog } = require('../models');

/**
 * Parses the raw database value based on dataType
 */
const parseValue = (value, dataType) => {
  if (value === null || value === undefined) return value;
  switch (dataType) {
    case 'NUMBER': return Number(value);
    case 'BOOLEAN': return value === 'true' || value === true;
    case 'JSON': return typeof value === 'string' ? JSON.parse(value) : value;
    default: return String(value);
  }
};

/**
 * Retrieves a single setting.
 * Checks for a bloodBank specific override first, then falls back to global (bloodBankId: null).
 * Returns the defaultValue if neither is found.
 */
exports.getSettingValue = async (settingKey, bloodBankId = null, defaultValue = null) => {
  const queries = [{ settingKey, bloodBankId: null }];
  if (bloodBankId) {
    queries.unshift({ settingKey, bloodBankId }); // check specific bank first
  }

  for (const query of queries) {
    const setting = await SystemSetting.findOne(query).lean();
    if (setting) {
      return parseValue(setting.settingValue, setting.dataType);
    }
  }
  return defaultValue;
};

/**
 * Get all settings, merging global defaults with blood bank specifics
 */
exports.getAllSettings = async (user, filters = {}) => {
  let targetBank = null;

  if (user.role === 'BLOOD_BANK_ADMIN') {
    targetBank = user.bloodBankId;
  } else if (user.role === 'SUPER_ADMIN') {
    targetBank = filters.bloodBankId || null;
  } else {
    throw new Error('Unauthorized');
  }

  // Get global settings
  const globals = await SystemSetting.find({ bloodBankId: null }).lean();
  const globalObj = globals.reduce((acc, s) => {
    acc[s.settingKey] = { ...s, isGlobal: true, settingValue: parseValue(s.settingValue, s.dataType) };
    return acc;
  }, {});

  // If scoping to a bank, merge overrides
  if (targetBank) {
    const overrides = await SystemSetting.find({ bloodBankId: targetBank }).lean();
    for (const o of overrides) {
      globalObj[o.settingKey] = { ...o, isGlobal: false, settingValue: parseValue(o.settingValue, o.dataType) };
    }
  }

  return Object.values(globalObj);
};

const PROTECTED_CLINICAL_SETTINGS = [
  'MIN_DONOR_WEIGHT',
  'MIN_HEMOGLOBIN',
  'MANDATORY_TTI_TESTING',
  'CLINICAL_PROTOCOL_VERSION',
  'BLOOD_COMPATIBILITY_MATRIX'
];

const FORBIDDEN_SETTINGS_KEYS = [
  'JWT_SECRET',
  'REFRESH_SECRET',
  'DB_PASSWORD',
  'SECRET_KEY',
  'API_KEY'
];

/**
 * Upsert a setting
 */
exports.updateSetting = async (user, payload) => {
  const normalizedKey = (payload.settingKey || '').toUpperCase().trim();

  // Reject modifications to protected clinical thresholds
  if (PROTECTED_CLINICAL_SETTINGS.includes(normalizedKey)) {
    const error = new Error(`Protected clinical threshold '${normalizedKey}' cannot be modified via administrative settings`);
    error.statusCode = 400;
    throw error;
  }

  // Reject sensitive credential or key storage
  if (FORBIDDEN_SETTINGS_KEYS.includes(normalizedKey)) {
    const error = new Error(`Sensitive configuration key '${normalizedKey}' is not permitted`);
    error.statusCode = 400;
    throw error;
  }

  let targetBank = null;

  if (user.role === 'BLOOD_BANK_ADMIN') {
    targetBank = user.bloodBankId;
    if (payload.bloodBankId !== undefined && payload.bloodBankId !== targetBank.toString()) {
      throw new Error('Unauthorized to modify global or cross-bank settings');
    }
  } else if (user.role === 'SUPER_ADMIN') {
    targetBank = payload.bloodBankId || null;
  } else {
    throw new Error('Unauthorized');
  }

  let setting = await SystemSetting.findOne({ settingKey: payload.settingKey, bloodBankId: targetBank });
  
  let oldValue = null;
  if (setting) {
    if (payload.version !== undefined && setting.__v !== undefined && setting.__v !== payload.version) {
      const conflictError = new Error('Concurrent modification detected. Please refresh and try again.');
      conflictError.name = 'VersionError';
      conflictError.statusCode = 409;
      throw conflictError;
    }

    oldValue = setting.settingValue;
    setting.settingValue = payload.settingValue;
    if (payload.dataType) setting.dataType = payload.dataType;
    if (payload.description !== undefined) setting.description = payload.description;
  } else {
    setting = new SystemSetting({
      settingKey: payload.settingKey,
      bloodBankId: targetBank,
      settingValue: payload.settingValue,
      dataType: payload.dataType || 'STRING',
      description: payload.description
    });
  }

  await setting.save();

  await AuditLog.create({
    action: oldValue ? 'SETTING_UPDATED' : 'SETTING_CREATED',
    actorUserId: user._id,
    actorRole: user.role,
    entityType: 'SystemSetting',
    entityId: setting._id,
    oldValues: oldValue ? { settingKey: payload.settingKey, settingValue: oldValue } : null,
    newValues: { settingKey: payload.settingKey, settingValue: payload.settingValue, dataType: setting.dataType }
  });

  return setting;
};
