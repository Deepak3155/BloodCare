const { errorResponse } = require('../utils/response');

const errorHandler = (err, req, res, next) => {
  let statusCode = err.statusCode || 500;
  let message = err.message || 'Internal Server Error';
  let errors = err.errors || [];

  // Mongoose validation error
  if (err.name === 'ValidationError') {
    const message = Object.values(err.errors).map((val) => val.message);
    statusCode = 400;
    errors = message;
  }

  // Zod validation error
  if (err.name === 'ZodError') {
    message = 'Validation failed';
    statusCode = 400;
    errors = err.errors.map(e => ({ field: e.path.join('.'), message: e.message }));
  }

  // Mongoose duplicate key
  if (err.code === 11000) {
    message = 'Duplicate field value entered';
    statusCode = 400;
  }

  // JWT errors
  if (err.name === 'JsonWebTokenError') {
    message = 'Invalid token. Please log in again!';
    statusCode = 401;
  }

  if (err.name === 'TokenExpiredError') {
    message = 'Your token has expired! Please log in again.';
    statusCode = 401;
  }

  // Log error in development, or serious errors in production
  if (process.env.NODE_ENV === 'development') {
    console.error(`[Error]: ${err.stack}`);
  }

  // Do not expose stack trace or sensitive info in production
  if (process.env.NODE_ENV === 'production' && statusCode === 500) {
    message = 'Something went wrong';
  }

  return errorResponse(res, statusCode, message, errors);
};

module.exports = errorHandler;
