const { User, Donor, Hospital } = require('../models');
const { USER_ROLES, USER_STATUS, DONOR_STATUS } = require('../constants');
const { hashPassword, comparePassword } = require('../utils/password');

exports.registerUser = async (data) => {
  const { firstName, lastName, email, phone, password, role } = data;
  
  const existingUser = await User.findOne({ email });
  if (existingUser) {
    const error = new Error('Email already in use');
    error.statusCode = 409;
    throw error;
  }

  const hashedPassword = await hashPassword(password);
  
  // Force safe role for public registration
  const safeRole = role === USER_ROLES.HOSPITAL ? USER_ROLES.HOSPITAL : USER_ROLES.DONOR;
  const initialStatus = safeRole === USER_ROLES.HOSPITAL ? USER_STATUS.PENDING_VERIFICATION : USER_STATUS.ACTIVE;

  const user = await User.create({
    firstName,
    lastName,
    email,
    phone,
    passwordHash: hashedPassword,
    role: safeRole,
    status: initialStatus
  });

  if (safeRole === USER_ROLES.DONOR) {
    // Attempt to create donor, ignoring errors if it fails (can be completed later)
    try {
      await Donor.create({
        userId: user._id,
        donorCode: 'DON-' + Date.now(),
        dateOfBirth: new Date(), // placeholder
        gender: 'OTHER', // placeholder
        city: 'Unknown',
        state: 'Unknown',
        postalCode: 'Unknown',
        donorConsent: true,
        privacyConsent: true,
        donorStatus: DONOR_STATUS.ACTIVE
      });
    } catch (e) {
      console.error('Failed to create Donor profile:', e.message);
    }
  }

  user.passwordHash = undefined;
  return user;
};

exports.validateUserForLogin = async (email, password) => {
  const user = await User.findOne({ email }).select('+passwordHash');
  if (!user) {
    return null;
  }

  if (user.deletedAt || user.status === USER_STATUS.DELETED) {
    const error = new Error('Account deleted.');
    error.statusCode = 403;
    throw error;
  }

  if (user.status === USER_STATUS.SUSPENDED) {
    const error = new Error('Account suspended.');
    error.statusCode = 403;
    throw error;
  }

  const isMatch = await comparePassword(password, user.passwordHash);
  if (!isMatch) {
    return null;
  }

  user.lastLoginAt = new Date();
  await user.save();
  
  return user;
};