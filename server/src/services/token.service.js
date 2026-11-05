const crypto = require('crypto');
const { RefreshToken, Token } = require('../models');

exports.hashToken = (token) => {
  return crypto.createHash('sha256').update(token).digest('hex');
};

exports.createRefreshToken = async (userId, sessionId, tokenStr, expiresIn, ip, userAgent) => {
  const tokenHash = this.hashToken(tokenStr);
  const expiresAt = new Date(Date.now() + expiresIn * 1000); // expiresIn is expected in seconds if converted, but let's assume it's calculated before.
  // Actually, we pass expiresAt directly
  return RefreshToken.create({
    userId,
    tokenHash,
    sessionId,
    expiresAt,
    createdByIp: ip,
    userAgent
  });
};

exports.generateRandomToken = () => {
  return crypto.randomBytes(32).toString('hex');
};