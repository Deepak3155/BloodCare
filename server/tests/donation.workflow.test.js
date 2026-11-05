const mongoose = require('mongoose');
const { startMongo, stopMongo, clearDatabase } = require('./helpers/mongoTestServer');
const { Donation, BloodUnit, InventoryTransaction, Donor } = require('../src/models');
const { BLOOD_UNIT_STATUS, TRANSACTION_TYPES } = require('../src/constants');
const donationService = require('../src/services/donation.service');
const auditService = require('../src/services/audit.service');

jest.setTimeout(120000);

let donorId;
let donationId;
let staffId;
let branchId;
let bankId;

beforeAll(async () => {
  await startMongo();
  await clearDatabase();
});

afterAll(async () => {
  await stopMongo();
});

const setupData = async () => {
  const donor = await Donor.create({
    userId: new mongoose.Types.ObjectId(), donorCode: 'DON-1', bloodGroup: 'A_POSITIVE', dateOfBirth: new Date(),
    gender: 'MALE', city: 'City', state: 'State', postalCode: '123', donorConsent: true, privacyConsent: true
  });
  donorId = donor._id;
  
  staffId = new mongoose.Types.ObjectId();
  branchId = new mongoose.Types.ObjectId();
  bankId = new mongoose.Types.ObjectId();

  const donation = await Donation.create({
    donationCode: 'DONATION-1',
    donorId: donorId,
    bloodBankId: bankId,
    branchId: branchId,
    bloodGroup: 'A_POSITIVE',
    donationDate: new Date(),
    donationType: 'WHOLE_BLOOD',
    eligibilityStatus: 'ELIGIBLE'
  });
  donationId = donation._id;
};

describe('Phase 5 Transaction Verification: Collection', () => {

  it('1. Pre-Check: Setup runs', async () => {
    await setupData();
    expect(donorId).toBeDefined();
  });

  it('2. Failure path must roll everything back', async () => {
    const originalDonor = await Donor.findById(donorId);
    
    // Mock the InventoryTransaction creation to throw an error intentionally midway
    const originalCreate = InventoryTransaction.create;
    InventoryTransaction.create = jest.fn().mockImplementationOnce(() => {
      throw new Error('INTENTIONAL_MIDWAY_FAILURE');
    });

    try {
      await donationService.completeCollection(donationId, { collectionVolume: 450, collectionUnit: 'ML', collectionEndTime: new Date(), collectionStartTime: new Date() }, staffId, branchId);
    } catch (e) {
      expect(e.message).toBe('INTENTIONAL_MIDWAY_FAILURE');
    }

    // Restore mock
    InventoryTransaction.create = originalCreate;

    // Verify Rollback
    const donation = await Donation.findById(donationId);
    expect(donation.collectionStatus).toBe('SCHEDULED'); // Should not be COLLECTED

    const unitCount = await BloodUnit.countDocuments({ donationId });
    expect(unitCount).toBe(0); // Unit should not exist

    const donor = await Donor.findById(donorId);
    expect(donor.totalDonations).toBe(originalDonor.totalDonations); // Donor stats not updated
  });

  it('3. Success path commits everything', async () => {
    const originalDonor = await Donor.findById(donorId);

    const result = await donationService.completeCollection(donationId, { collectionVolume: 450, collectionUnit: 'ML', collectionEndTime: new Date(), collectionStartTime: new Date() }, staffId, branchId);

    // Verify Commit
    const donation = await Donation.findById(donationId);
    expect(donation.collectionStatus).toBe('COLLECTED'); 

    const unit = await BloodUnit.findOne({ donationId });
    expect(unit).toBeDefined();
    expect(unit.status).toBe(BLOOD_UNIT_STATUS.QUARANTINED);

    const tx = await InventoryTransaction.findOne({ bloodUnitId: unit._id });
    expect(tx).toBeDefined();
    expect(tx.transactionType).toBe(TRANSACTION_TYPES.COLLECTED);

    const donor = await Donor.findById(donorId);
    expect(donor.totalDonations).toBe((originalDonor.totalDonations || 0) + 1); 
  });
});
