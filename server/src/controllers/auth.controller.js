const authService = require('../services/auth.service');
const sessionService = require('../services/session.service');
const tokenService = require('../services/token.service');
const auditService = require('../services/audit.service');
const jwtUtils = require('../utils/jwt');
const { registerSchema, loginSchema, changePasswordSchema, forgotPasswordSchema, resetPasswordSchema } = require('../validators/auth.validators');
const { successResponse, errorResponse } = require('../utils/response');
const { RefreshToken, Token, User } = require('../models');
const { hashPassword } = require('../utils/password');

const setRefreshCookie = (res, token) => {
  res.cookie('jwt', token, {
    httpOnly: true,
    secure: process.env.NODE_ENV === 'production',
    sameSite: 'strict',
    path: '/api/v1/auth',
    maxAge: 7 * 24 * 60 * 60 * 1000 // 7 days
  });
};

exports.register = async (req, res, next) => {
  try {
    const validatedData = registerSchema.parse(req.body);
    const user = await authService.registerUser(validatedData);
    
    await auditService.createAuditLog({
      actorUserId: user._id,
      action: 'USER_REGISTERED',
      entityType: 'User',
      entityId: user._id
    });

    return successResponse(res, 201, 'Registration successful', { user });
  } catch (error) {
    if (error.name === 'ZodError') {
      return errorResponse(res, 422, 'Validation Error', error.errors);
    }
    next(error);
  }
};

exports.login = async (req, res, next) => {
  try {
    const { email, password } = loginSchema.parse(req.body);
    
    const user = await authService.validateUserForLogin(email, password);
    if (!user) {
      return errorResponse(res, 401, 'Invalid email or password.');
    }

    if (user.deletedAt || user.status === 'DELETED') {
      return errorResponse(res, 403, 'This account has been deleted.');
    }

    if (user.status === 'SUSPENDED' || user.status === 'INACTIVE' || user.status === 'REJECTED') {
      return errorResponse(res, 403, 'This account is inactive or suspended.');
    }

    if (user.status === 'PENDING_VERIFICATION') {
      return errorResponse(res, 403, 'This account is pending verification.');
    }

    const session = await sessionService.createSession(user._id, req.ip, req.headers['user-agent']);
    
    const accessToken = jwtUtils.generateAccessToken(user, session._id);
    const refreshTokenStr = jwtUtils.generateRefreshToken(user, session._id);
    
    // Save refresh token hash
    const expiresAt = new Date(Date.now() + 7 * 24 * 60 * 60 * 1000);
    await tokenService.createRefreshToken(user._id, session._id, refreshTokenStr, expiresAt, req.ip, req.headers['user-agent']);

    setRefreshCookie(res, refreshTokenStr);

    await auditService.createAuditLog({
      actorUserId: user._id,
      action: 'USER_LOGIN',
      entityType: 'User',
      entityId: user._id,
      ipAddress: req.ip
    });

    user.passwordHash = undefined;
    return successResponse(res, 200, 'Login successful', { accessToken, user });
  } catch (error) {
    if (error.name === 'ZodError') {
      return errorResponse(res, 422, 'Validation Error', error.errors);
    }
    next(error);
  }
};

exports.logout = async (req, res, next) => {
  try {
    let token = req.cookies.jwt;
    if (token) {
      try {
        const decoded = jwtUtils.verifyRefreshToken(token);
        if (decoded.sessionId) {
          await sessionService.revokeSession(decoded.sessionId);
        }
      } catch (e) {
        // Ignore token verification errors on logout
      }
    }
    
    res.clearCookie('jwt', { path: '/api/v1/auth' });
    
    if (req.user) {
      await auditService.createAuditLog({
        actorUserId: req.user.sub,
        action: 'USER_LOGOUT',
        entityType: 'User',
        entityId: req.user.sub
      });
    }

    return successResponse(res, 200, 'Logout successful');
  } catch (error) {
    next(error);
  }
};

