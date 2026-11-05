const express = require('express');
const controller = require('../controllers/bloodRequest.controller');
const { protect } = require('../middleware/auth');
const { requireRole } = require('../middleware/authorize');
const router = express.Router();

router.use(protect);
router.post('/', requireRole('HOSPITAL'), controller.createRequest);
router.get('/', requireRole('HOSPITAL', 'STAFF', 'SUPER_ADMIN', 'BLOOD_BANK_ADMIN'), controller.getHospitalRequests);
router.get('/:id', requireRole('HOSPITAL', 'STAFF', 'SUPER_ADMIN', 'BLOOD_BANK_ADMIN'), controller.getRequestById);
router.post('/:id/cancel', requireRole('HOSPITAL', 'STAFF', 'SUPER_ADMIN', 'BLOOD_BANK_ADMIN'), controller.cancelRequest);

module.exports = router;
