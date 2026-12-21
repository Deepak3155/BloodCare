const mongoose = require('mongoose');
const { User, Hospital } = require('../models');
const { USER_ROLES, USER_STATUS, VERIFICATION_STATUS } = require('../constants');
const { hashPassword } = require('../utils/password');
const auditService = require('./audit.service');

exports.registerHospital = async (data) => {
  const { 
    firstName, lastName, email, phone, password,
    hospitalCode, legalName, registrationNumber, address, city, state, country, postalCode 
  } = data;

  const existingUser = await User.findOne({ email });
  if (existingUser) {
    const error = new Error('Email already in use');
    error.statusCode = 409;
    throw error;
  }
  
  const existingHospital = await Hospital.findOne({ 
    $or: [{ hospitalCode }, { registrationNumber }] 
  });
  if (existingHospital) {
    const error = new Error('Hospital code or registration number already in use');
    error.statusCode = 409;
    throw error;
  }

  const hashedPassword = await hashPassword(password);
  
  const session = await mongoose.startSession();
  session.startTransaction();

  try {
    const users = await User.create([{
      firstName,
      lastName,
      email,
      phone,
      passwordHash: hashedPassword,
      role: USER_ROLES.HOSPITAL,
      status: USER_STATUS.PENDING_VERIFICATION
    }], { session });
    
    const user = users[0];

    const hospitals = await Hospital.create([{
      userId: user._id,
      hospitalCode,
      legalName,
      registrationNumber,
      address,
      city,
      state,
      country,
      postalCode,
      latitude: data.latitude,
      longitude: data.longitude,
      phone,
      email,
      verificationStatus: VERIFICATION_STATUS.PENDING,
      status: 'ACTIVE'
    }], { session });

    const hospital = hospitals[0];

    await auditService.createAuditLog({
      action: 'HOSPITAL_REGISTERED',
      actorUserId: user._id,
      entityType: 'Hospital',
      entityId: hospital._id,
      newValues: { hospitalCode, registrationNumber }
    }, { session });

    await session.commitTransaction();
    
    user.passwordHash = undefined;
    return { user, hospital };
  } catch (error) {
    await session.abortTransaction();
    throw error;
  } finally {
    session.endSession();
  }
};

exports.createHospital = async (data, userContext) => {
  let scopedBloodBankId = data.bloodBankId || undefined;

  if (userContext?.role === USER_ROLES.BLOOD_BANK_ADMIN) {
    if (!userContext.bloodBankId) {
      const error = new Error('Blood Bank Admin is not assigned to a blood bank');
      error.statusCode = 403;
      throw error;
    }
    if (data.bloodBankId && String(data.bloodBankId) !== String(userContext.bloodBankId)) {
      const error = new Error('Not authorized to create a hospital for another blood bank');
      error.statusCode = 403;
      throw error;
    }
    scopedBloodBankId = userContext.bloodBankId;
  }

  const hospitalCode = data.hospitalCode.trim().toUpperCase();
  const registrationNumber = data.registrationNumber.trim();

  const existingHospital = await Hospital.findOne({
    $or: [{ hospitalCode }, { registrationNumber }]
  });
  if (existingHospital) {
    const error = new Error('Hospital code or registration number already in use');
    error.statusCode = 409;
    throw error;
  }

  const hospital = await Hospital.create({
    legalName: data.legalName.trim(),
    displayName: data.displayName || undefined,
    hospitalCode,
    registrationNumber,
    licenseNumber: data.licenseNumber || undefined,
    authorizedContact: data.authorizedContact || undefined,
    email: data.email.trim().toLowerCase(),
    phone: data.phone.trim(),
    emergencyPhone: data.emergencyPhone || undefined,
    website: data.website || undefined,
    emergencyDepartment: Boolean(data.emergencyDepartment),
    address: data.address.trim(),
    city: data.city.trim(),
    state: data.state.trim(),
    country: (data.country || 'India').trim(),
    postalCode: data.postalCode.trim(),
    latitude: data.latitude ?? undefined,
    longitude: data.longitude ?? undefined,
    status: data.status || 'ACTIVE',
    bloodBankId: scopedBloodBankId,
    verificationStatus: VERIFICATION_STATUS.PENDING
  });

  await auditService.createAuditLog({
    action: 'HOSPITAL_CREATED',
    actorUserId: userContext.sub,
    entityType: 'Hospital',
    entityId: hospital._id,
    newValues: {
      hospitalCode,
      registrationNumber,
      legalName: hospital.legalName,
      bloodBankId: scopedBloodBankId || null,
      verificationStatus: VERIFICATION_STATUS.PENDING
    }
  });

  return hospital;
};

