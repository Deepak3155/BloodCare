const express = require('express');
const controller = require('../controllers/donation.controller');
const { protect } = require('../middleware/auth');
const { requireRole } = require('../middleware/authorize');
const { USER_ROLES } = require('../constants');

const router = express.Router();
router.use(protect);
router.use(requireRole(USER_ROLES.SUPER_ADMIN, USER_ROLES.BLOOD_BANK_ADMIN, USER_ROLES.STAFF));

router.get('/', controller.getDonations);
router.patch('/:id/complete-collection', controller.completeCollection);

module.exports = router;
