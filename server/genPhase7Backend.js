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
  'validators/bloodRequest.validators.js': `
const { z } = require('zod');
const { BLOOD_GROUPS, COMPONENT_TYPES, URGENCY } = require('../constants');

exports.createRequestSchema = z.object({
  patientId: z.string().min(1),
  bloodGroup: z.enum(Object.values(BLOOD_GROUPS)),
  rhFactor: z.enum(['POSITIVE', 'NEGATIVE']),
  componentType: z.enum(Object.values(COMPONENT_TYPES)),
  unitsRequested: z.number().int().min(1),
  urgency: z.enum(Object.values(URGENCY)),
  requiredBy: z.string().datetime(),
  clinicalIndication: z.string().optional(),
  doctorName: z.string().optional(),
  requestNotes: z.string().optional()
});
`,
  'services/bloodRequest.service.js': `
const { BloodRequest, Hospital } = require('../models');
const { REQUEST_STATUS } = require('../constants');
const auditService = require('./audit.service');

exports.createRequest = async (hospitalId, staffId, data) => {
  const count = await BloodRequest.countDocuments();
  const requestCode = \`REQ-\${Date.now().toString().slice(-4)}-\${count + 1}\`;

  const request = await BloodRequest.create({
    ...data,
    requestCode,
    hospitalId,
    requestedBy: staffId,
    status: REQUEST_STATUS.SUBMITTED
  });

  await auditService.logEvent('HOSPITAL_REQUEST_SUBMITTED', staffId, { requestId: request._id, hospitalId });
  return request;
};

exports.getHospitalRequests = async (hospitalId, filters, page = 1, limit = 20) => {
  const skip = (page - 1) * limit;
  const query = { hospitalId, ...filters };
  
  const [items, total] = await Promise.all([
    BloodRequest.find(query).populate('patientId').sort({ createdAt: -1 }).skip(skip).limit(limit).lean(),
    BloodRequest.countDocuments(query)
  ]);
  return { items, total, page, limit, totalPages: Math.ceil(total / limit) };
};

exports.getRequestById = async (id, hospitalId) => {
  const req = await BloodRequest.findById(id).populate('patientId');
  if (!req) throw new Error('Request not found');
  // Enforce Hospital Scoping
  if (req.hospitalId.toString() !== hospitalId.toString()) throw new Error('Unauthorized');
  return req;
};

exports.cancelRequest = async (id, hospitalId, staffId) => {
  const req = await BloodRequest.findById(id);
  if (!req) throw new Error('Request not found');
  if (req.hospitalId.toString() !== hospitalId.toString()) throw new Error('Unauthorized');
  
  if (req.status === REQUEST_STATUS.FULFILLED || req.status === REQUEST_STATUS.CANCELLED) {
    throw new Error(\`Cannot cancel request in \${req.status} state\`);
  }
  
  req.status = REQUEST_STATUS.CANCELLED;
  await req.save();
  await auditService.logEvent('HOSPITAL_REQUEST_CANCELLED', staffId, { requestId: req._id, hospitalId });
  return req;
};
`,
  'services/inventory.service.js': `
const { BloodUnit, BloodComponent } = require('../models');
const { BLOOD_UNIT_STATUS } = require('../constants');

exports.getAvailability = async (filters) => {
  const match = { status: BLOOD_UNIT_STATUS.AVAILABLE, expiryDate: { $gt: new Date() } };
  if (filters.bloodGroup) match.bloodGroup = filters.bloodGroup;
  if (filters.branchId) match.branchId = filters.branchId;

  // Group by blood group and component type
  const [units, components] = await Promise.all([
    BloodUnit.aggregate([
      { $match: match },
      { $group: { _id: { bloodGroup: "$bloodGroup", rhFactor: "$rhFactor" }, count: { $sum: 1 } } }
    ]),
    BloodComponent.aggregate([
      { $match: match },
      { $group: { _id: { bloodGroup: "$bloodGroup", rhFactor: "$rhFactor", componentType: "$componentType" }, count: { $sum: 1 } } }
    ])
  ]);

  return { units, components };
};

exports.getInventoryList = async (filters, page = 1, limit = 50) => {
  const skip = (page - 1) * limit;
  const match = { ...filters };
  
  const [items, total] = await Promise.all([
    BloodComponent.find(match).populate('branchId').sort({ expiryDate: 1 }).skip(skip).limit(limit).lean(),
    BloodComponent.countDocuments(match)
  ]);
  
  return { items, total, page, limit, totalPages: Math.ceil(total / limit) };
};
`,
  'services/bloodReservation.service.js': `
const mongoose = require('mongoose');
const { BloodReservation, BloodUnit, BloodComponent, BloodRequest, InventoryTransaction } = require('../models');
const { RESERVATION_STATUS, BLOOD_UNIT_STATUS, TRANSACTION_TYPES, REQUEST_STATUS } = require('../constants');
const auditService = require('./audit.service');

exports.reserveInventory = async (requestId, { componentId }, staffId, hospitalId) => {
  const session = await mongoose.startSession();
  session.startTransaction();
  try {
    const request = await BloodRequest.findById(requestId).session(session);
    if (!request) throw new Error('Blood Request not found');
    
    // Only Staff can reserve for hospitals (or logic could allow self-serve if permitted)
    
    // Attempt Atomic Lock on the single Component 
    // Must be AVAILABLE and Not Expired
    const component = await BloodComponent.findOneAndUpdate(
      { _id: componentId, status: BLOOD_UNIT_STATUS.AVAILABLE, expiryDate: { $gt: new Date() } },
      { status: BLOOD_UNIT_STATUS.RESERVED },
      { new: true, session }
    );

    if (!component) {
      throw new Error('Component is no longer AVAILABLE, already RESERVED, or expired. Race condition averted.');
    }

    const resCount = await BloodReservation.countDocuments().session(session);
    
    const reservation = await BloodReservation.create([{
      reservationCode: \`RES-\${Date.now().toString().slice(-4)}-\${resCount + 1}\`,
      bloodRequestId: request._id,
      hospitalId: request.hospitalId,
      patientId: request.patientId,
      componentId: component._id,
      reservedBy: staffId,
      expiresAt: new Date(Date.now() + 24 * 60 * 60 * 1000), // 24 hours expiry default
      status: RESERVATION_STATUS.ACTIVE
    }], { session });

    await InventoryTransaction.create([{
      componentId: component._id,
      transactionType: TRANSACTION_TYPES.RESERVED,
      performedBy: staffId,
      branchId: component.branchId,
      referenceModel: 'BloodReservation',
      referenceId: reservation[0]._id,
      notes: \`Reserved for request \${request.requestCode}\`
    }], { session });

    // Update Request Status
    request.status = REQUEST_STATUS.PARTIALLY_RESERVED;
    await request.save({ session });

    await auditService.logEvent('INVENTORY_RESERVED', staffId, { componentId: component._id, reservationId: reservation[0]._id }, 'Component reserved successfully', { session });

    await session.commitTransaction();
    return reservation[0];
  } catch (error) {
    await session.abortTransaction();
    throw error;
  } finally {
    session.endSession();
  }
};
`,
  'controllers/bloodRequest.controller.js': `
const service = require('../services/bloodRequest.service');
const { createRequestSchema } = require('../validators/bloodRequest.validators');
const { successResponse, errorResponse } = require('../utils/response');

exports.createRequest = async (req, res, next) => {
  try {
    const validated = createRequestSchema.parse(req.body);
    const result = await service.createRequest(req.hospitalId, req.user.sub, validated); // req.hospitalId attached by middleware in a real app, assuming staff/hospital user
    return successResponse(res, 201, 'Request Created', result);
  } catch (error) {
    if (error.name === 'ZodError') return errorResponse(res, 422, 'Validation Error', error.errors);
    next(error);
  }
};
// Stubs for get, cancel etc...
exports.getHospitalRequests = async (req, res, next) => {
  try {
    const { page, limit, ...filters } = req.query;
    // Stub hospitalId for testing if staff, or use from req.user
    const hospitalId = req.user.hospitalId || filters.hospitalId; 
    const result = await service.getHospitalRequests(hospitalId, filters, page, limit);
    return successResponse(res, 200, 'Requests Retrieved', result);
  } catch (error) {
    next(error);
  }
};
`,
  'controllers/inventory.controller.js': `
const service = require('../services/inventory.service');
const reservationService = require('../services/bloodReservation.service');
const { successResponse, errorResponse } = require('../utils/response');

exports.getAvailability = async (req, res, next) => {
  try {
    const result = await service.getAvailability(req.query);
    return successResponse(res, 200, 'Inventory Availability', result);
  } catch (error) {
    next(error);
  }
};

exports.getInventoryList = async (req, res, next) => {
  try {
    const { page, limit, ...filters } = req.query;
    const result = await service.getInventoryList(filters, page, limit);
    return successResponse(res, 200, 'Inventory List', result);
  } catch (error) {
    next(error);
  }
};

exports.reserveComponent = async (req, res, next) => {
  try {
    // req.body = { componentId }
    const result = await reservationService.reserveInventory(req.params.requestId, req.body, req.user.sub, req.user.hospitalId);
    return successResponse(res, 201, 'Inventory Reserved', result);
  } catch (error) {
    next(error);
  }
};
`,
  'routes/inventory.routes.js': `
const express = require('express');
const controller = require('../controllers/inventory.controller');
const { protect } = require('../middleware/auth');
const router = express.Router();

router.use(protect);
router.get('/availability', controller.getAvailability);
router.get('/components', controller.getInventoryList);
router.post('/requests/:requestId/reserve', controller.reserveComponent);

module.exports = router;
`,
  'routes/bloodRequest.routes.js': `
const express = require('express');
const controller = require('../controllers/bloodRequest.controller');
const { protect } = require('../middleware/auth');
const router = express.Router();

router.use(protect);
// For simplicity in mocking during testing, assuming user profile has hospitalId
const mockHospitalMw = (req, res, next) => { req.hospitalId = req.body.hospitalId || '654321654321654321654321'; next(); };
router.post('/', mockHospitalMw, controller.createRequest);
router.get('/', controller.getHospitalRequests);

module.exports = router;
`
};

writeFiles(srcDir, files);
console.log('Backend Services for Phase 7 generated.');
