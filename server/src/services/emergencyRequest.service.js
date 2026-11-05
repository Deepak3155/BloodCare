const mongoose = require('mongoose');
const { EmergencyRequest, BloodRequest, Patient, AuditLog, Notification } = require('../models');
const { EMERGENCY_STATUS, REQUEST_STATUS, URGENCY, EMERGENCY_SEVERITY, EMERGENCY_ALERT_STATUS, NOTIFICATION_PRIORITY, NOTIFICATION_CHANNEL } = require('../constants');
const { generateCode } = require('./sequence.service');
const auditService = require('./audit.service');

exports.createEmergencyRequest = async (hospitalId, requestedBy, data) => {
  const patient = await Patient.findOne({ _id: data.patientId });
  if (!patient || patient.hospitalId.toString() !== hospitalId.toString()) {
    const err = new Error('Patient not found or belongs to another hospital');
    err.statusCode = 403;
    throw err;
  }

  const session = await mongoose.startSession();
  session.startTransaction();

  try {
    const emgCode = await generateCode('EMR', 'EmergencyRequest', 6);
    const reqCode = await generateCode('REQ', 'BloodRequest', 6);

    // Map severity to urgency
    const urgency = data.severity === EMERGENCY_SEVERITY.CRITICAL ? URGENCY.CRITICAL : URGENCY.URGENT;
    const requiredByDate = new Date();
    if (!data.requiredImmediately) {
      const settingsService = require('./settings.service');
      const bufferHours = await settingsService.getSettingValue('EMERGENCY_REQUIRED_BY_BUFFER_HOURS', data.bloodBankId, 2);
      requiredByDate.setHours(requiredByDate.getHours() + bufferHours);
    }

    const [bloodRequest] = await BloodRequest.create([{
      requestCode: reqCode,
      hospitalId,
      patientId: patient._id,
      requestedBy,
      bloodGroup: data.bloodGroup,
      rhFactor: data.rhFactor,
      componentType: data.componentType,
      unitsRequested: data.unitsRequired,
      urgency,
      requiredBy: requiredByDate,
      clinicalIndication: data.incidentDetails || data.emergencyType,
      doctorName: data.doctorName,
      doctorContact: data.doctorContact,
      status: REQUEST_STATUS.SUBMITTED
    }], { session });

    const [emergencyRequest] = await EmergencyRequest.create([{
      ...data,
      emergencyCode: emgCode,
      bloodRequestId: bloodRequest._id,
      hospitalId,
      requestedBy,
      status: EMERGENCY_STATUS.OPEN
    }], { session });

    await auditService.createAuditLog({
      action: 'EMERGENCY_REQUEST_CREATED',
      actorUserId: requestedBy,
      entityType: 'EmergencyRequest',
      entityId: emergencyRequest._id,
      newValues: { emergencyCode: emgCode, bloodRequestId: bloodRequest._id, ...data }
    }, { session });

    await session.commitTransaction();
    return emergencyRequest;
  } catch (error) {
    await session.abortTransaction();
    throw error;
  } finally {
    session.endSession();
  }
};

exports.escalateEmergencyRequest = async (hospitalId, emergencyId, staffId) => {
  const session = await mongoose.startSession();
  session.startTransaction();

  try {
    const emergency = await EmergencyRequest.findOne({ _id: emergencyId, hospitalId }).session(session);
    if (!emergency) {
      const err = new Error('Emergency request not found');
      err.statusCode = 404;
      throw err;
    }

    if ([EMERGENCY_STATUS.CLOSED, EMERGENCY_STATUS.CANCELLED, EMERGENCY_STATUS.FULFILLED].includes(emergency.status)) {
      const err = new Error('Cannot escalate a closed or cancelled emergency');
      err.statusCode = 400;
      throw err;
    }
    
    if (emergency.alertStatus === EMERGENCY_ALERT_STATUS.IN_PROGRESS) {
      const err = new Error('Emergency already escalated/in-progress');
      err.statusCode = 400;
      throw err;
    }

    emergency.alertStatus = EMERGENCY_ALERT_STATUS.IN_PROGRESS;
    await emergency.save({ session });

    const notificationService = require('./notification.service');
    await notificationService.createNotification({
      userId: emergency.requestedBy,
      type: 'EMERGENCY_ESCALATED',
      title: 'Emergency Escalated',
      message: `Emergency request ${emergency.emergencyCode} has been escalated.`,
      priority: NOTIFICATION_PRIORITY.HIGH,
      relatedEntityType: 'EmergencyRequest',
      relatedEntityId: emergency._id,
      channel: NOTIFICATION_CHANNEL.IN_APP
    }, { session });

    await auditService.createAuditLog({
      action: 'EMERGENCY_REQUEST_ESCALATED',
      actorUserId: staffId,
      entityType: 'EmergencyRequest',
      entityId: emergency._id,
      newValues: { alertStatus: EMERGENCY_ALERT_STATUS.IN_PROGRESS }
    }, { session });

    await session.commitTransaction();
    return emergency;
  } catch (error) {
    await session.abortTransaction();
    throw error;
  } finally {
    session.endSession();
  }
};

