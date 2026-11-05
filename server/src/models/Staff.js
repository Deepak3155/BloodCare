const mongoose = require('mongoose');
const { STAFF_EMPLOYMENT_STATUS } = require('../constants');

const staffSchema = new mongoose.Schema({
  userId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, unique: true },
  employeeId: { type: String, required: true, unique: true },
  bloodBankId: { type: mongoose.Schema.Types.ObjectId, ref: 'BloodBank' },
  branchId: { type: mongoose.Schema.Types.ObjectId, ref: 'BloodBankBranch' },
  designation: { type: String },
  department: { type: String },
  qualifications: [{ type: String }],
  permissions: [{ type: String }],
  employmentStatus: { type: String, enum: Object.values(STAFF_EMPLOYMENT_STATUS), default: STAFF_EMPLOYMENT_STATUS.ACTIVE },
  joinedAt: { type: Date }
}, { timestamps: true });

module.exports = mongoose.model('Staff', staffSchema);