exports.verifyHospital = async (hospitalId, verificationData, userContext) => {
  const { status, notes, rejectionReason } = verificationData; // status can be VERIFIED, REJECTED
  
  if (status === VERIFICATION_STATUS.REJECTED) {
    const reason = (rejectionReason || notes || '').trim();
    if (!reason || reason.length < 3) {
      const err = new Error('Rejection reason is required and must be at least 3 characters');
      err.statusCode = 400;
      throw err;
    }
  }

  const session = await mongoose.startSession();
  session.startTransaction();

  try {
    const hospital = await Hospital.findById(hospitalId).session(session);
    if (!hospital) {
      const err = new Error('Hospital not found');
      err.statusCode = 404;
      throw err;
    }

    if (hospital.verificationStatus === status) {
      const err = new Error('Hospital is already in this verification state');
      err.statusCode = 400;
      throw err;
    }

    hospital.verificationStatus = status;
    hospital.verifiedBy = userContext.sub;
    hospital.verifiedAt = new Date();
    hospital.verificationNotes = notes || '';
    if (status === VERIFICATION_STATUS.REJECTED) {
      hospital.rejectionReason = (rejectionReason || notes || '').trim();
    }
    await hospital.save({ session });

    let newStatus = USER_STATUS.ACTIVE;
    if (status === VERIFICATION_STATUS.REJECTED) newStatus = USER_STATUS.REJECTED;
    if (status === VERIFICATION_STATUS.SUSPENDED) newStatus = USER_STATUS.SUSPENDED;

    if (hospital.userId) {
      await User.findByIdAndUpdate(
        hospital.userId,
        { status: newStatus },
        { session }
      );
    }

    await auditService.createAuditLog({
      action: 'HOSPITAL_VERIFIED',
      actorUserId: userContext.sub,
      entityType: 'Hospital',
      entityId: hospital._id,
      newValues: { 
        verificationStatus: status, 
        notes, 
        rejectionReason: hospital.rejectionReason 
      }
    }, { session });

    await session.commitTransaction();
    return hospital;
  } catch (error) {
    await session.abortTransaction();
    throw error;
  } finally {
    session.endSession();
  }
};

exports.getHospitalProfile = async (userId) => {
  const hospital = await Hospital.findOne({ userId });
  if (!hospital) {
    const err = new Error('Hospital profile not found');
    err.statusCode = 404;
    throw err;
  }
  return hospital;
};

exports.updateHospitalProfile = async (userId, data) => {
  const hospital = await Hospital.findOne({ userId });
  if (!hospital) {
    const err = new Error('Hospital profile not found');
    err.statusCode = 404;
    throw err;
  }

  // Object.assign directly modifies the document
  Object.assign(hospital, data);
  await hospital.save();
  return hospital;
};

exports.listHospitals = async (query = {}, page = 1, limit = 20) => {
  const skip = (page - 1) * limit;
  const filter = { ...query };
  const items = await Hospital.find(filter)
    .populate('userId', 'firstName lastName email status')
    .sort({ createdAt: -1 })
    .skip(skip)
    .limit(limit)
    .lean();
  const total = await Hospital.countDocuments(filter);
  return { items, pagination: { total, page, limit, pages: Math.ceil(total / limit) } };
};

exports.getHospitalById = async (id) => {
  const hospital = await Hospital.findById(id).populate('userId', 'firstName lastName email status');
  if (!hospital) {
    const err = new Error('Hospital not found');
    err.statusCode = 404;
    throw err;
  }
  return hospital;
};
