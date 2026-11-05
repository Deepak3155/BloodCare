const express = require('express');
const controller = require('../controllers/emergencyRequest.controller');
const { protect } = require('../middleware/auth');
const { requireRole } = require('../middleware/authorize');
const { USER_ROLES } = require('../constants');

const router = express.Router();

router.use(protect);
router.use(requireRole(USER_ROLES.HOSPITAL));

router.post('/', controller.createEmergencyRequest);
router.get('/', controller.getEmergencyRequests);
router.get('/:id', controller.getEmergencyRequestById);
router.post('/:id/escalate', controller.escalateEmergencyRequest);
router.patch('/:id/status', controller.updateEmergencyStatus);

module.exports = router;
