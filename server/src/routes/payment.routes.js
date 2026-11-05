const express = require('express');
const controller = require('../controllers/payment.controller');
const { protect } = require('../middleware/auth');

const router = express.Router();

const webhookController = require('../controllers/paymentWebhook.controller');
router.post('/payments/webhooks/razorpay', webhookController.razorpayWebhook);

router.use(protect); // Donors/users must be authenticated

// Donations
router.post('/monetary-donations', controller.createDonation);
router.get('/monetary-donations', controller.getDonations);
router.get('/monetary-donations/:id', controller.getDonationById);

// Payments / verification
router.post('/monetary-donations/:id/pay', controller.initiatePayment);
router.post('/payments/:transactionId/verify', controller.verifyPayment);
router.get('/payments/:id', controller.getTransactionById);

module.exports = router;
