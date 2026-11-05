const express = require('express');
const controller = require('../controllers/appointment.controller');
const { protect } = require('../middleware/auth');
const { requireRole } = require('../middleware/authorize');
const { USER_ROLES } = require('../constants');

const router = express.Router();
router.use(protect);

// Donor routes
router.post('/', requireRole(USER_ROLES.DONOR), controller.createAppointment);
router.get('/me', requireRole(USER_ROLES.DONOR), controller.getMyAppointments);

// Staff routes
router.get('/', requireRole(USER_ROLES.SUPER_ADMIN, USER_ROLES.BLOOD_BANK_ADMIN, USER_ROLES.STAFF), controller.listAppointments);
router.patch('/:id/status', requireRole(USER_ROLES.SUPER_ADMIN, USER_ROLES.BLOOD_BANK_ADMIN, USER_ROLES.STAFF, USER_ROLES.DONOR), controller.updateStatus);

module.exports = router;