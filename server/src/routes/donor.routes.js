const express = require('express');
const donorController = require('../controllers/donor.controller');
const { protect } = require('../middleware/auth');
const { requireRole } = require('../middleware/authorize');
const { USER_ROLES } = require('../constants');

const router = express.Router();

// Publicly available donor search (No auth required, relies on strict PublicDTO)
router.get('/search', donorController.searchDonors);

router.use(protect);

// Donor authenticated routes
router.get('/me', requireRole(USER_ROLES.DONOR), donorController.getMyProfile);
router.patch('/me', requireRole(USER_ROLES.DONOR), donorController.updateMyProfile);
router.get('/me/stats', requireRole(USER_ROLES.DONOR), donorController.getMyStats);
router.get('/me/donations', requireRole(USER_ROLES.DONOR), donorController.getMyDonations);
router.get('/me/appointments', requireRole(USER_ROLES.DONOR), donorController.getMyAppointments);
const achievementController = require('../controllers/achievement.controller');
router.get('/me/achievements', requireRole(USER_ROLES.DONOR), achievementController.getDonorAchievements);
router.get('/me/recognition', requireRole(USER_ROLES.DONOR), achievementController.getDonorRecognitionSummary);
router.get('/me/certificates', requireRole(USER_ROLES.DONOR), donorController.getMyCertificates);
router.get('/me/requests', requireRole(USER_ROLES.DONOR), donorController.getMyRequests);
router.patch('/me/availability', requireRole(USER_ROLES.DONOR), donorController.updateAvailability);
router.patch('/me/emergency-availability', requireRole(USER_ROLES.DONOR), donorController.updateEmergencyAvailability);

// Admin/Staff routes
router.use(requireRole(USER_ROLES.SUPER_ADMIN, USER_ROLES.BLOOD_BANK_ADMIN, USER_ROLES.STAFF, USER_ROLES.HOSPITAL));

router.get('/', donorController.listDonors);
router.get('/:id', donorController.getDonor);
router.patch('/:id/verify', requireRole(USER_ROLES.SUPER_ADMIN, USER_ROLES.BLOOD_BANK_ADMIN, USER_ROLES.STAFF), donorController.verifyDonor);
router.patch('/:id/status', requireRole(USER_ROLES.SUPER_ADMIN, USER_ROLES.BLOOD_BANK_ADMIN, USER_ROLES.STAFF), donorController.updateDonorStatus);
router.post('/:id/deferrals', requireRole(USER_ROLES.SUPER_ADMIN, USER_ROLES.BLOOD_BANK_ADMIN, USER_ROLES.STAFF), donorController.createDeferral);
router.get('/:id/history', requireRole(USER_ROLES.SUPER_ADMIN, USER_ROLES.BLOOD_BANK_ADMIN, USER_ROLES.STAFF), donorController.getDonorHistory);

module.exports = router;