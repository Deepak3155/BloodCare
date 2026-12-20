const mongoose = require('mongoose');
const { Appointment, Donor, BloodBankBranch, DonationCamp } = require('../models');
const { APPOINTMENT_STATUS, CAMP_STATUS } = require('../constants');
const auditService = require('./audit.service');
const { generateCode } = require('./sequence.service');
const eligibilityService = require('./donorEligibility.service');

exports.createAppointment = async (userId, data) => {
  const donor = await Donor.findOne({ userId });
  if (!donor) throw Object.assign(new Error('Donor not found'), { statusCode: 404 });
  if (donor.donorStatus === 'SUSPENDED') throw Object.assign(new Error('Account suspended'), { statusCode: 403 });

  // Eligibility and deferral interval validation
  const eligibility = await eligibilityService.evaluateDonorEligibility(donor);
  if (!eligibility.eligible) {
    const appDate = new Date(data.appointmentDate);
    if (!eligibility.nextEligibleDate || appDate < new Date(eligibility.nextEligibleDate)) {
      throw Object.assign(
        new Error(`Donor is not eligible to book appointment: ${eligibility.reason}`),
        { statusCode: 400 }
      );
    }
  }

  // Overlap check
  const overlapping = await Appointment.findOne({
    donorId: donor._id,
    appointmentDate: new Date(data.appointmentDate),
    status: { $in: [APPOINTMENT_STATUS.BOOKED, APPOINTMENT_STATUS.CONFIRMED] }
  });
  if (overlapping) throw Object.assign(new Error('You already have an appointment on this date'), { statusCode: 400 });

  const branch = await BloodBankBranch.findById(data.branchId);
  if (!branch) throw Object.assign(new Error('Branch not found'), { statusCode: 400 });

  const session = await mongoose.startSession();
  session.startTransaction();

  try {
    let camp = null;
    if (data.campId) {
      camp = await DonationCamp.findOneAndUpdate(
        { 
          _id: data.campId, 
          status: { $in: [CAMP_STATUS.UPCOMING, CAMP_STATUS.ACTIVE] },
          $expr: { 
            $or: [
              { $not: ["$registrationLimit"] },
              { $lt: ["$bookedCount", "$registrationLimit"] }
            ]
          }
        },
        { $inc: { bookedCount: 1 } },
        { new: true, session }
      );

      if (!camp) {
        // Find if it failed because it doesn't exist, inactive, or full
        const existingCamp = await DonationCamp.findById(data.campId).session(session);
        if (!existingCamp || ![CAMP_STATUS.UPCOMING, CAMP_STATUS.ACTIVE].includes(existingCamp.status)) {
          throw Object.assign(new Error('Camp is not available for booking'), { statusCode: 400 });
        }
        throw Object.assign(new Error('Camp capacity reached'), { statusCode: 400 });
      }

      // Check date bounds
      const appDate = new Date(data.appointmentDate);
      if (appDate < new Date(camp.startDate) || (camp.endDate && appDate > new Date(camp.endDate))) {
        throw Object.assign(new Error('Appointment date outside camp window'), { statusCode: 400 });
      }
    }

    const appCode = await generateCode('APT', 'Appointment', 6);

    const [appointment] = await Appointment.create([{
      appointmentCode: appCode,
      donorId: donor._id,
      bloodBankId: branch.bloodBankId,
      branchId: branch._id,
      campId: data.campId,
      appointmentDate: data.appointmentDate,
      startTime: data.startTime,
      endTime: data.endTime,
      appointmentType: data.appointmentType || 'WHOLE_BLOOD'
    }], { session });

    await auditService.createAuditLog({
      actorUserId: userId,
      action: data.campId ? 'CAMP_APPOINTMENT_BOOKED' : 'APPOINTMENT_CREATED',
      entityType: 'Appointment',
      entityId: appointment._id
    }, { session });

    await session.commitTransaction();
    return appointment;
  } catch (error) {
    await session.abortTransaction();
    throw error;
  } finally {
    session.endSession();
  }
};

exports.getMyAppointments = async (userId) => {
  const donor = await Donor.findOne({ userId });
  return Appointment.find({ donorId: donor._id }).populate('branchId', 'name').sort('-appointmentDate').lean();
};

