const express = require('express');
const controller = require('../controllers/patient.controller');
const { protect } = require('../middleware/auth');
const { requireRole } = require('../middleware/authorize');
const router = express.Router();

router.use(protect);
router.use(requireRole('HOSPITAL'));
router.post('/', controller.createPatient);
router.get('/', controller.getPatients);
router.get('/:id', controller.getPatientById);
router.patch('/:id', controller.updatePatient);

module.exports = router;
