const jwt = require('jsonwebtoken');

exports.generateAccessToken = (user, sessionId) => {
  return jwt.sign(
    { sub: user._id, role: user.role, sessionId },
    process.env.JWT_ACCESS_SECRET,
    { algorithm: 'HS256', expiresIn: process.env.JWT_ACCESS_EXPIRES_IN || '15m' }
  );
};

exports.generateRefreshToken = (user, sessionId) => {
  return jwt.sign(
    { sub: user._id, sessionId },
    process.env.JWT_REFRESH_SECRET,
    { algorithm: 'HS256', expiresIn: process.env.JWT_REFRESH_EXPIRES_IN || '7d' }
  );
};

exports.verifyAccessToken = (token) => {
  return jwt.verify(token, process.env.JWT_ACCESS_SECRET, { algorithms: ['HS256'] });
};

exports.verifyRefreshToken = (token) => {
  return jwt.verify(token, process.env.JWT_REFRESH_SECRET, { algorithms: ['HS256'] });
};