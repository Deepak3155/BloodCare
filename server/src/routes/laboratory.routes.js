const express = require('express');
const controller = require('../controllers/laboratory.controller');
const { protect } = require('../middleware/auth');
const { requireRole } = require('../middleware/authorize');
const router = express.Router();

router.use(protect);
router.use(requireRole('STAFF', 'SUPER_ADMIN', 'BLOOD_BANK_ADMIN'));

router.get('/queue', controller.getQueue);
router.post('/units/:id/start', controller.startTesting);
router.patch('/units/:id/results', controller.recordResults);
router.post('/units/:id/verify', controller.verifyAndRelease);
router.post('/units/:id/separate-components', controller.separateComponents);

module.exports = router;