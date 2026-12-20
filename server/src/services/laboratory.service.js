const mongoose = require('mongoose');
const { BloodUnit, LabResult, InventoryTransaction, BloodComponent, Donor, ComponentConfiguration } = require('../models');
const { BLOOD_UNIT_STATUS, LAB_OVERALL_RESULT, VERIFICATION_STATUS, TRANSACTION_TYPES, QUALITY_STATUS } = require('../constants');
const auditService = require('./audit.service');
const { getComponentStorageAndShelfLife } = require('../utils/clinicalCompatibility');

const generateTxCode = async (session) => {
  const count = await InventoryTransaction.countDocuments({}, { session });
  return `TX-${new Date().getFullYear()}-${(count + 1).toString().padStart(8, '0')}`;
};
exports.getQueue = async (filters, page = 1, limit = 20, user = null) => {
  const skip = (page - 1) * limit;
  const query = { status: { $in: [BLOOD_UNIT_STATUS.QUARANTINED, BLOOD_UNIT_STATUS.TESTING] } };
  if (filters.bloodGroup) query.bloodGroup = filters.bloodGroup;
  if (filters.rhFactor) query.rhFactor = filters.rhFactor;
  if (filters.branchId) query.branchId = filters.branchId;

  if (user) {
    if (user.role === 'STAFF') {
      if (!user.branchId) {
        throw Object.assign(new Error('Access denied: Staff restricted to assigned branch'), { statusCode: 403 });
      }
      query.branchId = user.branchId;
      if (user.bloodBankId) query.bloodBankId = user.bloodBankId;
    } else if (user.role === 'BLOOD_BANK_ADMIN') {
      if (!user.bloodBankId) {
        throw Object.assign(new Error('Access denied: Blood bank admin restricted to assigned blood bank'), { statusCode: 403 });
      }
      query.bloodBankId = user.bloodBankId;
    }
  }
  
  const [items, total] = await Promise.all([
    BloodUnit.find(query).populate('donationId donorId').skip(skip).limit(limit).lean(),
    BloodUnit.countDocuments(query)
  ]);
  
  return { items, total, page, limit, totalPages: Math.ceil(total / limit) };
};

exports.startTesting = async (unitId, { sampleCode }, staffId, user = null) => {
  const session = await mongoose.startSession();
  session.startTransaction();
  try {
    const unit = await BloodUnit.findById(unitId).session(session);
    if (!unit) throw Object.assign(new Error('Blood Unit not found'), { statusCode: 404 });

    if (user && user.role === 'STAFF') {
      if (!user.branchId || (unit.branchId && unit.branchId.toString() !== user.branchId.toString())) {
        throw Object.assign(new Error('Access denied: Staff restricted to assigned branch'), { statusCode: 403 });
      }
      if (!user.bloodBankId || (unit.bloodBankId && unit.bloodBankId.toString() !== user.bloodBankId.toString())) {
        throw Object.assign(new Error('Access denied: Staff restricted to assigned blood bank'), { statusCode: 403 });
      }
    }
    if (user && user.role === 'BLOOD_BANK_ADMIN') {
      if (!user.bloodBankId || (unit.bloodBankId && unit.bloodBankId.toString() !== user.bloodBankId.toString())) {
        throw Object.assign(new Error('Access denied: Blood bank admin restricted to assigned blood bank'), { statusCode: 403 });
      }
    }

    if (unit.status !== BLOOD_UNIT_STATUS.QUARANTINED) throw Object.assign(new Error('Unit is not QUARANTINED'), { statusCode: 400 });

    unit.status = BLOOD_UNIT_STATUS.TESTING;
    await unit.save({ session });

    const labResult = await LabResult.create([{
      bloodUnitId: unit._id,
      donationId: unit.donationId,
      sampleCode,
      sampleCollectedAt: new Date(),
      sampleReceivedAt: new Date()
    }], { session });

    await auditService.createAuditLog({ action: 'LAB_UNIT_STARTED', actorUserId: staffId, entityType: 'BloodUnit', entityId: unitId, newValues: { notes: 'Laboratory testing started' } }, { session });

    await session.commitTransaction();
    return { unit, labResult: labResult[0] };
  } catch (error) {
    await session.abortTransaction();
    throw error;
  } finally {
    session.endSession();
  }
};

