const mongoose = require('mongoose');
const request = require('supertest');
const app = require('../src/app');
const { User, Hospital, Patient, BloodRequest, BloodComponent, BloodReservation, BloodIssue, InventoryTransaction, AuditLog } = require('../src/models');
const { REQUEST_STATUS, RESERVATION_STATUS, BLOOD_UNIT_STATUS, ISSUE_STATUS, TRANSACTION_TYPES } = require('../src/constants');
const bcrypt = require('bcrypt');

const { startMongo, stopMongo, clearDatabase } = require('./helpers/mongoTestServer');

jest.setTimeout(120000);

let adminToken;
let staffToken;
let otherBranchStaffToken;
let hospitalToken;
let hospitalId1;
let hospitalId2;
let patientId;
let reqId;
let componentId;
let reservationId;
let staffUserId;
let bloodBankId;
let branchId;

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
  
  bloodBankId = new mongoose.Types.ObjectId();
  branchId = new mongoose.Types.ObjectId();

  const admin = await User.create({
    firstName: 'Admin', lastName: 'User', email: 'admin@test.com', phone: '0000000000', passwordHash: hashedPassword, role: 'SUPER_ADMIN', status: 'ACTIVE'
  });
  const adminRes = await request(app).post('/api/v1/auth/login').send({ email: 'admin@test.com', password: 'Password123' });
  adminToken = adminRes.body.data.accessToken;

  // Properly assigned blood-bank staff account
  const staff = await User.create({
    firstName: 'Staff', lastName: 'One', email: 'staff1@test.com', phone: '0000000001', passwordHash: hashedPassword, role: 'STAFF', status: 'ACTIVE',
    bloodBankId, branchId
  });
  staffUserId = staff._id;
  
  const staffRes = await request(app).post('/api/v1/auth/login').send({ email: 'staff1@test.com', password: 'Password123' });
  staffToken = staffRes.body.data.accessToken;

  // Staff assigned to a different branch (for boundary testing)
  const otherStaff = await User.create({
    firstName: 'Staff', lastName: 'Other', email: 'staffother@test.com', phone: '0000000002', passwordHash: hashedPassword, role: 'STAFF', status: 'ACTIVE',
    bloodBankId, branchId: new mongoose.Types.ObjectId()
  });
  const otherStaffRes = await request(app).post('/api/v1/auth/login').send({ email: 'staffother@test.com', password: 'Password123' });
  otherBranchStaffToken = otherStaffRes.body.data.accessToken;

  const hospital1 = await Hospital.create({
    userId: staff._id, hospitalCode: 'HOSP-1', legalName: 'Test Hosp', registrationNumber: 'HREG-1',
    address: 'Addr', city: 'City', state: 'State', country: 'C', postalCode: '1', phone: '1', email: 'h@h.com'
  });
  hospitalId1 = hospital1._id;

  const hospital2 = await Hospital.create({
    userId: staff._id, hospitalCode: 'HOSP-2', legalName: 'Test Hosp 2', registrationNumber: 'HREG-2',
    address: 'Addr', city: 'City', state: 'State', country: 'C', postalCode: '2', phone: '2', email: 'h2@h.com'
  });
  hospitalId2 = hospital2._id;

  const patient = await Patient.create({
    hospitalId: hospitalId1, patientCode: 'PAT-1', firstName: 'John', lastName: 'Doe', dateOfBirth: new Date(), gender: 'MALE', bloodGroup: 'O_POSITIVE'
  });
  patientId = patient._id;

  const bloodReq = await BloodRequest.create({
    requestCode: 'REQ-1', hospitalId: hospitalId1, patientId, requestedBy: staff._id,
    bloodGroup: 'O_POSITIVE', rhFactor: 'POSITIVE', componentType: 'PRBC', unitsRequested: 1, reservedUnits: 1, requiredBy: new Date(), status: REQUEST_STATUS.RESERVED
  });
  reqId = bloodReq._id;

  const comp = await BloodComponent.create({
    componentCode: 'COMP-1', parentUnitId: new mongoose.Types.ObjectId(), donationId: new mongoose.Types.ObjectId(), donorId: new mongoose.Types.ObjectId(),
    bloodBankId, branchId,
    componentType: 'PRBC', bloodGroup: 'O_POSITIVE', rhFactor: 'POSITIVE',
    preparationDate: new Date(), expiryDate: new Date(Date.now() + 30 * 24 * 3600 * 1000), 
    volume: 250, status: BLOOD_UNIT_STATUS.RESERVED
  });
  componentId = comp._id;

  const reservation = await BloodReservation.create({
    reservationCode: 'RES-1',
    bloodRequestId: reqId,
    hospitalId: hospitalId1,
    patientId: patientId,
    componentId: componentId,
    reservedBy: staffUserId,
    expiresAt: new Date(Date.now() + 24 * 3600 * 1000),
    status: RESERVATION_STATUS.ACTIVE
  });
  reservationId = reservation._id;
};

