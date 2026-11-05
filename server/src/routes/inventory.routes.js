const express = require('express');
const controller = require('../controllers/inventory.controller');
const { protect } = require('../middleware/auth');
const { requireRole } = require('../middleware/authorize');
const router = express.Router();

const transferController = require('../controllers/transfer.controller');

router.use(protect);
router.get('/availability', requireRole('STAFF', 'SUPER_ADMIN', 'BLOOD_BANK_ADMIN', 'HOSPITAL'), controller.getAvailability);
router.get('/components', requireRole('STAFF', 'SUPER_ADMIN', 'BLOOD_BANK_ADMIN'), controller.getInventoryList);
router.post('/requests/:requestId/reserve', requireRole('STAFF', 'SUPER_ADMIN', 'BLOOD_BANK_ADMIN'), controller.reserveComponent);
router.post('/reservations/:reservationId/release', requireRole('STAFF', 'SUPER_ADMIN', 'BLOOD_BANK_ADMIN'), controller.releaseReservation);
router.post('/issues', requireRole('STAFF', 'SUPER_ADMIN', 'BLOOD_BANK_ADMIN'), controller.issueComponent);
router.post('/transfers', requireRole('STAFF', 'SUPER_ADMIN', 'BLOOD_BANK_ADMIN'), transferController.requestTransfer);
router.post('/transfers/:id/dispatch', requireRole('STAFF', 'SUPER_ADMIN', 'BLOOD_BANK_ADMIN'), transferController.dispatchTransfer);
router.post('/transfers/:id/receive', requireRole('STAFF', 'SUPER_ADMIN', 'BLOOD_BANK_ADMIN'), transferController.receiveTransfer);

module.exports = router;
