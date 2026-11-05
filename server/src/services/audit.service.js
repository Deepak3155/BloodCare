const { AuditLog } = require('../models');

exports.createAuditLog = async (data, options = {}) => {
  try {
    await AuditLog.create(Array.isArray(data) ? data : [data], options);
  } catch (error) {
    console.error('AuditLog Error:', error.message);
  }
};