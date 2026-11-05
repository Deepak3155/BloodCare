const { Session, RefreshToken } = require('../models');

exports.createSession = async (userId, ip, userAgent) => {
  return Session.create({ userId, ip, userAgent });
};

exports.revokeSession = async (sessionId) => {
  await Session.findByIdAndUpdate(sessionId, { revokedAt: new Date() });
  await RefreshToken.updateMany({ sessionId }, { revokedAt: new Date() });
};

exports.revokeAllSessions = async (userId, excludeSessionId = null) => {
  const query = { userId };
  if (excludeSessionId) {
    query._id = { $ne: excludeSessionId };
  }
  await Session.updateMany(query, { revokedAt: new Date() });
  
  const tokenQuery = { userId };
  if (excludeSessionId) {
    tokenQuery.sessionId = { $ne: excludeSessionId };
  }
  await RefreshToken.updateMany(tokenQuery, { revokedAt: new Date() });
};