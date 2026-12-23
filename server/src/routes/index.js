const express = require('express');
const healthRoutes = require('./health');
const authRoutes = require('./auth.routes');
const donorRoutes = require('./donor.routes');
const appointmentRoutes = require('./appointment.routes');
const screeningRoutes = require('./screening.routes');
const donationRoutes = require('./donation.routes');
const laboratoryRoutes = require('./laboratory.routes');

const inventoryRoutes = require('./inventory.routes');
const bloodRequestRoutes = require('./bloodRequest.routes');
const patientRoutes = require('./patient.routes');

const hospitalRoutes = require('./hospital.routes');
const aiRoutes = require('./ai.routes');
const router = express.Router();

router.use('/health', healthRoutes);
router.use('/auth', authRoutes);
router.use('/donors', donorRoutes);
router.use('/appointments', appointmentRoutes);
router.use('/screenings', screeningRoutes);
router.use('/donations', donationRoutes);
router.use('/laboratory', laboratoryRoutes);
router.use('/inventory', inventoryRoutes);
router.use('/blood-requests', bloodRequestRoutes);
router.use('/patients', patientRoutes);
router.use('/hospitals', hospitalRoutes);
router.use('/ai', aiRoutes);
router.use('/donation-camps', require('./donationCamp.routes'));
router.use('/emergency-requests', require('./emergencyRequest.routes'));
router.use('/notifications', require('./notification.routes'));
router.use('/blood-banks', require('./bloodBank.routes'));
router.use('/branches', require('./branch.routes'));
router.use('/staff', require('./staff.routes'));
router.use('/certificates', require('./certificate.routes'));
router.use('/reports', require('./reporting.routes'));
router.use('/settings', require('./settings.routes'));
router.use('/geolocation', require('./geolocation.routes'));
router.use('/', require('./payment.routes'));
router.use('/', require('./achievement.routes'));

module.exports = router;