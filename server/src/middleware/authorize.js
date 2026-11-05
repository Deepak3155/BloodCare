const { errorResponse } = require('../utils/response');

exports.requireRole = (...roles) => {
  return (req, res, next) => {
    if (!req.user || !roles.includes(req.user.role)) {
      return errorResponse(res, 403, 'You do not have permission to perform this action');
    }
    next();
  };
};

// Prepared for later granular permission checks
exports.requirePermission = (permission) => {
  return (req, res, next) => {
    // Basic fallback: mapping permissions to roles or checking db if complex
    // For now, if role is SUPER_ADMIN, allow everything.
    if (req.user && req.user.role === 'SUPER_ADMIN') {
      return next();
    }
    
    // Add real permission validation logic later
    return errorResponse(res, 403, 'Insufficient permissions');
  };
};
