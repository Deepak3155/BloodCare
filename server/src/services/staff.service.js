const mongoose = require('mongoose');
const { User, Staff, BloodBank, BloodBankBranch } = require('../models');
const { generateCode } = require('./sequence.service');
const auditService = require('./audit.service');
const { USER_ROLES, STAFF_EMPLOYMENT_STATUS, USER_STATUS } = require('../constants');
const bcrypt = require('bcrypt');

exports.createStaff = async (data, creator) => {
  // Authorization checks
  if (creator.role !== USER_ROLES.SUPER_ADMIN && creator.role !== USER_ROLES.BLOOD_BANK_ADMIN) {
    const error = new Error('Unauthorized');
    error.statusCode = 403;
    throw error;
  }
  
  // Role restrictions
  if (data.role === USER_ROLES.SUPER_ADMIN || data.role === 'SUPER_ADMIN') {
    const error = new Error('Cannot create SUPER_ADMIN through staff provisioning');
    error.statusCode = 403;
    throw error;
  }

  // BLOOD_BANK_ADMIN can only create STAFF (or other BLOOD_BANK_ADMIN) for their own blood bank
  if (creator.role === USER_ROLES.BLOOD_BANK_ADMIN) {
    if (data.bloodBankId && data.bloodBankId.toString() !== creator.bloodBankId.toString()) {
      const error = new Error('Cannot create staff for another blood bank');
      error.statusCode = 403;
      throw error;
    }
    data.bloodBankId = creator.bloodBankId.toString(); // Enforce ownership as string
  }

  // BLOOD_BANK_ADMIN requires bloodBankId
  if (data.role === USER_ROLES.BLOOD_BANK_ADMIN) {
    if (!data.bloodBankId && creator.role !== USER_ROLES.BLOOD_BANK_ADMIN) {
      const error = new Error('Blood bank assignment is required for Blood Bank Admin');
      error.statusCode = 400;
      throw error;
    }
  }

  // STAFF requires branchId
  if (data.role === USER_ROLES.STAFF) {
    if (!data.branchId) {
      const error = new Error('Branch assignment is required for Staff');
      error.statusCode = 400;
      throw error;
    }
  }

  const session = await mongoose.startSession();
  session.startTransaction();
  try {
    // Check email uniqueness
    const existingUser = await User.findOne({ email: data.email }).session(session);
    if (existingUser) {
      const error = new Error('Email already in use');
      error.statusCode = 400;
      throw error;
    }

    if (data.bloodBankId) {
      const bank = await BloodBank.findById(data.bloodBankId).session(session);
      if (!bank) {
        const error = new Error('Blood bank not found');
        error.statusCode = 400;
        throw error;
      }
    }

    if (data.branchId) {
      const branch = await BloodBankBranch.findById(data.branchId).session(session);
      if (!branch) {
        const error = new Error('Branch not found');
        error.statusCode = 400;
        throw error;
      }
      if (data.bloodBankId && branch.bloodBankId.toString() !== data.bloodBankId) {
        const error = new Error('Branch does not belong to the specified blood bank');
        error.statusCode = 400;
        throw error;
      }
      data.bloodBankId = branch.bloodBankId.toString(); // Ensure consistency
    }

    const salt = await bcrypt.genSalt(10);
    const passwordHash = await bcrypt.hash(data.password, salt);

    const user = new User({
      firstName: data.firstName,
      lastName: data.lastName,
      email: data.email,
      phone: data.phone,
      passwordHash,
      role: data.role,
      status: USER_STATUS.ACTIVE,
      bloodBankId: data.bloodBankId,
      branchId: data.branchId
    });
    
    await user.save({ session });

    const employeeId = await generateCode('EMP', 'EmployeeCode', 5, session);

    const staff = new Staff({
      userId: user._id,
      employeeId,
      bloodBankId: data.bloodBankId,
      branchId: data.branchId,
      designation: data.designation,
      department: data.department,
      qualifications: data.qualifications,
      permissions: data.permissions,
      employmentStatus: STAFF_EMPLOYMENT_STATUS.ACTIVE
    });

    await staff.save({ session });

    await auditService.createAuditLog({
      action: 'STAFF_CREATED',
      actorUserId: creator.sub,
      entityType: 'Staff',
      entityId: staff._id,
      details: { role: data.role, employeeId, userId: user._id }
    }, { session });

    await session.commitTransaction();
    session.endSession();
    
    const userObj = user.toObject ? user.toObject() : { ...user };
    delete userObj.passwordHash;
    
    return { user: userObj, staff };
  } catch (error) {
    await session.abortTransaction();
    session.endSession();
    throw error;
  }
};

exports.getStaffProfile = async (userId) => {
  const staff = await Staff.findOne({ userId })
    .populate('userId', '-passwordHash')
    .populate('bloodBankId')
    .populate('branchId');
  if (!staff) {
    const error = new Error('Staff profile not found');
    error.statusCode = 404;
    throw error;
  }
  return staff;
};

