const mongoose = require('mongoose');
const { startMongo, stopMongo, clearDatabase } = require('./helpers/mongoTestServer');
const { BloodUnit, LabResult, InventoryTransaction, BloodComponent, Donor } = require('../src/models');
const { BLOOD_UNIT_STATUS, LAB_OVERALL_RESULT, VERIFICATION_STATUS, TRANSACTION_TYPES } = require('../src/constants');
const labService = require('../src/services/laboratory.service');

jest.setTimeout(120000);

let unitId;
let staffId;
let branchId;
let bankId;
let labResultId;

beforeAll(async () => {
  await startMongo();
  await clearDatabase();
});

afterAll(async () => {
  await stopMongo();
});

const setupData = async () => {
  staffId = new mongoose.Types.ObjectId();
  branchId = new mongoose.Types.ObjectId();
  bankId = new mongoose.Types.ObjectId();

  const unit = await BloodUnit.create({
    unitCode: 'BCU-TEST-1',
    donationId: new mongoose.Types.ObjectId(),
    donorId: new mongoose.Types.ObjectId(),
    bloodBankId: bankId,
    branchId: branchId,
    bloodGroup: 'A_POSITIVE',
    rhFactor: 'POSITIVE',
    collectionDate: new Date(),
    volume: 450,
    volumeUnit: 'ML',
    status: BLOOD_UNIT_STATUS.TESTING,
    currentOwnerId: bankId,
    currentOwnerType: 'BLOOD_BANK',
    expiryDate: new Date(Date.now() + 30*24*3600*1000)
  });
  unitId = unit._id;

  const result = await LabResult.create({
    bloodUnitId: unitId,
    donationId: unit.donationId,
    sampleCode: 'TEST-SAMPLE-001',
    testedBy: new mongoose.Types.ObjectId(),
    testedAt: new Date(),
    bloodGroupResult: 'A_POSITIVE',
    rhResult: 'POSITIVE',
    screeningTests: [
      { testCode: 'HIV', testName: 'HIV 1/2', result: 'NEGATIVE' },
      { testCode: 'HBV', testName: 'HBV', result: 'NEGATIVE' },
      { testCode: 'HCV', testName: 'HCV', result: 'NEGATIVE' },
      { testCode: 'SYPHILIS', testName: 'Syphilis', result: 'NEGATIVE' },
      { testCode: 'MALARIA', testName: 'Malaria', result: 'NEGATIVE' }
    ],
    overallResult: LAB_OVERALL_RESULT.PASSED,
    verificationStatus: VERIFICATION_STATUS.PENDING
  });
  labResultId = result._id;
};

describe('Phase 6 Transaction Verification: Laboratory Release', () => {

  it('1. Pre-Check: Setup runs', async () => {
    await setupData();
    expect(unitId).toBeDefined();
  });

  it('2. Failure path must roll everything back', async () => {
    const originalCreate = InventoryTransaction.create;
    InventoryTransaction.create = jest.fn().mockImplementationOnce(() => {
      throw new Error('INTENTIONAL_MIDWAY_FAILURE');
    });

    try {
      await labService.verifyAndRelease(unitId, { verificationStatus: VERIFICATION_STATUS.VERIFIED, remarks: 'Test' }, staffId);
    } catch (e) {
      expect(e.message).toBe('INTENTIONAL_MIDWAY_FAILURE');
    }

    InventoryTransaction.create = originalCreate;

    // Verify Rollback
    const unit = await BloodUnit.findById(unitId);
    expect(unit.status).toBe(BLOOD_UNIT_STATUS.TESTING); // Should not be AVAILABLE

    const result = await LabResult.findById(labResultId);
    expect(result.verificationStatus).toBe(VERIFICATION_STATUS.PENDING); // Should not be VERIFIED
  });

  it('3. Success path commits everything', async () => {
    // Need a DIFFERENT staffId for verification because of Separation of Duties!
    const verifierStaffId = new mongoose.Types.ObjectId();
    await labService.verifyAndRelease(unitId, { verificationStatus: VERIFICATION_STATUS.VERIFIED, remarks: 'Approve test' }, verifierStaffId);

    const unit = await BloodUnit.findById(unitId);
    expect(unit.status).toBe(BLOOD_UNIT_STATUS.AVAILABLE); 

    const result = await LabResult.findById(labResultId);
    expect(result.verificationStatus).toBe(VERIFICATION_STATUS.VERIFIED);
    expect(result.verifiedBy.toString()).toBe(verifierStaffId.toString());
  });
});
