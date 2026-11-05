const express = require('express');
const controller = require('../controllers/donationCamp.controller');
const { protect } = require('../middleware/auth');
const { requireRole } = require('../middleware/authorize');
const router = express.Router();

// Public routes
router.get('/public', controller.getPublicCamps);
router.get('/public/:id', controller.getPublicCampById);

// Protected branch routes
router.use(protect);
router.use(requireRole('STAFF', 'BLOOD_BANK_ADMIN', 'SUPER_ADMIN'));
router.post('/', controller.createCamp);
router.get('/', controller.getBranchCamps);
router.get('/:id', controller.getBranchCampById);
router.patch('/:id', controller.updateCamp);
router.patch('/:id/publish', controller.changeCampStatus);
router.post('/:id/cancel', controller.cancelCamp);
router.post('/:id/complete', controller.completeCamp);

module.exports = router;