exports.recordResults = async (unitId, data, staffId, user = null) => {
  const unit = await BloodUnit.findById(unitId);
  if (!unit) throw Object.assign(new Error('Blood Unit not found'), { statusCode: 404 });

  if (user && user.role === 'STAFF') {
    if (user.branchId && unit.branchId && unit.branchId.toString() !== user.branchId.toString()) {
      throw Object.assign(new Error('Access denied: Staff restricted to assigned branch'), { statusCode: 403 });
    }
    if (user.bloodBankId && unit.bloodBankId && unit.bloodBankId.toString() !== user.bloodBankId.toString()) {
      throw Object.assign(new Error('Access denied: Staff restricted to assigned blood bank'), { statusCode: 403 });
    }
  }
  if (user && user.role === 'BLOOD_BANK_ADMIN') {
    if (!user.bloodBankId || (unit.bloodBankId && unit.bloodBankId.toString() !== user.bloodBankId.toString())) {
      throw Object.assign(new Error('Access denied: Blood bank admin restricted to assigned blood bank'), { statusCode: 403 });
    }
  }

  const labResult = await LabResult.findOne({ bloodUnitId: unitId });
  if (!labResult) throw Object.assign(new Error('Lab Result not found for this unit'), { statusCode: 404 });
  if (labResult.verificationStatus !== VERIFICATION_STATUS.PENDING) throw Object.assign(new Error('Cannot edit verified results'), { statusCode: 400 });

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
  await auditService.createAuditLog({ action: 'LAB_RESULT_UPDATED', actorUserId: staffId, entityType: 'LabResult', entityId: labResult._id, newValues: { notes: 'Lab results recorded' } });
  return labResult;
};

