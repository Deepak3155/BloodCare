const express = require('express');
const router = express.Router();

const mongoose = require('mongoose');

router.get('/', (req, res) => {
  const isDbConnected = mongoose.connection.readyState === 1;
  
  if (!isDbConnected) {
    return res.status(503).json({
      success: false,
      message: 'Service Unavailable - Database connection lost',
      timestamp: new Date().toISOString()
    });
  }

  res.status(200).json({
    success: true,
    message: 'Blood Donation Management API is running',
    timestamp: new Date().toISOString()
  });
});

module.exports = router;
