const express = require('express');
const controller = require('../controllers/screening.controller');
const { protect } = require('../middleware/auth');
const { requireRole } = require('../middleware/authorize');
const { USER_ROLES } = require('../constants');

const router = express.Router();
router.use(protect);
router.use(requireRole(USER_ROLES.SUPER_ADMIN, USER_ROLES.BLOOD_BANK_ADMIN, USER_ROLES.STAFF));

router.post('/', controller.createScreening);
router.patch('/:id/decision', controller.recordDecision);

module.exports = router;