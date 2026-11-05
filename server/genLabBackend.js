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
  'validators/laboratory.validators.js': `
const { z } = require('zod');
const { BLOOD_GROUPS, LAB_OVERALL_RESULT, VERIFICATION_STATUS } = require('../constants');

exports.startTestingSchema = z.object({
  sampleCode: z.string().min(1, "Sample Code is required")
});

exports.recordResultsSchema = z.object({
  bloodGroupResult: z.enum(Object.values(BLOOD_GROUPS)).optional(),
  rhResult: z.enum(['POSITIVE', 'NEGATIVE']).optional(),
  screeningTests: z.array(z.object({
    testCode: z.string(),
    testName: z.string(),
    result: z.string(),
    resultValue: z.string().optional(),
    unit: z.string().optional()
  })).optional(),
  overallResult: z.enum(Object.values(LAB_OVERALL_RESULT)),
  remarks: z.string().optional()
});

exports.verifyResultSchema = z.object({
  verificationStatus: z.enum([VERIFICATION_STATUS.VERIFIED, VERIFICATION_STATUS.REJECTED]),
  remarks: z.string().optional()
});

exports.componentSeparationSchema = z.object({
  components: z.array(z.object({
    componentType: z.string(),
    volume: z.number().positive(),
    volumeUnit: z.string().default('ml'),
    storageTemperature: z.string().optional()
  })).min(1, "At least one component is required")
});
`,
  'services/laboratory.service.js': `
const mongoose = require('mongoose');
const { BloodUnit, LabResult, InventoryTransaction, BloodComponent, Donor } = require('../models');
const { BLOOD_UNIT_STATUS, LAB_OVERALL_RESULT, VERIFICATION_STATUS, TRANSACTION_TYPES } = require('../constants');
const auditService = require('./audit.service');

exports.getQueue = async (filters, page = 1, limit = 20) => {
  const skip = (page - 1) * limit;
  const query = { status: { $in: [BLOOD_UNIT_STATUS.QUARANTINED, BLOOD_UNIT_STATUS.TESTING] }, ...filters };
  
  const [items, total] = await Promise.all([
    BloodUnit.find(query).populate('donationId donorId').skip(skip).limit(limit).lean(),
    BloodUnit.countDocuments(query)
  ]);
  
  return { items, total, page, limit, totalPages: Math.ceil(total / limit) };
};

exports.startTesting = async (unitId, { sampleCode }, staffId) => {
  const session = await mongoose.startSession();
  session.startTransaction();
  try {
    const unit = await BloodUnit.findById(unitId).session(session);
    if (!unit) throw new Error('Blood Unit not found');
    if (unit.status !== BLOOD_UNIT_STATUS.QUARANTINED) throw new Error('Unit is not QUARANTINED');

    unit.status = BLOOD_UNIT_STATUS.TESTING;
    await unit.save({ session });

    const labResult = await LabResult.create([{
      bloodUnitId: unit._id,
      donationId: unit.donationId,
      sampleCode,
      sampleCollectedAt: new Date(),
      sampleReceivedAt: new Date()
    }], { session });

    await auditService.logEvent('LAB_UNIT_STARTED', staffId, { unitId }, 'Laboratory testing started', { session });

    await session.commitTransaction();
    return { unit, labResult: labResult[0] };
  } catch (error) {
    await session.abortTransaction();
    throw error;
  } finally {
    session.endSession();
  }
};

exports.recordResults = async (unitId, data, staffId) => {
  const labResult = await LabResult.findOne({ bloodUnitId: unitId });
  if (!labResult) throw new Error('Lab Result not found for this unit');
  if (labResult.verificationStatus !== VERIFICATION_STATUS.PENDING) throw new Error('Cannot edit verified results');

  Object.assign(labResult, {
    ...data,
    testedAt: new Date(),
    testedBy: staffId
  });

  if (data.screeningTests) {
    labResult.screeningTests.forEach(test => {
      test.testedAt = new Date();
      test.testedBy = staffId;
    });
  }

  await labResult.save();
  await auditService.logEvent('LAB_RESULT_UPDATED', staffId, { labResultId: labResult._id }, 'Lab results recorded');
  return labResult;
};

exports.verifyAndRelease = async (unitId, { verificationStatus, remarks }, staffId) => {
  const session = await mongoose.startSession();
  session.startTransaction();
  try {
    const unit = await BloodUnit.findById(unitId).session(session);
    if (!unit) throw new Error('Blood Unit not found');
    if (unit.status !== BLOOD_UNIT_STATUS.TESTING) throw new Error('Unit must be in TESTING status to be verified');

    const labResult = await LabResult.findOne({ bloodUnitId: unitId }).session(session);
    if (!labResult) throw new Error('Lab Result not found');
    if (labResult.verificationStatus !== VERIFICATION_STATUS.PENDING) throw new Error('Lab result is already processed');

    // Separation of Duties
    if (labResult.testedBy && labResult.testedBy.toString() === staffId.toString()) {
      throw new Error('Verifier must be different from the person who recorded the results');
    }

    labResult.verificationStatus = verificationStatus;
    labResult.verifiedBy = staffId;
    labResult.verifiedAt = new Date();
    labResult.remarks = remarks || labResult.remarks;

    const donor = await Donor.findById(unit.donorId).session(session);

    let newUnitStatus;
    let transactionType;

    if (verificationStatus === VERIFICATION_STATUS.VERIFIED && labResult.overallResult === LAB_OVERALL_RESULT.PASSED) {
      
      // Check Blood Group Discrepancy (if donor has historical group)
      if (donor && donor.bloodGroup && donor.bloodGroup !== labResult.bloodGroupResult) {
         throw new Error(\`Discrepancy detected: Donor history is \${donor.bloodGroup} but lab result is \${labResult.bloodGroupResult}\`);
      }

      newUnitStatus = BLOOD_UNIT_STATUS.AVAILABLE;
      transactionType = TRANSACTION_TYPES.RELEASED_FROM_QUARANTINE;
      
      // Update unit with confirmed blood group and Rh
      unit.bloodGroup = labResult.bloodGroupResult;
      unit.rhFactor = labResult.rhResult;

      // Update donor's blood group if it's their first time
      if (donor && !donor.bloodGroup) {
        donor.bloodGroup = labResult.bloodGroupResult;
        donor.rhFactor = labResult.rhResult;
        await donor.save({ session });
      }

    } else {
      newUnitStatus = BLOOD_UNIT_STATUS.REJECTED;
      transactionType = TRANSACTION_TYPES.REJECTED;
    }

    unit.status = newUnitStatus;
    await unit.save({ session });
    await labResult.save({ session });

    await InventoryTransaction.create([{
      unitId: unit._id,
      transactionType,
      performedBy: staffId,
      branchId: unit.branchId,
      referenceModel: 'LabResult',
      referenceId: labResult._id,
      notes: remarks || \`Unit \${newUnitStatus}\`
    }], { session });

    await auditService.logEvent(
      verificationStatus === VERIFICATION_STATUS.VERIFIED ? 'BLOOD_UNIT_RELEASED' : 'BLOOD_UNIT_REJECTED',
      staffId,
      { unitId, labResultId: labResult._id },
      \`Unit \${newUnitStatus} after verification\`,
      { session }
    );

    await session.commitTransaction();
    return { unit, labResult };
  } catch (error) {
    await session.abortTransaction();
    throw error;
  } finally {
    session.endSession();
  }
};

exports.separateComponents = async (unitId, { components }, staffId) => {
  const session = await mongoose.startSession();
  session.startTransaction();
  try {
    const parentUnit = await BloodUnit.findById(unitId).session(session);
    if (!parentUnit) throw new Error('Parent unit not found');
    if (parentUnit.status !== BLOOD_UNIT_STATUS.AVAILABLE) throw new Error('Only AVAILABLE units can be separated');

    // Mark parent as PROCESSED_INTO_COMPONENTS
    parentUnit.status = BLOOD_UNIT_STATUS.PROCESSED_INTO_COMPONENTS;
    await parentUnit.save({ session });

    const newComponents = [];
    let i = 1;

    for (const comp of components) {
      // Collision safe generator
      const componentCode = \`\${parentUnit.unitCode}-\${comp.componentType.substring(0,3)}-\${Date.now().toString().slice(-4)}-\${i++}\`;
      
      // Default Expiry logic: Normally from constants/organization settings. 
      // For Phase 6 Operational System, we will stub a default 35 days if not provided, 
      // avoiding strict medical rules as requested, allowing staff to configure.
      const expiry = new Date(parentUnit.collectionDate);
      expiry.setDate(expiry.getDate() + 35); 

      newComponents.push({
        componentCode,
        parentUnitId: parentUnit._id,
        donationId: parentUnit.donationId,
        donorId: parentUnit.donorId,
        bloodBankId: parentUnit.bloodBankId,
        branchId: parentUnit.branchId,
        componentType: comp.componentType,
        bloodGroup: parentUnit.bloodGroup,
        rhFactor: parentUnit.rhFactor,
        preparationDate: new Date(),
        expiryDate: expiry,
        volume: comp.volume,
        volumeUnit: comp.volumeUnit,
        storageTemperature: comp.storageTemperature,
        status: BLOOD_UNIT_STATUS.AVAILABLE
      });
    }

    const createdComponents = await BloodComponent.insertMany(newComponents, { session });

    const inventoryTx = createdComponents.map(c => ({
      componentId: c._id,
      transactionType: TRANSACTION_TYPES.COMPONENT_CREATED,
      performedBy: staffId,
      branchId: c.branchId,
      referenceModel: 'BloodUnit',
      referenceId: parentUnit._id,
      notes: \`Component separated from \${parentUnit.unitCode}\`
    }));

    await InventoryTransaction.insertMany(inventoryTx, { session });

    await auditService.logEvent('COMPONENT_SEPARATED', staffId, { parentUnitId: parentUnit._id }, \`Separated into \${createdComponents.length} components\`, { session });

    await session.commitTransaction();
    return createdComponents;
  } catch (error) {
    await session.abortTransaction();
    throw error;
  } finally {
    session.endSession();
  }
};
`,
  'controllers/laboratory.controller.js': `
const labService = require('../services/laboratory.service');
const { startTestingSchema, recordResultsSchema, verifyResultSchema, componentSeparationSchema } = require('../validators/laboratory.validators');
const { successResponse, errorResponse } = require('../utils/response');

exports.getQueue = async (req, res, next) => {
  try {
    const { page, limit, ...filters } = req.query;
    const result = await labService.getQueue(filters, Number(page) || 1, Number(limit) || 20);
    return successResponse(res, 200, 'Laboratory queue retrieved', result);
  } catch (error) {
    next(error);
  }
};

exports.startTesting = async (req, res, next) => {
  try {
    const validatedData = startTestingSchema.parse(req.body);
    const result = await labService.startTesting(req.params.id, validatedData, req.user.sub);
    return successResponse(res, 200, 'Testing started', result);
  } catch (error) {
    if (error.name === 'ZodError') return errorResponse(res, 422, 'Validation Error', error.errors);
    next(error);
  }
};

exports.recordResults = async (req, res, next) => {
  try {
    const validatedData = recordResultsSchema.parse(req.body);
    const labResult = await labService.recordResults(req.params.id, validatedData, req.user.sub);
    return successResponse(res, 200, 'Results recorded', { labResult });
  } catch (error) {
    if (error.name === 'ZodError') return errorResponse(res, 422, 'Validation Error', error.errors);
    next(error);
  }
};

exports.verifyAndRelease = async (req, res, next) => {
  try {
    const validatedData = verifyResultSchema.parse(req.body);
    const result = await labService.verifyAndRelease(req.params.id, validatedData, req.user.sub);
    return successResponse(res, 200, 'Verification completed', result);
  } catch (error) {
    if (error.name === 'ZodError') return errorResponse(res, 422, 'Validation Error', error.errors);
    next(error);
  }
};

exports.separateComponents = async (req, res, next) => {
  try {
    const validatedData = componentSeparationSchema.parse(req.body);
    const components = await labService.separateComponents(req.params.id, validatedData, req.user.sub);
    return successResponse(res, 201, 'Components separated successfully', { components });
  } catch (error) {
    if (error.name === 'ZodError') return errorResponse(res, 422, 'Validation Error', error.errors);
    next(error);
  }
};
`,
  'routes/laboratory.routes.js': `
const express = require('express');
const controller = require('../controllers/laboratory.controller');
const { protect } = require('../middleware/auth');
const { requireRole } = require('../middleware/authorize');
const { USER_ROLES } = require('../constants');

const router = express.Router();
router.use(protect);
router.use(requireRole(USER_ROLES.SUPER_ADMIN, USER_ROLES.BLOOD_BANK_ADMIN, USER_ROLES.STAFF));

router.get('/queue', controller.getQueue);
router.post('/units/:id/start', controller.startTesting);
router.patch('/units/:id/results', controller.recordResults);
router.post('/units/:id/verify', controller.verifyAndRelease);
router.post('/units/:id/separate-components', controller.separateComponents);

module.exports = router;
`
};

writeFiles(srcDir, files);
console.log('Backend Services for Laboratory generated.');
