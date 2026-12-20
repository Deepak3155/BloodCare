const mongoose = require('mongoose');
const { BloodReservation, BloodUnit, BloodComponent, BloodRequest, InventoryTransaction, User, Staff } = require('../models');
const { RESERVATION_STATUS, BLOOD_UNIT_STATUS, TRANSACTION_TYPES, REQUEST_STATUS, QUALITY_STATUS } = require('../constants');
const { checkComponentCompatibility } = require('../utils/clinicalCompatibility');
const auditService = require('./audit.service');

const generateTxCode = async (session) => {
  const count = await InventoryTransaction.countDocuments({}, { session });
  return `TX-${new Date().getFullYear()}-${(count + 1).toString().padStart(8, '0')}`;
};

exports.reserveInventory = async (requestId, payload, staffId, hospitalId, user) => {
  const { componentId, clinicalRationale, clinicalProtocolReference, rhIgConsideration, plateletRhDAuthorization } = payload || {};
  const session = await mongoose.startSession();
  session.startTransaction();
  try {
    const request = await BloodRequest.findOneAndUpdate(
      { 
        _id: requestId, 
        status: { $nin: [REQUEST_STATUS.CANCELLED, REQUEST_STATUS.FULFILLED, REQUEST_STATUS.REJECTED] },
        $expr: { $lt: ["$reservedUnits", "$unitsRequested"] } 
      },
      { 
        $inc: { reservedUnits: 1 },
        $set: { status: REQUEST_STATUS.PARTIALLY_RESERVED } 
      },
      { new: true, session }
    );
    if (!request) throw Object.assign(new Error('Blood Request not found, already cancelled/fulfilled, or fully reserved already'), { statusCode: 400 });

    // Role-based branch and blood bank scoping enforcement
    if (user) {
      if (user.role === 'STAFF') {
        if (user.branchId) {
          if (request.branchId && request.branchId.toString() !== user.branchId.toString()) {
            throw Object.assign(new Error('Access denied: Staff cannot reserve for requests assigned to another branch'), { statusCode: 403 });
          }
        }
      } else if (user.role === 'BLOOD_BANK_ADMIN') {
        if (!user.bloodBankId) {
          throw Object.assign(new Error('Access denied: Blood Bank Admin has no blood bank assignment'), { statusCode: 403 });
        }
        if (request.bloodBankId && request.bloodBankId.toString() !== user.bloodBankId.toString()) {
          throw Object.assign(new Error('Access denied: Blood Bank Admin cannot reserve for requests of another blood bank'), { statusCode: 403 });
        }
      }
    }
    
    // Check component branch ownership before lock
    const compCheck = await BloodComponent.findById(componentId).session(session);
    if (!compCheck) {
      throw Object.assign(new Error('Component not found'), { statusCode: 404 });
    }

    if (user) {
      if (user.role === 'STAFF') {
        if (user.branchId && compCheck.branchId?.toString() !== user.branchId.toString()) {
          throw Object.assign(new Error('Access denied: Staff cannot reserve components belonging to another branch'), { statusCode: 403 });
        }
      } else if (user.role === 'BLOOD_BANK_ADMIN') {
        if (user.bloodBankId && compCheck.bloodBankId?.toString() !== user.bloodBankId.toString()) {
          throw Object.assign(new Error('Access denied: Cannot reserve components outside your blood bank'), { statusCode: 403 });
        }
      }
    }

    // Verify clinical component type match
    if (compCheck.componentType !== request.componentType) {
      throw Object.assign(new Error(`Component type mismatch: requested ${request.componentType}, got ${compCheck.componentType}`), { statusCode: 400 });
    }

    // Secure Platelet Rh(D) Clinical Exception Verification
    const isPlateletRhMismatch = compCheck.componentType === 'PLATELETS' && request.rhFactor === 'NEGATIVE' && compCheck.rhFactor === 'POSITIVE';
    let serverVerifiedPlateletAuth;

    if (isPlateletRhMismatch) {
      // 1. Reject unauthenticated requests
      if (!user) {
        throw Object.assign(new Error('Access denied: Authentication required for clinical exception authorization.'), { statusCode: 401 });
      }

      const authorizerId = user.sub || user._id;
      if (!authorizerId) {
        throw Object.assign(new Error('Access denied: Valid authorizer identity required.'), { statusCode: 401 });
      }

      // Query authorizer record to ensure active status and authoritative permissions
      const authorizerDoc = await User.findById(authorizerId);
      if (!authorizerDoc || authorizerDoc.status !== 'ACTIVE' || authorizerDoc.deletedAt) {
        throw Object.assign(new Error('Access denied: Authorizing account is inactive, suspended, or not found.'), { statusCode: 403 });
      }

      // 2. Ordinary STAFF without clinical authorization blocked
      if (authorizerDoc.role === 'STAFF') {
        const staffDoc = await Staff.findOne({ userId: authorizerDoc._id, employmentStatus: 'ACTIVE' });
        const hasStaffClinicalPerm = staffDoc?.permissions?.includes('CLINICAL_EXCEPTION_APPROVE') || staffDoc?.permissions?.includes('PLATELET_RHD_EXCEPTION_APPROVE');
        if (!hasStaffClinicalPerm && !authorizerDoc.clinicalAuthorization) {
          throw Object.assign(new Error('Access denied: Ordinary STAFF cannot authorize platelet Rh(D) exceptions. Clinical exception authorization required.'), { statusCode: 403 });
        }
      }

      // 3. Clinical authorization verification:
      // Administrative authority does not establish clinical qualification.
      // Must have explicit clinical authorization or permission
      const hasClinicalAuth = Boolean(
        authorizerDoc.clinicalAuthorization || 
        user.clinicalAuthorization ||
        (Array.isArray(authorizerDoc.permissions) && (authorizerDoc.permissions.includes('CLINICAL_EXCEPTION_APPROVE') || authorizerDoc.permissions.includes('PLATELET_RHD_EXCEPTION_APPROVE'))) ||
        (Array.isArray(user.permissions) && (user.permissions.includes('CLINICAL_EXCEPTION_APPROVE') || user.permissions.includes('PLATELET_RHD_EXCEPTION_APPROVE')))
      );

      if (!hasClinicalAuth) {
        throw Object.assign(new Error('Access denied: Clinical exception authorization required. Administrative authority does not establish clinical qualification.'), { statusCode: 403 });
      }

      // 4. Scope verification against blood bank and reservation
      // Facility-based clinical personnel must match the blood bank of the unit & request
      const targetBankId = (compCheck.bloodBankId || request.bloodBankId)?.toString();
      if (authorizerDoc.role !== 'SUPER_ADMIN') {
        const userBankId = (authorizerDoc.bloodBankId || user.bloodBankId)?.toString();
        if (!userBankId || userBankId !== targetBankId) {
          throw Object.assign(new Error('Access denied: Cannot authorize clinical exceptions outside your assigned blood bank.'), { statusCode: 403 });
        }
      }

      // 5. Require documented clinical rationale (min 10 chars)
      const rationale = (clinicalRationale || plateletRhDAuthorization?.clinicalRationale || '').trim();
      if (!rationale || rationale.length < 10) {
        throw Object.assign(new Error('Platelet Rh(D) exception requires a documented clinical rationale (minimum 10 characters).'), { statusCode: 400 });
      }

      // 6. Protocol reference
      const protocolRef = (
        clinicalProtocolReference || 
        plateletRhDAuthorization?.clinicalProtocolReference || 
        rhIgConsideration || 
        plateletRhDAuthorization?.rhIgConsideration || 
        'Institutional Platelet Rh(D) Incompatibility & Immunoprophylaxis Protocol'
      ).trim();

      // 7. Server-side constructed authorization object
      serverVerifiedPlateletAuth = {
        authorizedBy: authorizerDoc._id,
        authorizerRole: authorizerDoc.role,
        clinicalRationale: rationale,
        clinicalProtocolReference: protocolRef,
        decisionTimestamp: new Date(),
        medicalDirectorApproval: true,
        clinicalAuthorization: true
      };
    }

    // Verify clinical ABO/Rh compatibility via dedicated clinical compatibility engine
    const compatibility = checkComponentCompatibility(
      compCheck.componentType,
      compCheck.bloodGroup,
      compCheck.rhFactor,
      request.bloodGroup,
      request.rhFactor,
      { plateletRhDAuthorization: serverVerifiedPlateletAuth }
    );

    if (!compatibility.compatible) {
      throw Object.assign(
        new Error(`Incompatible blood group / component: ${compatibility.reason}`),
        { statusCode: 400 }
      );
    }

    // Attempt Atomic Lock on the single Component 
    // Must be AVAILABLE and Not Expired
    const component = await BloodComponent.findOneAndUpdate(
      { _id: componentId, status: BLOOD_UNIT_STATUS.AVAILABLE, expiryDate: { $gt: new Date() } },
      { status: BLOOD_UNIT_STATUS.RESERVED },
      { new: true, session }
    );

    if (!component) {
      throw Object.assign(new Error('Component is no longer AVAILABLE, already RESERVED, or expired. Race condition averted.'), { statusCode: 400 });
    }

    const resCount = await BloodReservation.countDocuments().session(session);
    const settingsService = require('./settings.service');
    const expiryHours = await settingsService.getSettingValue('RESERVATION_EXPIRY_HOURS', request.bloodBankId, 24);

    const reservation = await BloodReservation.create([{
      reservationCode: `RES-${Date.now().toString().slice(-4)}-${resCount + 1}`,
      bloodRequestId: request._id,
      hospitalId: request.hospitalId,
      patientId: request.patientId,
      componentId: component._id,
      reservedBy: staffId,
      expiresAt: new Date(Date.now() + expiryHours * 60 * 60 * 1000),
      status: RESERVATION_STATUS.ACTIVE
    }], { session });

    await InventoryTransaction.create([{
      transactionCode: await generateTxCode(session),
      bloodBankId: component.bloodBankId,
      componentId: component._id,
      transactionType: TRANSACTION_TYPES.RESERVED,
      performedBy: staffId,
      branchId: component.branchId,
      referenceType: 'BloodReservation',
      referenceId: reservation[0]._id,
      reason: `Reserved for request ${request.requestCode}`
    }], { session });

    // Update Request Status to RESERVED if fulfilled
    if (request.reservedUnits === request.unitsRequested) {
      request.status = REQUEST_STATUS.RESERVED;
      await request.save({ session });
    }

    if (isPlateletRhMismatch && serverVerifiedPlateletAuth) {
      await auditService.createAuditLog({
        action: 'PLATELET_RHD_EXCEPTION_AUTHORIZED',
        actorUserId: user.sub || user._id,
        actorRole: user.role,
        entityType: 'BloodReservation',
        entityId: reservation[0]._id,
        details: {
          requestId: request._id,
          componentId: component._id,
          donorBloodGroup: `${compCheck.bloodGroup} ${compCheck.rhFactor}`,
          recipientBloodGroup: `${request.bloodGroup} ${request.rhFactor}`,
          authorizedBy: user.sub || user._id,
          authorizerRole: user.role,
          clinicalRationale: serverVerifiedPlateletAuth.clinicalRationale,
          clinicalProtocolReference: serverVerifiedPlateletAuth.clinicalProtocolReference,
          decisionTimestamp: serverVerifiedPlateletAuth.decisionTimestamp,
          medicalDirectorApproval: true
        }
      }, { session });
    }

    await auditService.createAuditLog({ action: 'INVENTORY_RESERVED', actorUserId: staffId, entityType: 'BloodComponent', entityId: component._id, newValues: { reservationId: reservation[0]._id, notes: 'Component reserved successfully' } }, { session });

    await session.commitTransaction();
    return reservation[0];
  } catch (error) {
    await session.abortTransaction();
    throw error;
  } finally {
    session.endSession();
  }
};

