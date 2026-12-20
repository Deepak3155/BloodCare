const { DonorScreening, Appointment, Donation, Deferral, Donor } = require('../models');
const { APPOINTMENT_STATUS } = require('../constants');
const auditService = require('./audit.service');

const generateCode = async () => {
  const count = await DonorScreening.countDocuments();
  return `SCR-${new Date().getFullYear()}-${(count + 1).toString().padStart(6, '0')}`;
};

exports.createScreening = async (data, staffId, user = null) => {
  const appointment = await Appointment.findById(data.appointmentId);
  if (!appointment) throw Object.assign(new Error('Appointment not found'), { statusCode: 404 });
  if (appointment.status !== APPOINTMENT_STATUS.CHECKED_IN) {
    throw Object.assign(new Error('Donor must be checked in before screening'), { statusCode: 400 });
  }

  if (user && user.role === 'STAFF') {
    if (!user.branchId || (appointment.branchId && appointment.branchId.toString() !== user.branchId.toString())) {
      throw Object.assign(new Error('Access denied: Staff restricted to assigned branch'), { statusCode: 403 });
    }
    if (!user.bloodBankId || (appointment.bloodBankId && appointment.bloodBankId.toString() !== user.bloodBankId.toString())) {
      throw Object.assign(new Error('Access denied: Staff restricted to assigned blood bank'), { statusCode: 403 });
    }
  }

  if (user && user.role === 'BLOOD_BANK_ADMIN') {
    if (!user.bloodBankId || (appointment.bloodBankId && appointment.bloodBankId.toString() !== user.bloodBankId.toString())) {
      throw Object.assign(new Error('Access denied: Blood bank admin restricted to assigned blood bank'), { statusCode: 403 });
    }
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

exports.recordDecision = async (id, data, staffId, user = null) => {
  const screening = await DonorScreening.findById(id).populate('appointmentId');
  if (!screening) throw Object.assign(new Error('Screening not found'), { statusCode: 404 });

  const appt = screening.appointmentId;
  if (user && user.role === 'STAFF' && appt) {
    if (!user.branchId || (appt.branchId && appt.branchId.toString() !== user.branchId.toString())) {
      throw Object.assign(new Error('Access denied: Staff restricted to assigned branch'), { statusCode: 403 });
    }
    if (!user.bloodBankId || (appt.bloodBankId && appt.bloodBankId.toString() !== user.bloodBankId.toString())) {
      throw Object.assign(new Error('Access denied: Staff restricted to assigned blood bank'), { statusCode: 403 });
    }
  }

  if (user && user.role === 'BLOOD_BANK_ADMIN' && appt) {
    if (!user.bloodBankId || (appt.bloodBankId && appt.bloodBankId.toString() !== user.bloodBankId.toString())) {
      throw Object.assign(new Error('Access denied: Blood bank admin restricted to assigned blood bank'), { statusCode: 403 });
    }
  }

  if (screening.screeningOutcome !== 'PENDING' && screening.screeningOutcome !== 'REQUIRES_REVIEW') {
    throw Object.assign(new Error('Decision already recorded'), { statusCode: 400 });
  }

  screening.screeningOutcome = data.screeningOutcome;
  screening.notes = data.notes;

  if (data.screeningOutcome === 'ELIGIBLE') {
    // Clinical Vitals Enforcement under Indian Guidelines:
    if (screening.vitals) {
      if (screening.vitals.hemoglobin !== undefined && screening.vitals.hemoglobin !== null) {
        if (screening.vitals.hemoglobin < 12.5) {
          throw Object.assign(
            new Error(`Donor cannot be marked clinically eligible: Hemoglobin (${screening.vitals.hemoglobin} g/dL) is below the minimum mandatory threshold of 12.5 g/dL`),
            { statusCode: 400 }
          );
        }
      }
      if (screening.vitals.weight !== undefined && screening.vitals.weight !== null) {
        const isApheresis = appt && appt.appointmentType === 'APHERESIS';
        const minWeight = isApheresis ? 50 : 45;
        if (screening.vitals.weight < minWeight) {
          throw Object.assign(
            new Error(`Donor cannot be marked clinically eligible: Donor weight (${screening.vitals.weight} kg) is below the mandatory minimum of ${minWeight} kg for ${isApheresis ? 'apheresis' : 'blood'} donation`),
            { statusCode: 400 }
          );
        }
      }
    }

    // Generate draft Donation
    const donationCount = await Donation.countDocuments();
    const donationCode = `DON-${new Date().getFullYear()}-${(donationCount + 1).toString().padStart(6, '0')}`;
    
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