exports.refresh = async (req, res, next) => {
  try {
    const token = req.cookies.jwt;
    if (!token) return errorResponse(res, 401, 'Refresh token missing');

    let decoded;
    try {
      decoded = jwtUtils.verifyRefreshToken(token);
    } catch (e) {
      res.clearCookie('jwt', { path: '/api/v1/auth' });
      return errorResponse(res, 401, 'Invalid or expired refresh token');
    }

    const tokenHash = tokenService.hashToken(token);
    const rToken = await RefreshToken.findOne({ tokenHash });
    
    if (!rToken || rToken.revokedAt) {
      // Possible token reuse detected
      if (decoded.sessionId) {
        await sessionService.revokeSession(decoded.sessionId);
      }
      res.clearCookie('jwt', { path: '/api/v1/auth' });
      return errorResponse(res, 401, 'Session revoked');
    }

    const user = await User.findById(decoded.sub);
    if (!user || user.deletedAt || user.status === 'DELETED') {
      res.clearCookie('jwt', { path: '/api/v1/auth' });
      return errorResponse(res, 403, 'Account inactive or suspended');
    }

    if (user.status === 'SUSPENDED' || user.status === 'INACTIVE' || user.status === 'REJECTED') {
      res.clearCookie('jwt', { path: '/api/v1/auth' });
      return errorResponse(res, 403, 'Account inactive or suspended');
    }

    if (user.status === 'PENDING_VERIFICATION') {
      res.clearCookie('jwt', { path: '/api/v1/auth' });
      return errorResponse(res, 403, 'This account is pending verification.');
    }

    // Rotate token
    rToken.revokedAt = new Date();
    await rToken.save();

    const newAccessToken = jwtUtils.generateAccessToken(user, rToken.sessionId);
    const newRefreshTokenStr = jwtUtils.generateRefreshToken(user, rToken.sessionId);
    
    const expiresAt = new Date(Date.now() + 7 * 24 * 60 * 60 * 1000);
    const newRToken = await tokenService.createRefreshToken(user._id, rToken.sessionId, newRefreshTokenStr, expiresAt, req.ip, req.headers['user-agent']);
    
    rToken.replacedByTokenId = newRToken._id;
    await rToken.save();

    setRefreshCookie(res, newRefreshTokenStr);

    return successResponse(res, 200, 'Token refreshed', { accessToken: newAccessToken });
  } catch (error) {
    next(error);
  }
};

exports.getMe = async (req, res, next) => {
  try {
    const user = await User.findById(req.user.sub);
    if (!user) return errorResponse(res, 404, 'User not found');
    return successResponse(res, 200, 'Current user', { user });
  } catch (error) {
    next(error);
  }
};

exports.changePassword = async (req, res, next) => {
  try {
    const { currentPassword, newPassword } = changePasswordSchema.parse(req.body);
    
    const user = await User.findById(req.user.sub).select('+passwordHash');
    if (!user) return errorResponse(res, 404, 'User not found');

    const isMatch = await require('../utils/password').comparePassword(currentPassword, user.passwordHash);
    if (!isMatch) return errorResponse(res, 400, 'Incorrect current password');

    user.passwordHash = await hashPassword(newPassword);
    await user.save();

    await sessionService.revokeAllSessions(user._id, req.user.sessionId);

    await auditService.createAuditLog({
      actorUserId: user._id,
      action: 'PASSWORD_CHANGED',
      entityType: 'User',
      entityId: user._id
    });

    return successResponse(res, 200, 'Password changed successfully');
  } catch (error) {
    if (error.name === 'ZodError') return errorResponse(res, 422, 'Validation Error', error.errors);
    next(error);
  }
};

exports.forgotPassword = async (req, res, next) => {
  try {
    const { email } = forgotPasswordSchema.parse(req.body);
    const user = await User.findOne({ email });
    
    if (user) {
      const resetTokenStr = tokenService.generateRandomToken();
      const tokenHash = tokenService.hashToken(resetTokenStr);
      const expiresAt = new Date(Date.now() + 10 * 60 * 1000); // 10 mins

      await Token.create({
        userId: user._id,
        tokenHash,
        type: 'PASSWORD_RESET',
        expiresAt
      });
      
      // TODO: Send email
      await auditService.createAuditLog({
        actorUserId: user._id,
        action: 'PASSWORD_RESET_REQUESTED',
        entityType: 'User',
        entityId: user._id
      });
    }

    return successResponse(res, 200, 'If the account exists, password reset instructions have been sent.');
  } catch (error) {
    if (error.name === 'ZodError') return errorResponse(res, 422, 'Validation Error', error.errors);
    next(error);
  }
};

exports.resetPassword = async (req, res, next) => {
  try {
    const { token, newPassword } = resetPasswordSchema.parse(req.body);
    const tokenHash = tokenService.hashToken(token);
    
    const resetToken = await Token.findOne({
      tokenHash,
      type: 'PASSWORD_RESET',
      expiresAt: { $gt: Date.now() },
      usedAt: null
    });

    if (!resetToken) return errorResponse(res, 400, 'Invalid or expired token');

    const user = await User.findById(resetToken.userId);
    if (!user || user.deletedAt) return errorResponse(res, 400, 'User not found');

    user.passwordHash = await hashPassword(newPassword);
    await user.save();

    resetToken.usedAt = new Date();
    await resetToken.save();

    await sessionService.revokeAllSessions(user._id);

    await auditService.createAuditLog({
      actorUserId: user._id,
      action: 'PASSWORD_RESET',
      entityType: 'User',
      entityId: user._id
    });

    return successResponse(res, 200, 'Password reset successful');
  } catch (error) {
    if (error.name === 'ZodError') return errorResponse(res, 422, 'Validation Error', error.errors);
    next(error);
  }
};
