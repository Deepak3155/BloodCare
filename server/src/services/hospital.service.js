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

exports.verifyHospital = async (hospitalId, verificationData, userContext) => {
  const { status, notes } = verificationData; // status can be VERIFIED, REJECTED
  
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
    await hospital.save({ session });

    let newStatus = USER_STATUS.ACTIVE;
    if (status === VERIFICATION_STATUS.REJECTED) newStatus = USER_STATUS.REJECTED;
    if (status === VERIFICATION_STATUS.SUSPENDED) newStatus = USER_STATUS.SUSPENDED;

    await User.findByIdAndUpdate(
      hospital.userId,
      { status: newStatus },
      { session }
    );

    await auditService.createAuditLog({
      action: 'HOSPITAL_VERIFIED',
      actorUserId: userContext.sub,
      entityType: 'Hospital',
      entityId: hospital._id,
      newValues: { verificationStatus: status, notes }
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

exports.listHospitals = async () => {
  return await Hospital.find().populate('userId', 'firstName lastName email status');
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
