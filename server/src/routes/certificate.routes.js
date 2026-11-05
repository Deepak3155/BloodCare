const express = require('express');
const controller = require('../controllers/certificate.controller');
const { protect } = require('../middleware/auth');

const router = express.Router();

// Public verification
router.get('/verify/:certificateCode', controller.verifyCertificate);

router.use(protect); // Donors/Staff must be authenticated

router.post('/donation/:donationId', controller.generateCertificate);
router.get('/', controller.getCertificates);
router.get('/:id', controller.getCertificateById);
router.patch('/:id/revoke', controller.revokeCertificate);

module.exports = router;
