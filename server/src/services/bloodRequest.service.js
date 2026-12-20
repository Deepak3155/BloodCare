const mongoose = require('mongoose');
const { BloodRequest, Hospital, Patient, BloodReservation, BloodComponent, BloodUnit, InventoryTransaction, EmergencyRequest } = require('../models');
const { REQUEST_STATUS, RESERVATION_STATUS, BLOOD_UNIT_STATUS, TRANSACTION_TYPES, QUALITY_STATUS } = require('../constants');
const auditService = require('./audit.service');

const generateTxCode = async (session) => {
  const count = await InventoryTransaction.countDocuments({}, { session });
  return `TX-${new Date().getFullYear()}-${(count + 1).toString().padStart(8, '0')}`;
};

exports.createRequest = async (hospitalId, staffId, data) => {
  if (!data.patientId) {
    const error = new Error('patientId is required');
    error.statusCode = 400;
    throw error;
  }
  
  const patient = await Patient.findById(data.patientId);
  if (!patient || patient.hospitalId.toString() !== hospitalId.toString()) {
    const error = new Error('Patient not found or belongs to another hospital');
    error.statusCode = 403;
    throw error;
  }

  const count = await BloodRequest.countDocuments();
  const requestCode = `REQ-${Date.now().toString().slice(-4)}-${count + 1}`;

  const request = await BloodRequest.create({
    ...data,
    requestCode,
    hospitalId,
    requestedBy: staffId,
    status: REQUEST_STATUS.SUBMITTED
  });

  await auditService.createAuditLog({
    action: 'HOSPITAL_REQUEST_SUBMITTED',
    actorUserId: staffId,
    entityType: 'BloodRequest',
    entityId: request._id,
    newValues: { hospitalId }
  });
  return request;
};

exports.getHospitalRequests = async (hospitalId, filters = {}, page = 1, limit = 20) => {
  const safePage = Math.max(Number(page) || 1, 1);
  const safeLimit = Math.min(Math.max(Number(limit) || 20, 1), 100);
  const skip = (safePage - 1) * safeLimit;
  const query = {};
  if (hospitalId) query.hospitalId = hospitalId;
  if (filters.bloodBankId) query.bloodBankId = filters.bloodBankId;
  if (filters.branchId) query.branchId = filters.branchId;
  if (filters.status) query.status = filters.status;
  if (filters.bloodGroup) query.bloodGroup = filters.bloodGroup;
  if (filters.componentType) query.componentType = filters.componentType;
  if (filters.urgency) query.urgency = filters.urgency;
  if (filters.patientId) query.patientId = filters.patientId;

  if (filters.search && typeof filters.search === 'string') {
    const cleanSearch = filters.search.trim().replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    const [matchingHospitals, matchingPatients] = await Promise.all([
      Hospital.find({
        $or: [
          { legalName: { $regex: cleanSearch, $options: 'i' } },
          { hospitalCode: { $regex: cleanSearch, $options: 'i' } }
        ]
      }).select('_id'),
      Patient.find({
        $or: [
          { firstName: { $regex: cleanSearch, $options: 'i' } },
          { lastName: { $regex: cleanSearch, $options: 'i' } },
          { patientCode: { $regex: cleanSearch, $options: 'i' } }
        ]
      }).select('_id')
    ]);

    query.$or = [
      { requestCode: { $regex: cleanSearch, $options: 'i' } },
      { hospitalId: { $in: matchingHospitals.map(h => h._id) } },
      { patientId: { $in: matchingPatients.map(p => p._id) } }
    ];
  }
  
  const [items, total] = await Promise.all([
    BloodRequest.find(query)
      .populate('patientId')
      .populate('hospitalId')
      .populate('bloodBankId', 'name registrationNumber')
      .populate('branchId', 'name branchCode')
      .sort({ createdAt: -1 })
      .skip(skip)
      .limit(safeLimit)
      .lean(),
    BloodRequest.countDocuments(query)
  ]);
  return { items, total, page: safePage, limit: safeLimit, totalPages: Math.ceil(total / safeLimit) };
};

exports.getRequestById = async (id, hospitalId, user) => {
  const req = await BloodRequest.findById(id).populate('patientId').populate('hospitalId');
  if (!req) {
    const error = new Error('Request not found');
    error.statusCode = 404;
    throw error;
  }

  // Enforce Hospital Scoping
  if (hospitalId) {
    const reqHospId = req.hospitalId?._id ? req.hospitalId._id.toString() : req.hospitalId?.toString();
    if (reqHospId !== hospitalId.toString()) {
      const error = new Error('Access denied: Cannot access blood requests of another hospital');
      error.statusCode = 403;
      throw error;
    }
  }

  // Enforce Staff / Branch Scoping
  if (user && user.role === 'STAFF') {
    if (!user.branchId || (req.branchId && req.branchId.toString() !== user.branchId.toString())) {
      const error = new Error('Access denied: Staff restricted to assigned branch');
      error.statusCode = 403;
      throw error;
    }
    if (!user.bloodBankId || (req.bloodBankId && req.bloodBankId.toString() !== user.bloodBankId.toString())) {
      const error = new Error('Access denied: Staff restricted to assigned blood bank');
      error.statusCode = 403;
      throw error;
    }
  }

  // Enforce Blood Bank Admin Scoping
  if (user && user.role === 'BLOOD_BANK_ADMIN') {
    if (!user.bloodBankId || (req.bloodBankId && req.bloodBankId.toString() !== user.bloodBankId.toString())) {
      const error = new Error('Access denied: Blood bank admin restricted to assigned blood bank');
      error.statusCode = 403;
      throw error;
    }
  }

  const reqObj = req.toObject ? req.toObject() : { ...req };
  const linkedEmergency = await EmergencyRequest.findOne({ bloodRequestId: req._id }).lean();
  reqObj.linkedEmergency = linkedEmergency || null;

  return reqObj;
};

