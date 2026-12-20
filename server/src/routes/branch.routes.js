const express = require('express');
const controller = require('../controllers/bloodBank.controller');
const { protect } = require('../middleware/auth');
const { requireRole } = require('../middleware/authorize');
const { USER_ROLES } = require('../constants');

const router = express.Router();

router.use(protect);
router.get('/', controller.getAllBranches);
router.post('/', requireRole(USER_ROLES.SUPER_ADMIN, USER_ROLES.BLOOD_BANK_ADMIN), (req, res, next) => {
  req.params.bloodBankId = req.body.bloodBankId;
  return controller.createBranch(req, res, next);
});

router.get('/:id', requireRole(USER_ROLES.SUPER_ADMIN, USER_ROLES.BLOOD_BANK_ADMIN, USER_ROLES.STAFF), controller.getBranchById);
router.patch('/:id', requireRole(USER_ROLES.SUPER_ADMIN, USER_ROLES.BLOOD_BANK_ADMIN), controller.updateBranch);

module.exports = router;
