const express = require('express');
const controller = require('../controllers/achievement.controller');
const { protect } = require('../middleware/auth');
const { requireRole } = require('../middleware/authorize');
const { USER_ROLES } = require('../constants');

const router = express.Router();

router.use(protect);

// Admin / Staff routes
router.post('/achievements', requireRole(USER_ROLES.SUPER_ADMIN, USER_ROLES.BLOOD_BANK_ADMIN, USER_ROLES.STAFF), controller.createAchievement);
router.patch('/achievements/:id', requireRole(USER_ROLES.SUPER_ADMIN, USER_ROLES.BLOOD_BANK_ADMIN, USER_ROLES.STAFF), controller.updateAchievement);
router.get('/achievements', requireRole(USER_ROLES.SUPER_ADMIN, USER_ROLES.BLOOD_BANK_ADMIN, USER_ROLES.STAFF), controller.getAchievements);
router.get('/achievements/:id', requireRole(USER_ROLES.SUPER_ADMIN, USER_ROLES.BLOOD_BANK_ADMIN, USER_ROLES.STAFF), controller.getAchievementById);

// Donor routes
router.get('/donors/me/achievements', requireRole(USER_ROLES.DONOR), controller.getDonorAchievements);
router.get('/donors/me/recognition', requireRole(USER_ROLES.DONOR), controller.getDonorRecognitionSummary);

module.exports = router;