exports.updateEmergencyStatus = async (hospitalId, emergencyId, staffId, newStatus) => {
  const session = await mongoose.startSession();
  session.startTransaction();

  try {
    const emergency = await EmergencyRequest.findOne({ _id: emergencyId, hospitalId }).session(session);
    if (!emergency) {
      const err = new Error('Emergency request not found');
      err.statusCode = 404;
      throw err;
    }

    const validTransitions = {
      [EMERGENCY_STATUS.OPEN]: [EMERGENCY_STATUS.MATCHING, EMERGENCY_STATUS.CANCELLED],
      [EMERGENCY_STATUS.MATCHING]: [EMERGENCY_STATUS.PARTIALLY_FULFILLED, EMERGENCY_STATUS.FULFILLED, EMERGENCY_STATUS.CANCELLED],
      [EMERGENCY_STATUS.PARTIALLY_FULFILLED]: [EMERGENCY_STATUS.FULFILLED, EMERGENCY_STATUS.CLOSED, EMERGENCY_STATUS.CANCELLED],
      [EMERGENCY_STATUS.FULFILLED]: [EMERGENCY_STATUS.CLOSED],
      [EMERGENCY_STATUS.CLOSED]: [],
      [EMERGENCY_STATUS.CANCELLED]: []
    };

    if (!validTransitions[emergency.status] || !validTransitions[emergency.status].includes(newStatus)) {
      const err = new Error(`Cannot transition from ${emergency.status} to ${newStatus}`);
      err.statusCode = 400;
      throw err;
    }
    
    const oldStatus = emergency.status;
    emergency.status = newStatus;
    
    if (newStatus === EMERGENCY_STATUS.CANCELLED) {
      emergency.alertStatus = EMERGENCY_ALERT_STATUS.CANCELLED;
      // also cancel blood request if applicable
      await BloodRequest.updateOne(
        { _id: emergency.bloodRequestId, status: { $nin: [REQUEST_STATUS.FULFILLED, REQUEST_STATUS.CANCELLED] } },
        { status: REQUEST_STATUS.CANCELLED },
        { session }
      );
    } else if (newStatus === EMERGENCY_STATUS.CLOSED) {
      emergency.alertStatus = EMERGENCY_ALERT_STATUS.COMPLETED;
    }

    await emergency.save({ session });
    
    let action = 'EMERGENCY_REQUEST_UPDATED';
    if (newStatus === EMERGENCY_STATUS.CANCELLED) action = 'EMERGENCY_REQUEST_CANCELLED';
    if (newStatus === EMERGENCY_STATUS.CLOSED) action = 'EMERGENCY_REQUEST_RESOLVED';
    if (newStatus === EMERGENCY_STATUS.MATCHING) action = 'EMERGENCY_REQUEST_ACKNOWLEDGED';

    await auditService.createAuditLog({
      action,
      actorUserId: staffId,
      entityType: 'EmergencyRequest',
      entityId: emergency._id,
      oldValues: { status: oldStatus },
      newValues: { status: newStatus }
    }, { session });

    await session.commitTransaction();
    return emergency;
  } catch (error) {
    await session.abortTransaction();
    throw error;
  } finally {
    session.endSession();
  }
};

exports.getEmergencyRequests = async (hospitalId, page = 1, limit = 20) => {
  const skip = (page - 1) * limit;
  const items = await EmergencyRequest.find({ hospitalId })
    .populate('patientId', 'patientCode firstName lastName bloodGroup rhFactor')
    .populate('bloodRequestId', 'requestCode status unitsRequested')
    .sort({ createdAt: -1 })
    .skip(skip)
    .limit(limit)
    .lean();
  const total = await EmergencyRequest.countDocuments({ hospitalId });
  return { items, total, page, limit, totalPages: Math.ceil(total / limit) };
};

exports.getEmergencyRequestById = async (hospitalId, emergencyId) => {
  const emergency = await EmergencyRequest.findOne({ _id: emergencyId, hospitalId })
    .populate('patientId', 'patientCode firstName lastName bloodGroup rhFactor gender dateOfBirth ward room')
    .populate('bloodRequestId', 'requestCode status unitsRequested requiredBy')
    .lean();
  if (!emergency) {
    const err = new Error('Emergency request not found');
    err.statusCode = 404;
    throw err;
  }
  return emergency;
};
