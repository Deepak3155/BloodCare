const express = require('express');
const hospitalController = require('../controllers/hospital.controller');
const { protect } = require('../middleware/auth');
const { requireRole } = require('../middleware/authorize');

const router = express.Router();

router.use(protect);

router.get('/me', requireRole('HOSPITAL'), hospitalController.getMe);
router.patch('/me', requireRole('HOSPITAL'), hospitalController.updateMe);

router.post('/', requireRole('SUPER_ADMIN', 'BLOOD_BANK_ADMIN'), hospitalController.createHospital);
router.patch('/:id/verify', requireRole('SUPER_ADMIN', 'BLOOD_BANK_ADMIN'), hospitalController.verifyHospital);
router.get('/', requireRole('SUPER_ADMIN', 'BLOOD_BANK_ADMIN', 'STAFF'), hospitalController.listHospitals);
router.get('/:id', requireRole('SUPER_ADMIN', 'BLOOD_BANK_ADMIN', 'STAFF'), hospitalController.getHospital);

module.exports = router;
