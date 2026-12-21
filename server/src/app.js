const express = require('express');
const cors = require('cors');
const helmet = require('helmet');
const morgan = require('morgan');
const cookieParser = require('cookie-parser');
const rateLimit = require('express-rate-limit');
const routes = require('./routes');
const mlRoutes = require('./routes/ml.routes');
const errorHandler = require('./middleware/errorHandler');

const app = express();

// Trust Proxy for production (Rate limiting & Secure Cookies behind load balancers)
if (process.env.NODE_ENV === 'production') {
  app.set('trust proxy', 1);
}

// Security Middlewares
app.use(helmet());
app.use(cors({
  origin: process.env.CLIENT_URL || 'http://localhost:5173',
  credentials: true
}));

// Rate limiting
const limiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 1000, // Increased to 1000 per 15 minutes to allow normal dashboard usage
  message: 'Too many requests from this IP, please try again later.'
});
if (process.env.NODE_ENV !== 'test') {
  app.use('/api', limiter);
}

// Basic Middlewares
app.use(express.json({ 
  limit: '10kb',
  verify: (req, res, buf) => {
    if (req.originalUrl.includes('/webhooks/razorpay')) {
      req.rawBody = buf.toString();
    }
  }
}));
app.use(express.urlencoded({ extended: true, limit: '10kb' }));
app.use(cookieParser());

if (process.env.NODE_ENV === 'development') {
  app.use(morgan('dev'));
}

// Routes
app.use('/api/v1', routes);
app.use('/api/v1/ml', mlRoutes);

// Handle undefined routes
app.use((req, res, next) => {
  const err = new Error(`Can't find ${req.originalUrl} on this server!`);
  err.statusCode = 404;
  next(err);
});

// Global Error Handler
app.use(errorHandler);
module.exports = app;