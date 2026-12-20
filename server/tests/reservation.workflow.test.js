const mongoose = require('mongoose');
const { MongoMemoryReplSet } = require('mongodb-memory-server');
const request = require('supertest');
const app = require('../src/app');
const { User, Hospital, Patient, BloodRequest, BloodComponent, BloodReservation, InventoryTransaction } = require('../src/models');
const { REQUEST_STATUS, RESERVATION_STATUS, BLOOD_UNIT_STATUS } = require('../src/constants');
const bcrypt = require('bcrypt');

const { startMongo, stopMongo, clearDatabase } = require('./helpers/mongoTestServer');

jest.setTimeout(120000);

let adminToken;
let hospital1;
let hospitalId1;
let patientId;
let reqId;
let componentId;
let staffUserId;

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
  
  const staff = await User.create({
    firstName: 'Staff', lastName: 'One', email: 'staff1@test.com', phone: '0000000001', passwordHash: hashedPassword, role: 'STAFF', status: 'ACTIVE'
  });
  staffUserId = staff._id;
  
  const adminRes = await request(app).post('/api/v1/auth/login').send({ email: 'staff1@test.com', password: 'Password123' });
  adminToken = adminRes.body.data.accessToken;

  hospital1 = await Hospital.create({
    userId: staff._id, hospitalCode: 'HOSP-1', legalName: 'Test Hosp', registrationNumber: 'HREG-1',
    address: 'Addr', city: 'City', state: 'State', country: 'C', postalCode: '1', phone: '1', email: 'h@h.com'
  });
  hospitalId1 = hospital1._id;

  const patient = await Patient.create({
    hospitalId: hospitalId1, patientCode: 'PAT-1', firstName: 'John', lastName: 'Doe', dateOfBirth: new Date(), gender: 'MALE', bloodGroup: 'O_POSITIVE'
  });
  patientId = patient._id;

  const bloodReq = await BloodRequest.create({
    requestCode: 'REQ-1', hospitalId: hospitalId1, patientId, requestedBy: staff._id,
    bloodGroup: 'O_POSITIVE', rhFactor: 'POSITIVE', componentType: 'PRBC', unitsRequested: 5, requiredBy: new Date(), status: REQUEST_STATUS.SUBMITTED
  });
  reqId = bloodReq._id;

  const comp = await BloodComponent.create({
    componentCode: 'COMP-1', parentUnitId: new mongoose.Types.ObjectId(), donationId: new mongoose.Types.ObjectId(), donorId: new mongoose.Types.ObjectId(),
    bloodBankId: new mongoose.Types.ObjectId(), branchId: new mongoose.Types.ObjectId(),
    componentType: 'PRBC', bloodGroup: 'O_POSITIVE', rhFactor: 'POSITIVE',
    preparationDate: new Date(), expiryDate: new Date(Date.now() + 30 * 24 * 3600 * 1000), // future expiry
    volume: 250, status: BLOOD_UNIT_STATUS.AVAILABLE
  });
  componentId = comp._id;
};

describe('Blood Inventory & Reservation Transaction Engine', () => {

  it('1. Pre-Check: Setup runs and data exists', async () => {
    await setupData();
    expect(reqId).toBeDefined();
    expect(componentId).toBeDefined();
  });

  it('2. Double-Booking Protection: Concurrent reservation allows exactly ONE winner', async () => {
    // We mock two simultaneous requests attempting to reserve the EXACT SAME componentId for the same request
    const p1 = request(app)
      .post(`/api/v1/inventory/requests/${reqId}/reserve`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ componentId });

    const p2 = request(app)
      .post(`/api/v1/inventory/requests/${reqId}/reserve`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ componentId });

    const [res1, res2] = await Promise.all([p1, p2]);

    // One should succeed (201) and one should fail (500/400 Error due to race condition abort)
    const successCount = [res1.status, res2.status].filter(s => s === 201).length;
    const failCount = [res1.status, res2.status].filter(s => s !== 201).length;

    expect(successCount).toBe(1);
    expect(failCount).toBe(1);

    // Verify system state: Exact 1 reservation, Exact 1 transaction, Component is RESERVED
    const resCount = await BloodReservation.countDocuments({ componentId });
    expect(resCount).toBe(1);

    const comp = await BloodComponent.findById(componentId);
    expect(comp.status).toBe(BLOOD_UNIT_STATUS.RESERVED);

    const req = await BloodRequest.findById(reqId);
    expect(req.status).toBe(REQUEST_STATUS.PARTIALLY_RESERVED);

    const txCount = await InventoryTransaction.countDocuments({ componentId });
    expect(txCount).toBe(1);
  });

  it('3. Failure path must roll everything back', async () => {
    // We intentionally fail InventoryTransaction.create
    const originalCreate = InventoryTransaction.create;
    InventoryTransaction.create = jest.fn().mockImplementationOnce(() => {
      throw new Error('INTENTIONAL_MIDWAY_FAILURE');
    });

    const newReq = await BloodRequest.create({
      requestCode: 'REQ-2', hospitalId: hospitalId1, patientId, requestedBy: staffUserId,
      bloodGroup: 'O_POSITIVE', rhFactor: 'POSITIVE', componentType: 'PRBC', unitsRequested: 1, requiredBy: new Date(), status: REQUEST_STATUS.SUBMITTED
    });

    const newComp = await BloodComponent.create({
      componentCode: 'COMP-2', parentUnitId: new mongoose.Types.ObjectId(), donationId: new mongoose.Types.ObjectId(), donorId: new mongoose.Types.ObjectId(),
      bloodBankId: new mongoose.Types.ObjectId(), branchId: new mongoose.Types.ObjectId(),
      componentType: 'PRBC', bloodGroup: 'O_POSITIVE', rhFactor: 'POSITIVE',
      preparationDate: new Date(), expiryDate: new Date(Date.now() + 30 * 24 * 3600 * 1000), 
      volume: 250, status: BLOOD_UNIT_STATUS.AVAILABLE
    });

    const p = request(app)
      .post(`/api/v1/inventory/requests/${newReq._id}/reserve`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ componentId: newComp._id });

    const res = await p;
    expect(res.status).not.toBe(201); // should fail

    // Restore mock
    InventoryTransaction.create = originalCreate;

    // Verify Rollback
    const resCount = await BloodReservation.countDocuments({ componentId: newComp._id });
    expect(resCount).toBe(0);

    const comp = await BloodComponent.findById(newComp._id);
    expect(comp.status).toBe(BLOOD_UNIT_STATUS.AVAILABLE); // Reverted

    const req = await BloodRequest.findById(newReq._id);
    expect(req.status).toBe(REQUEST_STATUS.SUBMITTED);
    expect(req.reservedUnits).toBe(0); // Counters reverted
  });

});