exports.cancelRequest = async (id, hospitalId, staffId, user) => {
  const session = await mongoose.startSession();
  session.startTransaction();
  try {
    const req = await BloodRequest.findById(id).session(session);
    if (!req) {
      const error = new Error('Request not found');
      error.statusCode = 404;
      throw error;
    }

    if (hospitalId && req.hospitalId.toString() !== hospitalId.toString()) {
      const error = new Error('Access denied: Cannot cancel request belonging to another hospital');
      error.statusCode = 403;
      throw error;
    }

    if (user && user.role === 'STAFF') {
      if (!user.branchId || (req.branchId && req.branchId.toString() !== user.branchId.toString())) {
        const error = new Error('Access denied: Staff restricted to assigned branch');
        error.statusCode = 403;
        throw error;
      }
      if (!user.bloodBankId || (req.bloodBankId && req.bloodBankId.toString() !== user.bloodBankId.toString())) {
        const error = new Error('Access denied: Staff restricted to assigned blood bank');
        error.statusCode = 403;
        throw error;
      }
    }

    if (user && user.role === 'BLOOD_BANK_ADMIN') {
      if (!user.bloodBankId || (req.bloodBankId && req.bloodBankId.toString() !== user.bloodBankId.toString())) {
        const error = new Error('Access denied: Blood bank admin restricted to assigned blood bank');
        error.statusCode = 403;
        throw error;
      }
    }

    if (req.status === REQUEST_STATUS.FULFILLED || req.status === REQUEST_STATUS.CANCELLED) {
      const error = new Error(`Cannot cancel request in ${req.status} state`);
      error.statusCode = 400;
      throw error;
    }

    req.status = REQUEST_STATUS.CANCELLED;
    req.reservedUnits = 0;
    await req.save({ session });

    // Release any ACTIVE reservations associated with this request
    const activeReservations = await BloodReservation.find({
      bloodRequestId: req._id,
      status: RESERVATION_STATUS.ACTIVE
    }).session(session);

    for (const res of activeReservations) {
      res.status = RESERVATION_STATUS.RELEASED;
      res.releasedAt = new Date();
      res.releaseReason = 'Request cancelled';
      await res.save({ session });

      if (res.componentId) {
        const comp = await BloodComponent.findById(res.componentId).session(session);
        if (comp && comp.status === BLOOD_UNIT_STATUS.RESERVED) {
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
            bloodBankId: comp.bloodBankId || req.bloodBankId,
            branchId: comp.branchId || req.branchId,
            componentId: res.componentId,
            transactionType: resultingTxType,
            performedBy: staffId,
            referenceType: 'BloodReservation',
            referenceId: res._id,
            reason: resultingStatus !== BLOOD_UNIT_STATUS.AVAILABLE
              ? `Cancelled request released unit into ${resultingStatus} (safety condition). Request: ${req.requestCode}`
              : `Reservation released due to cancelled blood request ${req.requestCode}`
          }], { session });
        }
      } else if (res.bloodUnitId) {
        const unit = await BloodUnit.findById(res.bloodUnitId).session(session);
        if (unit && unit.status === BLOOD_UNIT_STATUS.RESERVED) {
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
            bloodBankId: unit.bloodBankId || req.bloodBankId,
            branchId: unit.branchId || req.branchId,
            bloodUnitId: res.bloodUnitId,
            transactionType: resultingTxType,
            performedBy: staffId,
            referenceType: 'BloodReservation',
            referenceId: res._id,
            reason: resultingStatus !== BLOOD_UNIT_STATUS.AVAILABLE
              ? `Cancelled request released unit into ${resultingStatus} (safety condition). Request: ${req.requestCode}`
              : `Reservation released due to cancelled blood request ${req.requestCode}`
          }], { session });
        }
      }
    }

    await auditService.createAuditLog(
      {
        action: 'HOSPITAL_REQUEST_CANCELLED',
        actorUserId: staffId,
        entityType: 'BloodRequest',
        entityId: req._id,
        newValues: { hospitalId: req.hospitalId, releasedReservations: activeReservations.length }
      },
      { session }
    );

    await session.commitTransaction();
    return req;
  } catch (err) {
    await session.abortTransaction();
    throw err;
  } finally {
    session.endSession();
  }
};
