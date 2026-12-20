const mongoose = require('mongoose');
const { USER_ROLES, USER_STATUS } = require('../constants');

const userSchema = new mongoose.Schema({
  firstName: { type: String, required: true },
  lastName: { type: String, required: true },
  email: { type: String, required: true, unique: true, lowercase: true, trim: true },
  phone: { type: String, unique: true, sparse: true, trim: true },
  passwordHash: { type: String, required: true, select: false },
  role: { type: String, enum: Object.values(USER_ROLES), default: USER_ROLES.DONOR },
  status: { type: String, enum: Object.values(USER_STATUS), default: USER_STATUS.PENDING_VERIFICATION },
  avatar: { type: String },
  emailVerified: { type: Boolean, default: false },
  phoneVerified: { type: Boolean, default: false },
  lastLoginAt: { type: Date },
  lastLoginIp: { type: String },
  organizationId: { type: mongoose.Schema.Types.ObjectId },
  bloodBankId: { type: mongoose.Schema.Types.ObjectId, ref: 'BloodBank' },
  branchId: { type: mongoose.Schema.Types.ObjectId, ref: 'BloodBankBranch' },
  clinicalAuthorization: { type: Boolean, default: false },
  isOperationallyAuthorized: { type: Boolean, default: false },
  permissions: [{ type: String }],
  deletedAt: { type: Date }
}, { timestamps: true });

// userSchema.index({ phone: 1 }); // phone is unique in schema
userSchema.index({ role: 1 });
userSchema.index({ status: 1 });
userSchema.index({ bloodBankId: 1 });
userSchema.index({ branchId: 1 });

module.exports = mongoose.model('User', userSchema);