describe('Blood Issue Transaction Engine', () => {
  it('1. Pre-Check: Setup runs and data exists', async () => {
    await setupData();
    const req = await BloodRequest.findById(reqId);
    expect(req).not.toBeNull();
  });

  it('2. Successful component issue by properly assigned blood-bank staff', async () => {
    const res = await request(app)
      .post('/api/v1/inventory/issues')
      .set('Authorization', `Bearer ${staffToken}`)
      .send({ reservationId, componentId });
    
    expect(res.status).toBe(201);
    expect(res.body.data.issueCode).toContain('ISS-');
    expect(res.body.data.issueStatus).toBe(ISSUE_STATUS.ISSUED);

    const comp = await BloodComponent.findById(componentId);
    expect(comp.status).toBe(BLOOD_UNIT_STATUS.ISSUED);

    const resv = await BloodReservation.findById(reservationId);
    expect(resv.status).toBe(RESERVATION_STATUS.FULFILLED);

    const req = await BloodRequest.findById(reqId);
    expect(req.status).toBe(REQUEST_STATUS.FULFILLED);
    expect(req.fulfilledUnits).toBe(1);

    const tx = await InventoryTransaction.findOne({ referenceId: res.body.data._id });
    expect(tx).not.toBeNull();
    expect(tx.transactionType).toBe(TRANSACTION_TYPES.ISSUED);

    const audit = await AuditLog.findOne({ entityId: res.body.data._id });
    expect(audit).not.toBeNull();
    expect(audit.action).toBe('BLOOD_ISSUED');
  });

  it('2b. Blood issue rejected when attempted by staff from another branch (tenant boundary)', async () => {
    // Create an unissued component and reservation in the original branch
    const compBoundary = await BloodComponent.create({
      componentCode: 'COMP-BOUND-1', parentUnitId: new mongoose.Types.ObjectId(), donationId: new mongoose.Types.ObjectId(), donorId: new mongoose.Types.ObjectId(),
      bloodBankId, branchId,
      componentType: 'PRBC', bloodGroup: 'O_POSITIVE', rhFactor: 'POSITIVE',
      preparationDate: new Date(), expiryDate: new Date(Date.now() + 30 * 24 * 3600 * 1000), 
      volume: 250, status: BLOOD_UNIT_STATUS.RESERVED
    });

    const resvBoundary = await BloodReservation.create({
      reservationCode: 'RES-BOUND-1',
      bloodRequestId: reqId,
      hospitalId: hospitalId1,
      patientId: patientId,
      componentId: compBoundary._id,
      reservedBy: staffUserId,
      expiresAt: new Date(Date.now() + 24 * 3600 * 1000),
      status: RESERVATION_STATUS.ACTIVE
    });

    const res = await request(app)
      .post('/api/v1/inventory/issues')
      .set('Authorization', `Bearer ${otherBranchStaffToken}`)
      .send({ reservationId: resvBoundary._id, componentId: compBoundary._id });

    expect(res.status).toBe(403);
    expect(res.body.message).toContain('Staff restricted to assigned branch');
  });

  it('3. Duplicate issue is rejected and creates no second issue/transaction', async () => {
    const res = await request(app)
      .post('/api/v1/inventory/issues')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ reservationId, componentId });
    
    expect(res.status).not.toBe(201);

    const count = await BloodIssue.countDocuments({ reservationId });
    expect(count).toBe(1);

    const txCount = await InventoryTransaction.countDocuments({ componentId, transactionType: TRANSACTION_TYPES.ISSUED });
    expect(txCount).toBe(1);
  });

  it('4. Transaction rollback forces failure', async () => {
    // We create a new valid setup
    const comp2 = await BloodComponent.create({
      componentCode: 'COMP-2', parentUnitId: new mongoose.Types.ObjectId(), donationId: new mongoose.Types.ObjectId(), donorId: new mongoose.Types.ObjectId(),
      bloodBankId: new mongoose.Types.ObjectId(), branchId: new mongoose.Types.ObjectId(),
      componentType: 'PRBC', bloodGroup: 'O_POSITIVE', rhFactor: 'POSITIVE',
      preparationDate: new Date(), expiryDate: new Date(Date.now() + 30 * 24 * 3600 * 1000), 
      volume: 250, status: BLOOD_UNIT_STATUS.RESERVED
    });

    const bloodReq2 = await BloodRequest.create({
      requestCode: 'REQ-2', hospitalId: hospitalId1, patientId, requestedBy: staffUserId,
      bloodGroup: 'O_POSITIVE', rhFactor: 'POSITIVE', componentType: 'PRBC', unitsRequested: 1, reservedUnits: 1, requiredBy: new Date(), status: REQUEST_STATUS.RESERVED
    });

    const resv2 = await BloodReservation.create({
      reservationCode: 'RES-2',
      bloodRequestId: bloodReq2._id,
      hospitalId: hospitalId1,
      patientId: patientId,
      componentId: comp2._id,
      reservedBy: staffUserId,
      expiresAt: new Date(Date.now() + 24 * 3600 * 1000),
      status: RESERVATION_STATUS.ACTIVE
    });

    // Mock audit service to throw mid-transaction
    const auditService = require('../src/services/audit.service');
    const originalAudit = auditService.createAuditLog;
    auditService.createAuditLog = jest.fn().mockRejectedValue(new Error('INTENTIONAL_MIDWAY_FAILURE'));

    const res = await request(app)
      .post('/api/v1/inventory/issues')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ reservationId: resv2._id, componentId: comp2._id });

    expect(res.status).toBe(500);

    const failedComp = await BloodComponent.findById(comp2._id);
    expect(failedComp.status).toBe(BLOOD_UNIT_STATUS.RESERVED);

    const failedResv = await BloodReservation.findById(resv2._id);
    expect(failedResv.status).toBe(RESERVATION_STATUS.ACTIVE);

    const failedReq = await BloodRequest.findById(bloodReq2._id);
    expect(failedReq.status).toBe(REQUEST_STATUS.RESERVED);
    expect(failedReq.fulfilledUnits || 0).toBe(0);

    const txCount = await InventoryTransaction.countDocuments({ componentId: comp2._id, transactionType: TRANSACTION_TYPES.ISSUED });
    expect(txCount).toBe(0);

    auditService.createAuditLog = originalAudit; // Restore
  });

  it('5. Hospital ownership isolation', async () => {
    // Attempt issue with hospital 2 patient but hospital 1 reservation (mismatch)
    const comp3 = await BloodComponent.create({
      componentCode: 'COMP-3', parentUnitId: new mongoose.Types.ObjectId(), donationId: new mongoose.Types.ObjectId(), donorId: new mongoose.Types.ObjectId(),
      bloodBankId: new mongoose.Types.ObjectId(), branchId: new mongoose.Types.ObjectId(),
      componentType: 'PRBC', bloodGroup: 'O_POSITIVE', rhFactor: 'POSITIVE',
      preparationDate: new Date(), expiryDate: new Date(Date.now() + 30 * 24 * 3600 * 1000), 
      volume: 250, status: BLOOD_UNIT_STATUS.RESERVED
    });

    const bloodReq3 = await BloodRequest.create({
      requestCode: 'REQ-3', hospitalId: hospitalId2, patientId, requestedBy: staffUserId,
      bloodGroup: 'O_POSITIVE', rhFactor: 'POSITIVE', componentType: 'PRBC', unitsRequested: 1, reservedUnits: 1, requiredBy: new Date(), status: REQUEST_STATUS.RESERVED
    });

    const resv3 = await BloodReservation.create({
      reservationCode: 'RES-3',
      bloodRequestId: bloodReq3._id,
      hospitalId: hospitalId1, // Mismatch
      patientId: patientId, // Patient belongs to hosp1
      componentId: comp3._id,
      reservedBy: staffUserId,
      expiresAt: new Date(Date.now() + 24 * 3600 * 1000),
      status: RESERVATION_STATUS.ACTIVE
    });

    const res = await request(app)
      .post('/api/v1/inventory/issues')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ reservationId: resv3._id, componentId: comp3._id });

    expect(res.status).not.toBe(201);
  });

  it('6. Concurrent issue attempts produce exactly one winner', async () => {
    const comp4 = await BloodComponent.create({
      componentCode: 'COMP-4', parentUnitId: new mongoose.Types.ObjectId(), donationId: new mongoose.Types.ObjectId(), donorId: new mongoose.Types.ObjectId(),
      bloodBankId: new mongoose.Types.ObjectId(), branchId: new mongoose.Types.ObjectId(),
      componentType: 'PRBC', bloodGroup: 'O_POSITIVE', rhFactor: 'POSITIVE',
      preparationDate: new Date(), expiryDate: new Date(Date.now() + 30 * 24 * 3600 * 1000), 
      volume: 250, status: BLOOD_UNIT_STATUS.RESERVED
    });

    const bloodReq4 = await BloodRequest.create({
      requestCode: 'REQ-4', hospitalId: hospitalId1, patientId, requestedBy: staffUserId,
      bloodGroup: 'O_POSITIVE', rhFactor: 'POSITIVE', componentType: 'PRBC', unitsRequested: 1, reservedUnits: 1, requiredBy: new Date(), status: REQUEST_STATUS.RESERVED
    });

    const resv4 = await BloodReservation.create({
      reservationCode: 'RES-4',
      bloodRequestId: bloodReq4._id,
      hospitalId: hospitalId1,
      patientId: patientId,
      componentId: comp4._id,
      reservedBy: staffUserId,
      expiresAt: new Date(Date.now() + 24 * 3600 * 1000),
      status: RESERVATION_STATUS.ACTIVE
    });

    const p1 = request(app)
      .post('/api/v1/inventory/issues')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ reservationId: resv4._id, componentId: comp4._id });

    const p2 = request(app)
      .post('/api/v1/inventory/issues')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ reservationId: resv4._id, componentId: comp4._id });

    const [res1, res2] = await Promise.all([p1, p2]);

    const successCount = [res1.status, res2.status].filter(s => s === 201).length;
    const failCount = [res1.status, res2.status].filter(s => s !== 201).length;

    expect(successCount).toBe(1);
    expect(failCount).toBe(1);

    const count = await BloodIssue.countDocuments({ reservationId: resv4._id });
    expect(count).toBe(1);
  });
});
