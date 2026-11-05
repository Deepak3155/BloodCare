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
  'services/appointment.service.js': `
const { Appointment, Donor, BloodBankBranch } = require('../models');
const { APPOINTMENT_STATUS } = require('../constants');
const auditService = require('./audit.service');

const generateCode = async () => {
  const count = await Appointment.countDocuments();
  return \`APT-\${new Date().getFullYear()}-\${(count + 1).toString().padStart(6, '0')}\`;
};

exports.createAppointment = async (userId, data) => {
  const donor = await Donor.findOne({ userId });
  if (!donor) throw Object.assign(new Error('Donor not found'), { statusCode: 404 });
  if (donor.donorStatus === 'SUSPENDED') throw Object.assign(new Error('Account suspended'), { statusCode: 403 });

  // Overlap check
  const overlapping = await Appointment.findOne({
    donorId: donor._id,
    appointmentDate: new Date(data.appointmentDate),
    status: { $in: [APPOINTMENT_STATUS.BOOKED, APPOINTMENT_STATUS.CONFIRMED] }
  });
  if (overlapping) throw Object.assign(new Error('You already have an appointment on this date'), { statusCode: 400 });

  const branch = await BloodBankBranch.findById(data.branchId);
  if (!branch) throw Object.assign(new Error('Branch not found'), { statusCode: 400 });

  const appointment = await Appointment.create({
    appointmentCode: await generateCode(),
    donorId: donor._id,
    bloodBankId: branch.bloodBankId,
    branchId: branch._id,
    campId: data.campId,
    appointmentDate: data.appointmentDate,
    startTime: data.startTime,
    endTime: data.endTime,
    appointmentType: data.appointmentType || 'WHOLE_BLOOD'
  });

  await auditService.createAuditLog({
    actorUserId: userId,
    action: 'APPOINTMENT_CREATED',
    entityType: 'Appointment',
    entityId: appointment._id
  });

  return appointment;
};

exports.getMyAppointments = async (userId) => {
  const donor = await Donor.findOne({ userId });
  return Appointment.find({ donorId: donor._id }).populate('branchId', 'name').sort('-appointmentDate').lean();
};

exports.updateStatus = async (appointmentId, newStatus, actorId, reason) => {
  const appointment = await Appointment.findById(appointmentId);
  if (!appointment) throw Object.assign(new Error('Appointment not found'), { statusCode: 404 });

  const validTransitions = {
    [APPOINTMENT_STATUS.BOOKED]: [APPOINTMENT_STATUS.CONFIRMED, APPOINTMENT_STATUS.CANCELLED],
    [APPOINTMENT_STATUS.CONFIRMED]: [APPOINTMENT_STATUS.CHECKED_IN, APPOINTMENT_STATUS.NO_SHOW, APPOINTMENT_STATUS.CANCELLED],
    [APPOINTMENT_STATUS.CHECKED_IN]: [APPOINTMENT_STATUS.COMPLETED]
  };

  const allowedNext = validTransitions[appointment.status] || [];
  if (!allowedNext.includes(newStatus)) {
    throw Object.assign(new Error(\`Cannot transition appointment from \${appointment.status} to \${newStatus}\`), { statusCode: 400 });
  }

  appointment.status = newStatus;
  if (newStatus === APPOINTMENT_STATUS.CHECKED_IN) {
    appointment.checkedInAt = new Date();
  } else if (newStatus === APPOINTMENT_STATUS.CANCELLED) {
    appointment.cancelledAt = new Date();
    appointment.cancellationReason = reason;
  }

  await appointment.save();

  await auditService.createAuditLog({
    actorUserId: actorId,
    action: \`APPOINTMENT_\${newStatus}\`,
    entityType: 'Appointment',
    entityId: appointment._id
  });

  return appointment;
};

exports.listAppointments = async (filters, page = 1, limit = 20) => {
  const query = {};
  if (filters.branchId) query.branchId = filters.branchId;
  if (filters.status) query.status = filters.status;
  if (filters.date) {
    const d = new Date(filters.date);
    query.appointmentDate = { $gte: new Date(d.setHours(0,0,0,0)), $lte: new Date(d.setHours(23,59,59,999)) };
  }

  const skip = (page - 1) * limit;
  const items = await Appointment.find(query)
    .populate({ path: 'donorId', populate: { path: 'userId', select: 'firstName lastName email' } })
    .populate('branchId', 'name')
    .skip(skip)
    .limit(limit)
    .sort('appointmentDate startTime')
    .lean();
    
  const total = await Appointment.countDocuments(query);
  return { items, pagination: { page, limit, total, pages: Math.ceil(total/limit) } };
};
`,
  'services/screening.service.js': `
const { DonorScreening, Appointment, Donation, Deferral, Donor } = require('../models');
const { APPOINTMENT_STATUS } = require('../constants');
const auditService = require('./audit.service');

const generateCode = async () => {
  const count = await DonorScreening.countDocuments();
  return \`SCR-\${new Date().getFullYear()}-\${(count + 1).toString().padStart(6, '0')}\`;
};

exports.createScreening = async (data, staffId) => {
  const appointment = await Appointment.findById(data.appointmentId);
  if (!appointment) throw Object.assign(new Error('Appointment not found'), { statusCode: 404 });
  if (appointment.status !== APPOINTMENT_STATUS.CHECKED_IN) {
    throw Object.assign(new Error('Donor must be checked in before screening'), { statusCode: 400 });
  }

  const existing = await DonorScreening.findOne({ appointmentId: appointment._id });
  if (existing) throw Object.assign(new Error('Screening already exists for this appointment'), { statusCode: 400 });

  const screening = await DonorScreening.create({
    screeningCode: await generateCode(),
    donorId: appointment.donorId,
    appointmentId: appointment._id,
    conductedBy: staffId,
    vitals: data.vitals,
    responses: data.responses || []
  });

  await auditService.createAuditLog({
    actorUserId: staffId, action: 'SCREENING_CREATED', entityType: 'DonorScreening', entityId: screening._id
  });

  return screening;
};

exports.recordDecision = async (id, data, staffId) => {
  const screening = await DonorScreening.findById(id).populate('appointmentId');
  if (!screening) throw Object.assign(new Error('Screening not found'), { statusCode: 404 });
  if (screening.screeningOutcome !== 'PENDING' && screening.screeningOutcome !== 'REQUIRES_REVIEW') {
    throw Object.assign(new Error('Decision already recorded'), { statusCode: 400 });
  }

  screening.screeningOutcome = data.screeningOutcome;
  screening.notes = data.notes;

  if (data.screeningOutcome === 'ELIGIBLE') {
    // Generate draft Donation
    const donationCount = await Donation.countDocuments();
    const donationCode = \`DON-\${new Date().getFullYear()}-\${(donationCount + 1).toString().padStart(6, '0')}\`;
    
    const donation = await Donation.create({
      donationCode,
      donorId: screening.donorId,
      bloodBankId: screening.appointmentId.bloodBankId,
      branchId: screening.appointmentId.branchId,
      appointmentId: screening.appointmentId._id,
      donationType: screening.appointmentId.appointmentType,
      donationDate: new Date(),
      donorScreeningId: screening._id,
      eligibilityStatus: 'ELIGIBLE',
      collectionStatus: 'SCHEDULED'
    });
    screening.donationId = donation._id;

  } else if (data.screeningOutcome === 'DEFERRED') {
    const deferral = await Deferral.create({
      donorId: screening.donorId,
      createdBy: staffId,
      ...data.deferralData
    });
    screening.deferralId = deferral._id;
    await Donor.findByIdAndUpdate(screening.donorId, { donorStatus: 'DEFERRED' });
  }

  await screening.save();

  await auditService.createAuditLog({
    actorUserId: staffId, action: 'SCREENING_DECISION_RECORDED', entityType: 'DonorScreening', entityId: screening._id
  });

  return screening;
};
`,
  'services/donation.service.js': `
const mongoose = require('mongoose');
const { Donation, BloodUnit, InventoryTransaction, Appointment, Donor } = require('../models');
const { COLLECTION_STATUS, BLOOD_UNIT_STATUS, QUALITY_STATUS, APPOINTMENT_STATUS, TRANSACTION_TYPES } = require('../constants');
const auditService = require('./audit.service');

const generateUnitCode = async (session) => {
  const count = await BloodUnit.countDocuments({}, { session });
  return \`BCU-\${new Date().getFullYear()}-\${(count + 1).toString().padStart(6, '0')}\`;
};

const generateTxCode = async (session) => {
  const count = await InventoryTransaction.countDocuments({}, { session });
  return \`TX-\${new Date().getFullYear()}-\${(count + 1).toString().padStart(8, '0')}\`;
};

exports.completeCollection = async (donationId, data, staffId) => {
  const session = await mongoose.startSession();
  session.startTransaction();

  try {
    const donation = await Donation.findById(donationId).session(session);
    if (!donation) throw Object.assign(new Error('Donation not found'), { statusCode: 404 });
    if (donation.collectionStatus === COLLECTION_STATUS.COLLECTED) {
      throw Object.assign(new Error('Donation collection already completed'), { statusCode: 400 }); // Idempotency check
    }
    
    const donor = await Donor.findById(donation.donorId).session(session);

    // Update Donation
    donation.collectionStatus = COLLECTION_STATUS.COLLECTED;
    donation.collectionVolume = data.collectionVolume;
    donation.collectionUnit = data.collectionUnit;
    donation.startTime = data.collectionStartTime;
    donation.endTime = data.collectionEndTime;
    donation.collectedBy = staffId;
    donation.notes = data.notes;
    await donation.save({ session });

    // Mark Appointment Completed
    if (donation.appointmentId) {
      await Appointment.findByIdAndUpdate(donation.appointmentId, { status: APPOINTMENT_STATUS.COMPLETED }, { session });
    }

    // Determine expiry (e.g., 35 days for Whole Blood)
    const expiry = new Date(data.collectionEndTime);
    expiry.setDate(expiry.getDate() + 35); // Simplified rule for Phase 5

    // Create Blood Unit
    const unitCode = await generateUnitCode(session);
    const bloodUnit = await BloodUnit.create([{
      unitCode,
      donationId: donation._id,
      donorId: donation.donorId,
      bloodBankId: donation.bloodBankId,
      branchId: donation.branchId,
      bloodGroup: donor.bloodGroup || 'O_POSITIVE', // fallback, actual laboratory resolution in phase 6
      rhFactor: donor.rhFactor || 'POSITIVE',
      collectionDate: data.collectionEndTime,
      collectionTime: data.collectionEndTime,
      volume: data.collectionVolume,
      volumeUnit: data.collectionUnit,
      expiryDate: expiry,
      status: BLOOD_UNIT_STATUS.QUARANTINED,
      qualityStatus: QUALITY_STATUS.PENDING,
      currentOwnerType: 'BLOOD_BANK',
      currentOwnerId: donation.bloodBankId
    }], { session });

    // Create Inventory Transaction
    await InventoryTransaction.create([{
      transactionCode: await generateTxCode(session),
      bloodUnitId: bloodUnit[0]._id,
      bloodBankId: donation.bloodBankId,
      branchId: donation.branchId,
      transactionType: TRANSACTION_TYPES.COLLECTED,
      newStatus: BLOOD_UNIT_STATUS.QUARANTINED,
      performedBy: staffId,
      referenceType: 'DONATION',
      referenceId: donation._id
    }], { session });

    // Update Donor Counters
    donor.totalDonations += 1;
    donor.lastDonationDate = data.collectionEndTime;
    // Next eligible date calculation (56 days)
    const nextEligible = new Date(data.collectionEndTime);
    nextEligible.setDate(nextEligible.getDate() + 56);
    donor.nextEligibleDate = nextEligible;
    await donor.save({ session });

    await auditService.createAuditLog({
      actorUserId: staffId, action: 'DONATION_COLLECTION_COMPLETED', entityType: 'Donation', entityId: donation._id
    }, { session });

    await session.commitTransaction();
    session.endSession();

    return { donation, bloodUnit: bloodUnit[0] };
  } catch (error) {
    await session.abortTransaction();
    session.endSession();
    throw error;
  }
};
`
};

writeFiles(srcDir, files);
console.log('Backend Services for Appointments and Donation generated.');
