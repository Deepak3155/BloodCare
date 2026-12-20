const jwtUtils = require('../utils/jwt');
const { errorResponse } = require('../utils/response');
const { User, Hospital, Staff } = require('../models');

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

    if (currentUser.status === 'SUSPENDED' || currentUser.status === 'REJECTED' || currentUser.status === 'INACTIVE') {
      return errorResponse(res, 403, 'This account is inactive or suspended.');
    }

    if (currentUser.status === 'PENDING_VERIFICATION') {
      return errorResponse(res, 403, 'This account is pending verification.');
    }
    
    let hospitalId;
    if (currentUser.role === 'HOSPITAL') {
      const hospital = await Hospital.findOne({ userId: currentUser._id });
      if (hospital) hospitalId = hospital._id;
    }

    let permissions = currentUser.permissions || [];
    let clinicalAuthorization = Boolean(currentUser.clinicalAuthorization);

    if (currentUser.role === 'STAFF') {
      const staffDoc = await Staff.findOne({ userId: currentUser._id, employmentStatus: 'ACTIVE' });
      if (staffDoc && Array.isArray(staffDoc.permissions)) {
        permissions = Array.from(new Set([...permissions, ...staffDoc.permissions]));
        if (staffDoc.permissions.includes('CLINICAL_EXCEPTION_APPROVE') || staffDoc.permissions.includes('PLATELET_RHD_EXCEPTION_APPROVE')) {
          clinicalAuthorization = true;
        }
      }
    }
    
    req.user = {
      sub: currentUser._id,
      role: currentUser.role,
      status: currentUser.status,
      sessionId: decoded.sessionId,
      bloodBankId: currentUser.bloodBankId,
      branchId: currentUser.branchId,
      clinicalAuthorization,
      isOperationallyAuthorized: Boolean(currentUser.isOperationallyAuthorized),
      permissions,
      hospitalId
    };
    
    next();
  } catch (error) {
    next(error);
  }
};
