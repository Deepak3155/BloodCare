const fs = require('fs');
const path = require('path');

const writeFiles = (baseDir, files) => {
  for (const [filename, content] of Object.entries(files)) {
    const fullPath = path.join(baseDir, filename);
    const dir = path.dirname(fullPath);
    if (!fs.existsSync(dir)) fs.mkdirSync(dir, { recursive: true });
    fs.writeFileSync(fullPath, content.trim());
  }
};

const srcDir = path.join(__dirname, 'src');

const files = {
  'controllers/appointment.controller.js': `
const appointmentService = require('../services/appointment.service');
const { createAppointmentSchema } = require('../validators/appointment.validators');
const { successResponse, errorResponse } = require('../utils/response');

exports.createAppointment = async (req, res, next) => {
  try {
    const validatedData = createAppointmentSchema.parse(req.body);
    const appointment = await appointmentService.createAppointment(req.user.sub, validatedData);
    return successResponse(res, 201, 'Appointment booked', { appointment });
  } catch (error) {
    if (error.name === 'ZodError') return errorResponse(res, 422, 'Validation Error', error.errors);
    next(error);
  }
};

exports.getMyAppointments = async (req, res, next) => {
  try {
    const appointments = await appointmentService.getMyAppointments(req.user.sub);
    return successResponse(res, 200, 'Appointments retrieved', { appointments });
  } catch (error) {
    next(error);
  }
};

exports.updateStatus = async (req, res, next) => {
  try {
    const appointment = await appointmentService.updateStatus(req.params.id, req.body.status, req.user.sub, req.body.reason);
    return successResponse(res, 200, 'Appointment status updated', { appointment });
  } catch (error) {
    next(error);
  }
};

exports.listAppointments = async (req, res, next) => {
  try {
    const { page, limit, ...filters } = req.query;
    const result = await appointmentService.listAppointments(filters, Number(page) || 1, Number(limit) || 20);
    return successResponse(res, 200, 'Appointments retrieved', result);
  } catch (error) {
    next(error);
  }
};
`,
  'controllers/screening.controller.js': `
const screeningService = require('../services/screening.service');
const { createScreeningSchema, screeningDecisionSchema } = require('../validators/screening.validators');
const { successResponse, errorResponse } = require('../utils/response');

exports.createScreening = async (req, res, next) => {
  try {
    const validatedData = createScreeningSchema.parse(req.body);
    const screening = await screeningService.createScreening(validatedData, req.user.sub);
    return successResponse(res, 201, 'Screening created', { screening });
  } catch (error) {
    if (error.name === 'ZodError') return errorResponse(res, 422, 'Validation Error', error.errors);
    next(error);
  }
};

exports.recordDecision = async (req, res, next) => {
  try {
    const validatedData = screeningDecisionSchema.parse(req.body);
    const screening = await screeningService.recordDecision(req.params.id, validatedData, req.user.sub);
    return successResponse(res, 200, 'Screening decision recorded', { screening });
  } catch (error) {
    if (error.name === 'ZodError') return errorResponse(res, 422, 'Validation Error', error.errors);
    next(error);
  }
};
`,
  'controllers/donation.controller.js': `
const donationService = require('../services/donation.service');
const { completeCollectionSchema } = require('../validators/donation.validators');
const { successResponse, errorResponse } = require('../utils/response');

exports.completeCollection = async (req, res, next) => {
  try {
    const validatedData = completeCollectionSchema.parse(req.body);
    const result = await donationService.completeCollection(req.params.id, validatedData, req.user.sub);
    return successResponse(res, 200, 'Collection completed and Blood Unit created', result);
  } catch (error) {
    if (error.name === 'ZodError') return errorResponse(res, 422, 'Validation Error', error.errors);
    next(error);
  }
};
`,
  'routes/appointment.routes.js': `
const express = require('express');
const controller = require('../controllers/appointment.controller');
const { protect } = require('../middleware/auth');
const { requireRole } = require('../middleware/authorize');
const { USER_ROLES } = require('../constants');

const router = express.Router();
router.use(protect);

// Donor routes
router.post('/', requireRole(USER_ROLES.DONOR), controller.createAppointment);
router.get('/me', requireRole(USER_ROLES.DONOR), controller.getMyAppointments);

// Staff routes
router.get('/', requireRole(USER_ROLES.SUPER_ADMIN, USER_ROLES.BLOOD_BANK_ADMIN, USER_ROLES.STAFF), controller.listAppointments);
router.patch('/:id/status', requireRole(USER_ROLES.SUPER_ADMIN, USER_ROLES.BLOOD_BANK_ADMIN, USER_ROLES.STAFF, USER_ROLES.DONOR), controller.updateStatus);

module.exports = router;
`,
  'routes/screening.routes.js': `
const express = require('express');
const controller = require('../controllers/screening.controller');
const { protect } = require('../middleware/auth');
const { requireRole } = require('../middleware/authorize');
const { USER_ROLES } = require('../constants');

const router = express.Router();
router.use(protect);
router.use(requireRole(USER_ROLES.SUPER_ADMIN, USER_ROLES.BLOOD_BANK_ADMIN, USER_ROLES.STAFF));

router.post('/', controller.createScreening);
router.patch('/:id/decision', controller.recordDecision);

module.exports = router;
`,
  'routes/donation.routes.js': `
const express = require('express');
const controller = require('../controllers/donation.controller');
const { protect } = require('../middleware/auth');
const { requireRole } = require('../middleware/authorize');
const { USER_ROLES } = require('../constants');

const router = express.Router();
router.use(protect);
router.use(requireRole(USER_ROLES.SUPER_ADMIN, USER_ROLES.BLOOD_BANK_ADMIN, USER_ROLES.STAFF));

router.patch('/:id/complete-collection', controller.completeCollection);

module.exports = router;
`
};

writeFiles(srcDir, files);
console.log('Backend Controllers and Routes generated.');
