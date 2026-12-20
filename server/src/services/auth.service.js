const { User, Donor } = require('../models');
const { USER_ROLES, USER_STATUS, DONOR_STATUS, BLOOD_GROUPS } = require('../constants');
const { hashPassword, comparePassword } = require('../utils/password');

/**
 * Normalizes phone numbers by stripping non-digit characters and standardizing length.
 */
const normalizePhone = (phone) => {
  if (!phone || typeof phone !== 'string') return '';
  const digits = phone.replace(/\D/g, '');
  // If standard 10 digit Indian number without prefix, return it.
  // If prefixed with 91 or 0 and has 12 or 11 digits, strip prefix.
  if (digits.length === 12 && digits.startsWith('91')) {
    return digits.slice(2);
  }
  if (digits.length === 11 && digits.startsWith('0')) {
    return digits.slice(1);
  }
  return digits;
};

exports.normalizePhone = normalizePhone;

exports.registerUser = async (data) => {
  const { firstName, lastName, email, phone, password, role, dateOfBirth, bloodGroup } = data;
  
  const normalizedEmail = (email || '').toLowerCase().trim();

  if (!normalizedEmail) {
    const error = new Error('Email is required');
    error.statusCode = 400;
    throw error;
  }

  // Pre-check for duplicate email
  const existingUser = await User.findOne({ email: normalizedEmail });
  if (existingUser) {
    const error = new Error('Email already in use');
    error.statusCode = 409;
    throw error;
  }

  // Normalize and validate phone if provided
  let normalizedPhone;
  if (phone !== undefined && phone !== null && phone !== '') {
    if (typeof phone !== 'string') {
      const error = new Error('Invalid phone number format');
      error.statusCode = 400;
      throw error;
    }
    const cleanDigits = normalizePhone(phone);
    if (cleanDigits.length !== 10) {
      const error = new Error('Invalid phone number format or length. Standard mobile numbers must be 10 digits.');
      error.statusCode = 400;
      throw error;
    }
    normalizedPhone = cleanDigits;

    // Pre-check for duplicate phone
    const existingPhone = await User.findOne({ phone: normalizedPhone });
    if (existingPhone) {
      const error = new Error('Phone number already registered with an existing account');
      error.statusCode = 409;
      throw error;
    }
  }

  const hashedPassword = await hashPassword(password);
  
  // Force safe role for public registration
  const safeRole = role === USER_ROLES.HOSPITAL ? USER_ROLES.HOSPITAL : USER_ROLES.DONOR;
  const initialStatus = safeRole === USER_ROLES.HOSPITAL ? USER_STATUS.PENDING_VERIFICATION : USER_STATUS.ACTIVE;

  try {
    const userData = {
      firstName: firstName?.trim(),
      lastName: lastName?.trim(),
      email: normalizedEmail,
      passwordHash: hashedPassword,
      role: safeRole,
      status: initialStatus
    };
    if (normalizedPhone) {
      userData.phone = normalizedPhone;
    }

    const user = await User.create(userData);

    if (safeRole === USER_ROLES.DONOR) {
      try {
        const parsedDob = dateOfBirth ? new Date(dateOfBirth) : null;
        const validDob = (parsedDob && !isNaN(parsedDob.getTime())) ? parsedDob : new Date();

        const donorPayload = {
          userId: user._id,
          donorCode: 'DON-' + Date.now(),
          dateOfBirth: validDob,
          gender: 'OTHER', // placeholder
          city: (data.city && data.city.trim()) || 'Unknown',
          state: (data.state && data.state.trim()) || 'Unknown',
          postalCode: (data.postalCode && data.postalCode.trim()) || 'Unknown',
          donorConsent: true,
          privacyConsent: true,
          donorStatus: DONOR_STATUS.ACTIVE
        };

        if (data.latitude !== undefined && data.latitude !== null && !isNaN(Number(data.latitude))) {
          donorPayload.latitude = Number(data.latitude);
        }
        if (data.longitude !== undefined && data.longitude !== null && !isNaN(Number(data.longitude))) {
          donorPayload.longitude = Number(data.longitude);
        }

        if (bloodGroup && Object.values(BLOOD_GROUPS).includes(bloodGroup)) {
          donorPayload.bloodGroup = bloodGroup;
          donorPayload.bloodGroupVerified = false;
        }

        await Donor.create(donorPayload);
      } catch (e) {
        console.error('Failed to create Donor profile:', e.message);
      }
    }

    user.passwordHash = undefined;
    return user;
  } catch (error) {
    // Catch database-level unique index race condition
    if (error.code === 11000) {
      const field = Object.keys(error.keyPattern || {})[0] || 'field';
      const msg = field === 'phone' 
        ? 'Phone number already registered with an existing account'
        : 'Email already in use';
      const err = new Error(msg);
      err.statusCode = 409;
      throw err;
    }
    throw error;
  }
};

exports.validateUserForLogin = async (email, password) => {
  const normalizedEmail = (email || '').toLowerCase().trim();
  const user = await User.findOne({ email: normalizedEmail }).select('+passwordHash');
  if (!user) {
    return null;
  }

  const isMatch = await comparePassword(password, user.passwordHash);
  if (!isMatch) {
    return null;
  }

  user.passwordHash = undefined;
  return user;
};

exports.changePassword = async (userId, currentPassword, newPassword) => {
  const user = await User.findById(userId).select('+passwordHash');
  if (!user) {
    const error = new Error('User not found');
    error.statusCode = 404;
    throw error;
  }

  const isMatch = await comparePassword(currentPassword, user.passwordHash);
  if (!isMatch) {
    const error = new Error('Invalid current password');
    error.statusCode = 400;
    throw error;
  }

  user.passwordHash = await hashPassword(newPassword);
  await user.save();

  return true;
};
