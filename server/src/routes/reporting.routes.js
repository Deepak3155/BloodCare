const express = require('express');
const controller = require('../controllers/reporting.controller');
const { protect } = require('../middleware/auth');
const { requireRole } = require('../middleware/authorize');
const { USER_ROLES } = require('../constants');

const router = express.Router();

router.use(protect);
// Reporting is strictly for admins and staff
router.use(requireRole(USER_ROLES.SUPER_ADMIN, USER_ROLES.BLOOD_BANK_ADMIN, USER_ROLES.STAFF));

router.get('/dashboard', controller.getDashboardSummary);
router.get('/inventory', controller.getInventoryReport);
router.get('/donations', controller.getDonationReport);
router.get('/blood-requests', controller.getBloodRequestReport);
router.get('/emergency-requests', controller.getEmergencyRequestReport);
router.get('/transfers', controller.getTransferReport);
router.get('/donors', controller.getDonorReport);
router.get('/donation-camps', controller.getCampReport);
router.get('/hospitals', controller.getHospitalReport);
router.get('/monetary-donations', controller.getMonetaryDonationReport);
router.get('/achievements', controller.getAchievementReport);

module.exports = router;
