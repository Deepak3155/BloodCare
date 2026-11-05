const jwtUtils = require('../utils/jwt');
const { errorResponse } = require('../utils/response');
const { User } = require('../models');

exports.protect = async (req, res, next) => {
  try {
    let token;

    if (req.headers.authorization && req.headers.authorization.startsWith('Bearer')) {
      token = req.headers.authorization.split(' ')[1];
    }

    if (!token) {
      return errorResponse(res, 401, 'You are not logged in! Please log in to get access.');
    }

    let decoded;
    try {
      decoded = jwtUtils.verifyAccessToken(token);
    } catch (e) {
      return errorResponse(res, 401, 'Invalid or expired token.');
    }
    
    const currentUser = await User.findById(decoded.sub);
    if (!currentUser) { 
      return errorResponse(res, 401, 'The user belonging to this token no longer exists.'); 
    }

    if (currentUser.deletedAt || currentUser.status === 'DELETED') {
      return errorResponse(res, 403, 'This account has been deleted.');
    }

    if (currentUser.status === 'SUSPENDED' || currentUser.status === 'REJECTED') {
      return errorResponse(res, 403, 'This account is suspended or rejected.');
    }
    
    let hospitalId;
    if (currentUser.role === 'HOSPITAL') {
      const { Hospital } = require('../models');
      const hospital = await Hospital.findOne({ userId: currentUser._id });
      if (hospital) hospitalId = hospital._id;
    }
    
    req.user = {
      sub: currentUser._id,
      role: currentUser.role,
      status: currentUser.status,
      sessionId: decoded.sessionId,
      bloodBankId: currentUser.bloodBankId,
      branchId: currentUser.branchId,
      hospitalId
    };
    
    next();
  } catch (error) {
    next(error);
  }
};