exports.updateStatus = async (appointmentId, newStatus, actorId, reason, user = null) => {
  const session = await mongoose.startSession();
  session.startTransaction();

  try {
    const appointment = await Appointment.findById(appointmentId).session(session);
    if (!appointment) throw Object.assign(new Error('Appointment not found'), { statusCode: 404 });

    // Authorization checks
    if (user) {
      if (user.role === 'DONOR') {
        const donor = await Donor.findOne({ userId: user.sub || user._id }).session(session);
        if (!donor || appointment.donorId.toString() !== donor._id.toString()) {
          throw Object.assign(new Error('Access denied: Cannot modify another donor\'s appointment'), { statusCode: 403 });
        }
        if (newStatus !== APPOINTMENT_STATUS.CANCELLED) {
          throw Object.assign(new Error('Access denied: Donors can only cancel appointments'), { statusCode: 403 });
        }
      } else if (user.role === 'STAFF') {
        if (!user.branchId || (appointment.branchId && appointment.branchId.toString() !== user.branchId.toString())) {
          throw Object.assign(new Error('Access denied: Staff restricted to assigned branch'), { statusCode: 403 });
        }
        if (!user.bloodBankId || (appointment.bloodBankId && appointment.bloodBankId.toString() !== user.bloodBankId.toString())) {
          throw Object.assign(new Error('Access denied: Staff restricted to assigned blood bank'), { statusCode: 403 });
        }
      } else if (user.role === 'BLOOD_BANK_ADMIN') {
        if (!user.bloodBankId || (appointment.bloodBankId && appointment.bloodBankId.toString() !== user.bloodBankId.toString())) {
          throw Object.assign(new Error('Access denied: Blood bank admin restricted to assigned blood bank'), { statusCode: 403 });
        }
      }
    }

    const validTransitions = {
      [APPOINTMENT_STATUS.BOOKED]: [APPOINTMENT_STATUS.CONFIRMED, APPOINTMENT_STATUS.CANCELLED],
      [APPOINTMENT_STATUS.CONFIRMED]: [APPOINTMENT_STATUS.CHECKED_IN, APPOINTMENT_STATUS.NO_SHOW, APPOINTMENT_STATUS.CANCELLED],
      [APPOINTMENT_STATUS.CHECKED_IN]: [APPOINTMENT_STATUS.COMPLETED]
    };

    const allowedNext = validTransitions[appointment.status] || [];
    if (!allowedNext.includes(newStatus)) {
      throw Object.assign(new Error(`Cannot transition appointment from ${appointment.status} to ${newStatus}`), { statusCode: 400 });
    }

    appointment.status = newStatus;
    if (newStatus === APPOINTMENT_STATUS.CHECKED_IN) {
      appointment.checkedInAt = new Date();
    } else if (newStatus === APPOINTMENT_STATUS.CANCELLED) {
      appointment.cancelledAt = new Date();
      appointment.cancellationReason = reason;

      // Release camp capacity if applicable
      if (appointment.campId) {
        await DonationCamp.updateOne(
          { _id: appointment.campId, bookedCount: { $gt: 0 } },
          { $inc: { bookedCount: -1 } },
          { session }
        );
      }
    }

    await appointment.save({ session });

    await auditService.createAuditLog({
      actorUserId: actorId,
      action: `APPOINTMENT_${newStatus}`,
      entityType: 'Appointment',
      entityId: appointment._id
    }, { session });

    await session.commitTransaction();
    return appointment;
  } catch (error) {
    await session.abortTransaction();
    throw error;
  } finally {
    session.endSession();
  }
};

exports.listAppointments = async (filters, page = 1, limit = 20, user = null) => {
  const query = {};
  if (filters.branchId) query.branchId = filters.branchId;
  if (filters.status) query.status = filters.status;
  if (filters.date) {
    const d = new Date(filters.date);
    query.appointmentDate = { $gte: new Date(d.setHours(0,0,0,0)), $lte: new Date(d.setHours(23,59,59,999)) };
  }

  // Tenant Scoping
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
    } else if (user.role === 'DONOR') {
      const donor = await Donor.findOne({ userId: user.sub || user._id });
      query.donorId = donor ? donor._id : new mongoose.Types.ObjectId();
    }
  }

  const skip = (page - 1) * limit;
  const items = await Appointment.find(query)
    .populate({ path: 'donorId', populate: { path: 'userId', select: 'firstName lastName email' } })
    .populate('branchId', 'name')
    .skip(skip)
    .limit(limit)
    .sort('appointmentDate startTime')
    .lean();
    
  // Donor Privacy Masking: If caller is not operationally authorized (e.g. SUPER_ADMIN without operational workflow), mask email
  const isOperationallyAuthorized = Boolean(user && user.isOperationallyAuthorized);
  if (user && user.role === 'SUPER_ADMIN' && !isOperationallyAuthorized) {
    items.forEach(item => {
      if (item.donorId?.userId?.email) {
        item.donorId.userId.email = item.donorId.userId.email.replace(/(^.{2})(.*)(?=@)/, (_, a, b) => a + '*'.repeat(Math.max(b.length, 3)));
      }
    });
  }

  const total = await Appointment.countDocuments(query);
  return { items, pagination: { page, limit, total, pages: Math.ceil(total/limit) } };
};
