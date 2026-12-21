const express = require('express');
const mlController = require('../controllers/ml.controller');

const router = express.Router();

router.get('/health', mlController.health);
router.get('/metrics', mlController.metrics);
router.post('/demand-forecast', mlController.demandForecast);
router.post('/donor-availability', mlController.donorAvailability);
router.post('/rank-donors', mlController.rankDonors);

module.exports = router;