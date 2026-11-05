const express = require('express');
const controller = require('../controllers/bloodBank.controller');
const { protect } = require('../middleware/auth');
const { requireRole } = require('../middleware/authorize');
const { USER_ROLES } = require('../constants');

const router = express.Router();

router.use(protect);

router.post('/', requireRole(USER_ROLES.SUPER_ADMIN), controller.createBloodBank);
router.get('/', requireRole(USER_ROLES.SUPER_ADMIN, USER_ROLES.BLOOD_BANK_ADMIN), controller.getBloodBanks);
router.get('/:id', requireRole(USER_ROLES.SUPER_ADMIN, USER_ROLES.BLOOD_BANK_ADMIN), controller.getBloodBankById);
router.patch('/:id', requireRole(USER_ROLES.SUPER_ADMIN), controller.updateBloodBank);

router.post('/:bloodBankId/branches', requireRole(USER_ROLES.SUPER_ADMIN, USER_ROLES.BLOOD_BANK_ADMIN), controller.createBranch);
router.get('/:bloodBankId/branches', requireRole(USER_ROLES.SUPER_ADMIN, USER_ROLES.BLOOD_BANK_ADMIN), controller.getBranches);

module.exports = router;
