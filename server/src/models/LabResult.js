const mongoose = require('mongoose');
const { LAB_OVERALL_RESULT, VERIFICATION_STATUS, BLOOD_GROUPS } = require('../constants');

const testResultSchema = new mongoose.Schema({
  testCode: String,
  testName: String,
  result: String,
  resultValue: String,
  unit: String,
  testedAt: Date,
  testedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User' }
}, { _id: false });

const labResultSchema = new mongoose.Schema({
  bloodUnitId: { type: mongoose.Schema.Types.ObjectId, ref: 'BloodUnit', required: true },
  donationId: { type: mongoose.Schema.Types.ObjectId, ref: 'Donation', required: true },
  sampleCode: { type: String, required: true, unique: true },
  sampleCollectedAt: { type: Date },
  sampleReceivedAt: { type: Date },
  testedAt: { type: Date },
  testedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
  bloodGroupResult: { type: String, enum: Object.values(BLOOD_GROUPS) },
  rhResult: { type: String, enum: ['POSITIVE', 'NEGATIVE'] },
  screeningTests: [testResultSchema],
  overallResult: { type: String, enum: Object.values(LAB_OVERALL_RESULT), default: LAB_OVERALL_RESULT.PENDING },
  verificationStatus: { type: String, enum: Object.values(VERIFICATION_STATUS), default: VERIFICATION_STATUS.PENDING },
  verifiedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
  verifiedAt: { type: Date },
  remarks: { type: String }
}, { timestamps: true });

module.exports = mongoose.model('LabResult', labResultSchema);