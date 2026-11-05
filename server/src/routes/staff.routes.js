const express = require('express');
const controller = require('../controllers/staff.controller');
const { protect } = require('../middleware/auth');
const { requireRole } = require('../middleware/authorize');
const { USER_ROLES } = require('../constants');

const router = express.Router();

router.use(protect);

// My profile
router.get('/me', requireRole(USER_ROLES.SUPER_ADMIN, USER_ROLES.BLOOD_BANK_ADMIN, USER_ROLES.STAFF), controller.getStaffProfile);
router.patch('/me', requireRole(USER_ROLES.SUPER_ADMIN, USER_ROLES.BLOOD_BANK_ADMIN, USER_ROLES.STAFF), controller.updateStaffProfile);

// Admin staff management
router.post('/', requireRole(USER_ROLES.SUPER_ADMIN, USER_ROLES.BLOOD_BANK_ADMIN), controller.createStaff);
router.get('/', requireRole(USER_ROLES.SUPER_ADMIN, USER_ROLES.BLOOD_BANK_ADMIN), controller.getStaffList);
router.get('/:id', requireRole(USER_ROLES.SUPER_ADMIN, USER_ROLES.BLOOD_BANK_ADMIN), controller.getStaffById);
router.patch('/:id/status', requireRole(USER_ROLES.SUPER_ADMIN, USER_ROLES.BLOOD_BANK_ADMIN), controller.updateStaffStatus);

module.exports = router;