exports.verifyAndRelease = async (unitId, { verificationStatus, remarks }, staffId, user = null) => {
  const session = await mongoose.startSession();
  session.startTransaction();
  try {
    const unit = await BloodUnit.findById(unitId).session(session);
    if (!unit) throw Object.assign(new Error('Blood Unit not found'), { statusCode: 404 });

    if (user && user.role === 'STAFF') {
      if (!user.branchId || (unit.branchId && unit.branchId.toString() !== user.branchId.toString())) {
        throw Object.assign(new Error('Access denied: Staff restricted to assigned branch'), { statusCode: 403 });
      }
      if (!user.bloodBankId || (unit.bloodBankId && unit.bloodBankId.toString() !== user.bloodBankId.toString())) {
        throw Object.assign(new Error('Access denied: Staff restricted to assigned blood bank'), { statusCode: 403 });
      }
    }
    if (user && user.role === 'BLOOD_BANK_ADMIN') {
      if (!user.bloodBankId || (unit.bloodBankId && unit.bloodBankId.toString() !== user.bloodBankId.toString())) {
        throw Object.assign(new Error('Access denied: Blood bank admin restricted to assigned blood bank'), { statusCode: 403 });
      }
    }

    if (unit.status !== BLOOD_UNIT_STATUS.TESTING) throw Object.assign(new Error('Unit must be in TESTING status to be verified'), { statusCode: 400 });

    const labResult = await LabResult.findOne({ bloodUnitId: unitId }).session(session);
    if (!labResult) throw Object.assign(new Error('Lab Result not found'), { statusCode: 404 });
    if (labResult.verificationStatus !== VERIFICATION_STATUS.PENDING) {
      throw Object.assign(new Error('Lab result is already processed'), { statusCode: 400 });
    }

    // Separation of Duties
    if (labResult.testedBy && labResult.testedBy.toString() === staffId.toString()) {
      throw Object.assign(new Error('Verifier must be different from the person who recorded the results'), { statusCode: 400 });
    }

    labResult.verificationStatus = verificationStatus;
    labResult.verifiedBy = staffId;
    labResult.verifiedAt = new Date();
    labResult.remarks = remarks || labResult.remarks;

    const donor = await Donor.findById(unit.donorId).session(session);

    let newUnitStatus;
    let transactionType;

    if (verificationStatus === VERIFICATION_STATUS.VERIFIED && labResult.overallResult === LAB_OVERALL_RESULT.PASSED) {
      
      // Safety check: Under-collected / partial collection units (< 300 ml) or units with qualityStatus FAILED
      // must NEVER be released to AVAILABLE inventory, even if viral markers pass.
      if ((unit.volume && unit.volume < 300) || unit.qualityStatus === QUALITY_STATUS.FAILED) {
        newUnitStatus = BLOOD_UNIT_STATUS.REJECTED;
        transactionType = TRANSACTION_TYPES.REJECTED;
      } else if (!labResult.bloodGroupResult || !labResult.rhResult) {
        throw Object.assign(
          new Error('Cannot release unit to AVAILABLE: Confirmed ABO blood group and Rh factor are required for inventory release'),
          { statusCode: 400 }
        );
      } else {
        // Check Blood Group Discrepancy (if donor has historical group)
        if (donor && donor.bloodGroup && donor.bloodGroup !== labResult.bloodGroupResult) {
           throw new Error(`Discrepancy detected: Donor history is ${donor.bloodGroup} but lab result is ${labResult.bloodGroupResult}`);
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
      }

    } else {
      newUnitStatus = BLOOD_UNIT_STATUS.REJECTED;
      transactionType = TRANSACTION_TYPES.REJECTED;
    }

    unit.status = newUnitStatus;
    await unit.save({ session });
    await labResult.save({ session });

    await InventoryTransaction.create([{
      transactionCode: await generateTxCode(session),
      bloodUnitId: unit._id,
      bloodBankId: unit.bloodBankId,
      branchId: unit.branchId,
      transactionType,
      performedBy: staffId,
      referenceType: 'LabResult',
      referenceId: labResult._id,
      reason: remarks || `Unit ${newUnitStatus}`
    }], { session });

    await auditService.createAuditLog({
      action: verificationStatus === VERIFICATION_STATUS.VERIFIED ? 'BLOOD_UNIT_RELEASED' : 'BLOOD_UNIT_REJECTED',
      actorUserId: staffId,
      entityType: 'BloodUnit',
      entityId: unitId,
      newValues: { labResultId: labResult._id, notes: `Unit ${newUnitStatus} after verification` }
    }, { session });

    await session.commitTransaction();
    return { unit, labResult };
  } catch (error) {
    await session.abortTransaction();
    throw error;
  } finally {
    session.endSession();
  }
};

exports.separateComponents = async (unitId, { components }, staffId, user = null) => {
  const session = await mongoose.startSession();
  session.startTransaction();
  try {
    const isMongoId = /^[0-9a-fA-F]{24}$/.test(unitId);
    const query = isMongoId ? { _id: unitId } : { unitCode: unitId };
    const parentUnit = await BloodUnit.findOne(query).session(session);
    if (!parentUnit) throw Object.assign(new Error('Parent unit not found'), { statusCode: 404 });

    if (user && user.role === 'STAFF') {
      if (!user.branchId || (parentUnit.branchId && parentUnit.branchId.toString() !== user.branchId.toString())) {
        throw Object.assign(new Error('Access denied: Staff restricted to assigned branch'), { statusCode: 403 });
      }
      if (!user.bloodBankId || (parentUnit.bloodBankId && parentUnit.bloodBankId.toString() !== user.bloodBankId.toString())) {
        throw Object.assign(new Error('Access denied: Staff restricted to assigned blood bank'), { statusCode: 403 });
      }
    }
    if (user && user.role === 'BLOOD_BANK_ADMIN') {
      if (!user.bloodBankId || (parentUnit.bloodBankId && parentUnit.bloodBankId.toString() !== user.bloodBankId.toString())) {
        throw Object.assign(new Error('Access denied: Blood bank admin restricted to assigned blood bank'), { statusCode: 403 });
      }
    }

    if (parentUnit.status === BLOOD_UNIT_STATUS.QUARANTINED) {
      throw Object.assign(new Error('Cannot separate unit: Whole blood unit is in QUARANTINED status and must be tested and released first'), { statusCode: 400 });
    }
    if (parentUnit.status === BLOOD_UNIT_STATUS.TESTING) {
      throw Object.assign(new Error('Cannot separate unit: Unit is currently undergoing laboratory testing'), { statusCode: 400 });
    }
    if (parentUnit.status === BLOOD_UNIT_STATUS.PROCESSED_INTO_COMPONENTS) {
      throw Object.assign(new Error('Cannot separate unit: Unit has already been processed into components'), { statusCode: 400 });
    }
    if (parentUnit.status !== BLOOD_UNIT_STATUS.AVAILABLE) {
      throw Object.assign(new Error(`Cannot separate unit: Only tested and AVAILABLE units can be separated (current status: ${parentUnit.status})`), { statusCode: 400 });
    }
    if (parentUnit.expiryDate && new Date(parentUnit.expiryDate) <= new Date()) {
      throw Object.assign(new Error('Cannot separate unit: Whole blood unit has expired'), { statusCode: 400 });
    }
    if (parentUnit.qualityStatus === 'FAILED' || parentUnit.qualityStatus === 'REJECTED') {
      throw Object.assign(new Error('Cannot separate unit: Unit failed quality or TTI screening'), { statusCode: 400 });
    }
    if (!parentUnit.bloodGroup || !parentUnit.rhFactor) {
      throw Object.assign(new Error('Cannot separate unit: Whole blood unit has unknown or unconfirmed blood group/Rh typing'), { statusCode: 400 });
    }
    if (parentUnit.volume && parentUnit.volume < 300) {
      throw Object.assign(new Error(`Cannot separate unit: Collection volume (${parentUnit.volume}ml) is below 300ml threshold (partial/under-collected unit)`), { statusCode: 400 });
    }

    if (!Array.isArray(components) || components.length === 0) {
      throw Object.assign(new Error('At least one target component must be specified for separation'), { statusCode: 400 });
    }

    let totalChildVolume = 0;
    for (const comp of components) {
      const vol = Number(comp.volume);
      if (!vol || vol <= 0) {
        throw Object.assign(new Error(`Invalid volume specified for component ${comp.componentType}`), { statusCode: 400 });
      }
      totalChildVolume += vol;
    }

    if (parentUnit.volume && totalChildVolume > parentUnit.volume) {
      throw Object.assign(
        new Error(`Total child component volume (${totalChildVolume}ml) cannot exceed parent whole blood unit volume (${parentUnit.volume}ml)`),
        { statusCode: 400 }
      );
    }

    // Atomically claim the parent unit if it is still AVAILABLE
    const updatedParent = await BloodUnit.findOneAndUpdate(
      { _id: parentUnit._id, status: BLOOD_UNIT_STATUS.AVAILABLE },
      { status: BLOOD_UNIT_STATUS.PROCESSED_INTO_COMPONENTS },
      { new: true, session }
    );
    if (!updatedParent) {
      throw Object.assign(new Error('Cannot separate unit: Unit is no longer in AVAILABLE status or already processed'), { statusCode: 400 });
    }

    const createdComponents = [];
    let i = 1;

    for (const comp of components) {
      const normalizedType = comp.componentType === 'RED_BLOOD_CELLS' ? 'PRBC' : comp.componentType;
      const componentCode = `${parentUnit.unitCode}-${normalizedType.substring(0,3)}-${Date.now().toString().slice(-4)}-${i++}`;
      
      const config = await ComponentConfiguration.findOne({ componentType: normalizedType }).session(session);
      const clinicalPolicy = getComponentStorageAndShelfLife(normalizedType, { anticoagulant: parentUnit.anticoagulant });
      const shelfLife = (config && config.shelfLifeDays) ? config.shelfLifeDays : clinicalPolicy.shelfLifeDays;
      const resolvedStorageTemp = comp.storageTemperature || (config ? config.storageTemperature : null) || clinicalPolicy.storageTemperature;
      
      const expiry = new Date(parentUnit.collectionDate || Date.now());
      expiry.setDate(expiry.getDate() + shelfLife); 

      const created = await BloodComponent.create([{
        componentCode,
        parentUnitId: parentUnit._id,
        donationId: parentUnit.donationId,
        donorId: parentUnit.donorId,
        bloodBankId: parentUnit.bloodBankId,
        branchId: parentUnit.branchId,
        componentType: normalizedType,
        bloodGroup: parentUnit.bloodGroup,
        rhFactor: parentUnit.rhFactor,
        preparationDate: new Date(),
        expiryDate: expiry,
        volume: comp.volume,
        volumeUnit: comp.volumeUnit || 'ml',
        storageTemperature: resolvedStorageTemp,
        status: BLOOD_UNIT_STATUS.AVAILABLE
      }], { session });
      createdComponents.push(created[0]);
    }

    for (const c of createdComponents) {
      await InventoryTransaction.create([{
        transactionCode: await generateTxCode(session),
        bloodBankId: parentUnit.bloodBankId,
        componentId: c._id,
        transactionType: TRANSACTION_TYPES.COMPONENT_CREATED,
        performedBy: staffId,
        branchId: c.branchId,
        referenceType: 'BloodUnit',
        referenceId: parentUnit._id,
        reason: `Component separated from ${parentUnit.unitCode}`
      }], { session });
    }

    await auditService.createAuditLog({ action: 'COMPONENT_SEPARATED', actorUserId: staffId, entityType: 'BloodUnit', entityId: parentUnit._id, newValues: { notes: `Separated into ${createdComponents.length} components` } }, { session });

    await session.commitTransaction();
    return createdComponents;
  } catch (error) {
    await session.abortTransaction();
    throw error;
  } finally {
    session.endSession();
  }
};