exports.updateStaffProfile = async (userId, data) => {
  const session = await mongoose.startSession();
  session.startTransaction();
  try {
    const staff = await Staff.findOne({ userId }).session(session);
    if (!staff) {
      const error = new Error('Staff profile not found');
      error.statusCode = 404;
      throw error;
    }

    const userUpdate = {};
    if (data.firstName) userUpdate.firstName = data.firstName;
    if (data.lastName) userUpdate.lastName = data.lastName;
    if (data.phone) userUpdate.phone = data.phone;
    
    if (Object.keys(userUpdate).length > 0) {
      await User.findByIdAndUpdate(userId, { $set: userUpdate }, { session });
    }

    const staffUpdate = {};
    if (data.designation) staffUpdate.designation = data.designation;
    if (data.department) staffUpdate.department = data.department;
    if (data.qualifications) staffUpdate.qualifications = data.qualifications;
    
    let updatedStaff = staff;
    if (Object.keys(staffUpdate).length > 0) {
      updatedStaff = await Staff.findByIdAndUpdate(staff._id, { $set: staffUpdate }, { new: true, session }).populate('userId', '-passwordHash');
    } else {
      await updatedStaff.populate('userId', '-passwordHash');
    }

    await session.commitTransaction();
    session.endSession();
    return updatedStaff;
  } catch (error) {
    await session.abortTransaction();
    session.endSession();
    throw error;
  }
};

exports.getStaffList = async (currentUser, query = {}, page = 1, limit = 20) => {
  const filter = {};
  
  if (currentUser.role === USER_ROLES.BLOOD_BANK_ADMIN) {
    filter.bloodBankId = currentUser.bloodBankId;
  } else if (currentUser.role === USER_ROLES.STAFF) {
    filter.branchId = currentUser.branchId;
  } else if (query.bloodBankId) {
    filter.bloodBankId = query.bloodBankId;
  }
  
  if (query.branchId) {
    filter.branchId = query.branchId;
  }
  if (query.employmentStatus) {
    filter.employmentStatus = query.employmentStatus;
  }

  if (query.search && typeof query.search === 'string') {
    const cleanSearch = query.search.trim().replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    const searchWords = cleanSearch.split(/\s+/).filter(Boolean);
    const userConditions = [
      { firstName: { $regex: cleanSearch, $options: 'i' } },
      { lastName: { $regex: cleanSearch, $options: 'i' } },
      { email: { $regex: cleanSearch, $options: 'i' } }
    ];
    if (searchWords.length >= 2) {
      userConditions.push({
        $and: [
          { firstName: { $regex: searchWords[0], $options: 'i' } },
          { lastName: { $regex: searchWords.slice(1).join(' '), $options: 'i' } }
        ]
      });
    }

    const matchingUsers = await User.find({
      $or: userConditions
    }).select('_id');
    const userIds = matchingUsers.map(u => u._id);

    filter.$or = [
      { employeeId: { $regex: cleanSearch, $options: 'i' } },
      { designation: { $regex: cleanSearch, $options: 'i' } },
      { department: { $regex: cleanSearch, $options: 'i' } },
      { userId: { $in: userIds } }
    ];
  }
  
  const skip = (page - 1) * limit;
  const staffMembers = await Staff.find(filter)
    .populate('userId', '-passwordHash')
    .populate('bloodBankId', 'name registrationNumber')
    .populate('branchId', 'name branchCode')
    .sort({ createdAt: -1 })
    .skip(skip)
    .limit(limit)
    .lean();
  const total = await Staff.countDocuments(filter);
  
  return {
    staff: staffMembers,
    pagination: { total, page, limit, pages: Math.ceil(total / limit) }
  };
};

exports.getStaffById = async (id, currentUser) => {
  const staff = await Staff.findById(id).populate('userId', '-passwordHash');
  if (!staff) {
    const error = new Error('Staff not found');
    error.statusCode = 404;
    throw error;
  }

  if (currentUser.role === USER_ROLES.BLOOD_BANK_ADMIN) {
    if (!staff.bloodBankId || staff.bloodBankId.toString() !== currentUser.bloodBankId.toString()) {
      const error = new Error('Not authorized to view this staff member');
      error.statusCode = 403;
      throw error;
    }
  } else if (currentUser.role === USER_ROLES.STAFF) {
    if (!staff.branchId || staff.branchId.toString() !== currentUser.branchId.toString()) {
      const error = new Error('Not authorized to view this staff member');
      error.statusCode = 403;
      throw error;
    }
  }

  return staff;
};

exports.updateStaffStatus = async (id, status, adminUser) => {
  const session = await mongoose.startSession();
  session.startTransaction();
  try {
    const staff = await Staff.findById(id).populate('userId').session(session);
    if (!staff) {
      const error = new Error('Staff not found');
      error.statusCode = 404;
      throw error;
    }
    
    if (adminUser.role === USER_ROLES.BLOOD_BANK_ADMIN) {
      if (!staff.bloodBankId || staff.bloodBankId.toString() !== adminUser.bloodBankId.toString()) {
        const error = new Error('Not authorized to modify this staff member');
        error.statusCode = 403;
        throw error;
      }
      if (staff.userId.role === USER_ROLES.SUPER_ADMIN) {
        const error = new Error('Not authorized to modify SUPER_ADMIN status');
        error.statusCode = 403;
        throw error;
      }
    } else if (adminUser.role !== USER_ROLES.SUPER_ADMIN) {
      const error = new Error('Not authorized to modify staff status');
      error.statusCode = 403;
      throw error;
    }

    staff.employmentStatus = status;
    await staff.save({ session });
    
    // Also update User status
    const userStatus = status === STAFF_EMPLOYMENT_STATUS.ACTIVE ? USER_STATUS.ACTIVE : USER_STATUS.SUSPENDED;
    await User.findByIdAndUpdate(staff.userId._id, { $set: { status: userStatus } }, { session });

    await auditService.createAuditLog({
      action: 'STAFF_STATUS_CHANGED',
      actorUserId: adminUser.sub,
      entityType: 'Staff',
      entityId: staff._id,
      details: { status }
    }, { session });

    await session.commitTransaction();
    session.endSession();
    return staff;
  } catch (error) {
    await session.abortTransaction();
    session.endSession();
    throw error;
  }
};