exports.releaseReservation = async (reservationId, staffId, reason = 'Manually released by staff', user = null) => {
  const session = await mongoose.startSession();
  session.startTransaction();
  try {
    const reservation = await BloodReservation.findOneAndUpdate(
      { _id: reservationId, status: RESERVATION_STATUS.ACTIVE },
      { status: RESERVATION_STATUS.RELEASED, releasedAt: new Date(), releaseReason: reason },
      { new: true, session }
    );
    if (!reservation) {
      throw new Error('Active reservation not found or already released/fulfilled');
    }

    if (reservation.componentId) {
      const comp = await BloodComponent.findById(reservation.componentId).session(session);
      if (!comp || comp.status !== BLOOD_UNIT_STATUS.RESERVED) {
        throw Object.assign(new Error('Cannot release component: Component is not in RESERVED status or already ISSUED'), { statusCode: 400 });
      }

      if (user && user.role === 'STAFF') {
        if (!user.branchId || (comp.branchId && comp.branchId.toString() !== user.branchId.toString())) {
          throw Object.assign(new Error('Access denied: Staff restricted to assigned branch'), { statusCode: 403 });
        }
        if (!user.bloodBankId || (comp.bloodBankId && comp.bloodBankId.toString() !== user.bloodBankId.toString())) {
          throw Object.assign(new Error('Access denied: Staff restricted to assigned blood bank'), { statusCode: 403 });
        }
      }
      if (user && user.role === 'BLOOD_BANK_ADMIN') {
        if (!user.bloodBankId || (comp.bloodBankId && comp.bloodBankId.toString() !== user.bloodBankId.toString())) {
          throw Object.assign(new Error('Access denied: Blood bank admin restricted to assigned blood bank'), { statusCode: 403 });
        }
      }

      // Reservation Release Safety:
      // Never transition unit back to AVAILABLE if it has expired, been quarantined, rejected, or discarded
      let resultingStatus = BLOOD_UNIT_STATUS.AVAILABLE;
      let resultingTxType = TRANSACTION_TYPES.RELEASED;
      const now = new Date();

      if (comp.expiryDate && new Date(comp.expiryDate) <= now) {
        resultingStatus = BLOOD_UNIT_STATUS.EXPIRED;
        resultingTxType = TRANSACTION_TYPES.DISCARDED;
      } else if (comp.qualityStatus === QUALITY_STATUS.FAILED || comp.status === BLOOD_UNIT_STATUS.REJECTED) {
        resultingStatus = BLOOD_UNIT_STATUS.REJECTED;
        resultingTxType = TRANSACTION_TYPES.REJECTED;
      } else if (comp.status === BLOOD_UNIT_STATUS.QUARANTINED || comp.isQuarantined || comp.quarantineReason) {
        resultingStatus = BLOOD_UNIT_STATUS.QUARANTINED;
      } else if (comp.status === BLOOD_UNIT_STATUS.DISCARDED) {
        resultingStatus = BLOOD_UNIT_STATUS.DISCARDED;
        resultingTxType = TRANSACTION_TYPES.DISCARDED;
      }

      comp.status = resultingStatus;
      await comp.save({ session });

      const txCode = await generateTxCode(session);
      await InventoryTransaction.create([{
        transactionCode: txCode,
        bloodBankId: comp.bloodBankId,
        branchId: comp.branchId,
        componentId: reservation.componentId,
        transactionType: resultingTxType,
        performedBy: staffId,
        referenceType: 'BloodReservation',
        referenceId: reservation._id,
        reason: resultingStatus !== BLOOD_UNIT_STATUS.AVAILABLE
          ? `Released unit transitioned to ${resultingStatus} due to clinical safety condition. Original note: ${reason}`
          : reason
      }], { session });
    } else if (reservation.bloodUnitId) {
      const unit = await BloodUnit.findById(reservation.bloodUnitId).session(session);
      if (!unit || unit.status !== BLOOD_UNIT_STATUS.RESERVED) {
        throw Object.assign(new Error('Cannot release unit: Unit is not in RESERVED status or already ISSUED'), { statusCode: 400 });
      }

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

      let resultingStatus = BLOOD_UNIT_STATUS.AVAILABLE;
      let resultingTxType = TRANSACTION_TYPES.RELEASED;
      const now = new Date();

      if (unit.expiryDate && new Date(unit.expiryDate) <= now) {
        resultingStatus = BLOOD_UNIT_STATUS.EXPIRED;
        resultingTxType = TRANSACTION_TYPES.DISCARDED;
      } else if (unit.qualityStatus === QUALITY_STATUS.FAILED || unit.status === BLOOD_UNIT_STATUS.REJECTED) {
        resultingStatus = BLOOD_UNIT_STATUS.REJECTED;
        resultingTxType = TRANSACTION_TYPES.REJECTED;
      } else if (unit.status === BLOOD_UNIT_STATUS.QUARANTINED || unit.isQuarantined || unit.quarantineReason) {
        resultingStatus = BLOOD_UNIT_STATUS.QUARANTINED;
      } else if (unit.status === BLOOD_UNIT_STATUS.DISCARDED) {
        resultingStatus = BLOOD_UNIT_STATUS.DISCARDED;
        resultingTxType = TRANSACTION_TYPES.DISCARDED;
      }

      unit.status = resultingStatus;
      await unit.save({ session });

      const txCode = await generateTxCode(session);
      await InventoryTransaction.create([{
        transactionCode: txCode,
        bloodBankId: unit.bloodBankId,
        branchId: unit.branchId,
        bloodUnitId: reservation.bloodUnitId,
        transactionType: resultingTxType,
        performedBy: staffId,
        referenceType: 'BloodReservation',
        referenceId: reservation._id,
        reason: resultingStatus !== BLOOD_UNIT_STATUS.AVAILABLE
          ? `Released unit transitioned to ${resultingStatus} due to clinical safety condition. Original note: ${reason}`
          : reason
      }], { session });
    }

    // Decrement reservedUnits on request
    await BloodRequest.updateOne(
      { _id: reservation.bloodRequestId, reservedUnits: { $gt: 0 } },
      { $inc: { reservedUnits: -1 } },
      { session }
    );

    await auditService.createAuditLog(
      {
        action: 'INVENTORY_RELEASED',
        actorUserId: staffId,
        entityType: 'BloodReservation',
        entityId: reservation._id,
        newValues: { reason }
      },
      { session }
    );

    await session.commitTransaction();
    return reservation;
  } catch (error) {
    await session.abortTransaction();
    throw error;
  } finally {
    session.endSession();
  }
};