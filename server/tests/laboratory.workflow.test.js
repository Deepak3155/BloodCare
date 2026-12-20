const mongoose = require('mongoose');
const { MongoMemoryReplSet } = require('mongodb-memory-server');
const request = require('supertest');
const app = require('../src/app');
const { User, Donor, BloodUnit, LabResult, InventoryTransaction, BloodBank, BloodBankBranch, BloodComponent } = require('../src/models');
const { BLOOD_UNIT_STATUS, VERIFICATION_STATUS, LAB_OVERALL_RESULT } = require('../src/constants');
const bcrypt = require('bcrypt');

const { startMongo, stopMongo, clearDatabase } = require('./helpers/mongoTestServer');

jest.setTimeout(120000);

let adminToken;
let authTokens = {};
let branch;
let bank;
let unitId;

beforeAll(async () => {
  await startMongo();
  await clearDatabase();
});

afterAll(async () => {
  await stopMongo();
});

const setupData = async () => {
  const salt = await bcrypt.genSalt(10);
  const hashedPassword = await bcrypt.hash('Password123', salt);
  
  await User.create({
    firstName: 'Admin', lastName: 'One', email: 'admin1@test.com', phone: '0000000001', passwordHash: hashedPassword, role: 'SUPER_ADMIN', status: 'ACTIVE'
  });
  await User.create({
    firstName: 'Admin', lastName: 'Two', email: 'admin2@test.com', phone: '0000000002', passwordHash: hashedPassword, role: 'SUPER_ADMIN', status: 'ACTIVE'
  });

  const admin1Res = await request(app).post('/api/v1/auth/login').send({ email: 'admin1@test.com', password: 'Password123' });
  const admin2Res = await request(app).post('/api/v1/auth/login').send({ email: 'admin2@test.com', password: 'Password123' });
  authTokens.admin1 = admin1Res.body.data.accessToken;
  authTokens.admin2 = admin2Res.body.data.accessToken;

  bank = await BloodBank.create({
    name: 'Test Bank', registrationNumber: 'REG-1', licenseNumber: 'LIC-1',
    address: '123 Main St', city: 'City', state: 'State', country: 'Country', postalCode: '12345',
    contactEmail: 'bank@test.com', contactPhone: '1234567890'
  });
  branch = await BloodBankBranch.create({
    bloodBankId: bank._id, name: 'Main Branch', branchCode: 'BR-1',
    address: '123 Main St', city: 'City', state: 'State', country: 'Country', postalCode: '12345',
    contactEmail: 'br@test.com', contactPhone: '1234567890'
  });

  const dummyId = new mongoose.Types.ObjectId();
  const unit = await BloodUnit.create({
    unitCode: 'BCU-TEST-001',
    donationId: dummyId,
    donorId: dummyId,
    bloodBankId: bank._id,
    branchId: branch._id,
    collectionDate: new Date(),
    bloodGroup: 'A_POSITIVE',
    rhFactor: 'POSITIVE',
    volume: 450,
    expiryDate: new Date(Date.now() + 35 * 24 * 60 * 60 * 1000),
    currentOwnerType: 'BLOOD_BANK',
    currentOwnerId: bank._id,
    status: BLOOD_UNIT_STATUS.QUARANTINED
  });
  unitId = unit._id;
};

describe('Laboratory Workflow API', () => {

  it('2. Authorized staff can start laboratory processing', async () => {
    await setupData();
    const res = await request(app)
      .post(`/api/v1/laboratory/units/${unitId}/start`)
      .set('Authorization', `Bearer ${authTokens.admin1}`)
      .send({ sampleCode: 'SMP-001' });
    
    expect(res.status).toBe(200);
    expect(res.body.data.unit.status).toBe(BLOOD_UNIT_STATUS.TESTING);
  });

  it('5. Staff can record blood grouping and tests', async () => {
    const res = await request(app)
      .patch(`/api/v1/laboratory/units/${unitId}/results`)
      .set('Authorization', `Bearer ${authTokens.admin1}`)
      .send({
        bloodGroupResult: 'A_POSITIVE',
        rhResult: 'POSITIVE',
        overallResult: LAB_OVERALL_RESULT.PASSED
      });
    
    expect(res.status).toBe(200);
    expect(res.body.data.labResult.verificationStatus).toBe(VERIFICATION_STATUS.PENDING);
  });

  it('7. Unverified results cannot be released by the same staff (Separation of duties)', async () => {
    const res = await request(app)
      .post(`/api/v1/laboratory/units/${unitId}/verify`)
      .set('Authorization', `Bearer ${authTokens.admin1}`)
      .send({ verificationStatus: VERIFICATION_STATUS.VERIFIED });
    
    // Assert intended specific rejection status code and error message
    expect(res.status).toBe(400);
    expect(res.body.message).toBe('Verifier must be different from the person who recorded the results');

    // Confirm that no unauthorized release occurred in the database
    const unitAfterAttempt = await BloodUnit.findById(unitId);
    expect(unitAfterAttempt.status).toBe(BLOOD_UNIT_STATUS.TESTING);
    expect(unitAfterAttempt.status).not.toBe(BLOOD_UNIT_STATUS.AVAILABLE);

    const labResultAfterAttempt = await LabResult.findOne({ bloodUnitId: unitId });
    expect(labResultAfterAttempt.verificationStatus).toBe(VERIFICATION_STATUS.PENDING);
    expect(labResultAfterAttempt.verificationStatus).not.toBe(VERIFICATION_STATUS.VERIFIED);

    const txCount = await InventoryTransaction.countDocuments({ bloodUnitId: unitId });
    expect(txCount).toBe(0);
  });

  it('8. Authorized verification releases unit and creates transactions', async () => {
    const res = await request(app)
      .post(`/api/v1/laboratory/units/${unitId}/verify`)
      .set('Authorization', `Bearer ${authTokens.admin2}`)
      .send({ verificationStatus: VERIFICATION_STATUS.VERIFIED });
    
    if (res.status !== 200) console.log(res.body);
    expect(res.status).toBe(200);
    expect(res.body.data.unit.status).toBe(BLOOD_UNIT_STATUS.AVAILABLE);

    const txCount = await InventoryTransaction.countDocuments({ bloodUnitId: unitId });
    expect(txCount).toBeGreaterThan(0);
  });

  it('12. Component separation creates correct child components', async () => {
    const res = await request(app)
      .post(`/api/v1/laboratory/units/${unitId}/separate-components`)
      .set('Authorization', `Bearer ${authTokens.admin2}`)
      .send({
        components: [
          { componentType: 'PRBC', volume: 250 },
          { componentType: 'PLASMA', volume: 200 }
        ]
      });
    
    if (res.status !== 201) console.log(res.body);
    expect(res.status).toBe(201);
    expect(res.body.data.components.length).toBe(2);

    const parent = await BloodUnit.findById(unitId);
    expect(parent.status).toBe(BLOOD_UNIT_STATUS.PROCESSED_INTO_COMPONENTS);
  });

});
