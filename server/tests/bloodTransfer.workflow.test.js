const mongoose = require('mongoose');
const request = require('supertest');
const app = require('../src/app');
const { User, BloodBank, BloodBankBranch, BloodComponent, BloodTransfer, AuditLog, Staff, InventoryTransaction } = require('../src/models');
const { BLOOD_UNIT_STATUS, TRANSFER_STATUS } = require('../src/constants');
const bcrypt = require('bcrypt');

const { startMongo, stopMongo, clearDatabase } = require('./helpers/mongoTestServer');

jest.setTimeout(120000);

let branchAToken, branchBToken;
let bankId, branchAId, branchBId;
let staffUserIdA, staffUserIdB;

beforeAll(async () => {
  await startMongo();
  await clearDatabase();
});

afterAll(async () => {
  await stopMongo();
});

const setupData = async () => {
  await clearDatabase();
  const { Sequence } = require('../src/models');
  await Sequence.create({ _id: 'BloodTransfer', sequence_value: 0 });

  const salt = await bcrypt.genSalt(10);
  const hashedPassword = await bcrypt.hash('Password123', salt);
  
  const bank = await BloodBank.create({
    name: 'National Blood Bank',
    licenseNumber: 'LIC-001',
    registrationNumber: 'REG-001',
    contactEmail: 'bank@test.com',
    contactPhone: '1234567890',
    address: 'HQ Address',
    city: 'Metropolis',
    state: 'State',
    country: 'Country',
    postalCode: '100001',
    status: 'ACTIVE'
  });
  bankId = bank._id;

  const branchA = await BloodBankBranch.create({
    bloodBankId: bankId,
    name: 'Branch A',
    branchCode: 'BRA',
    address: 'Addr A',
    city: 'City A',
    state: 'State',
    country: 'Country',
    postalCode: '100002',
    status: 'ACTIVE'
  });
  branchAId = branchA._id;

  const branchB = await BloodBankBranch.create({
    bloodBankId: bankId,
    name: 'Branch B',
    branchCode: 'BRB',
    address: 'Addr B',
    city: 'City B',
    state: 'State',
    country: 'Country',
    postalCode: '100003',
    status: 'ACTIVE'
  });
  branchBId = branchB._id;

  const staffAUser = await User.create({
    firstName: 'Staff', lastName: 'A', email: 'staffA@test.com', phone: '0000000001', passwordHash: hashedPassword, role: 'STAFF', bloodBankId: bankId, branchId: branchAId, status: 'ACTIVE'
  });
  staffUserIdA = staffAUser._id;
  await Staff.create({ userId: staffAUser._id, employeeId: 'EMP-A', bloodBankId: bankId, branchId: branchAId });
  
  const resA = await request(app).post('/api/v1/auth/login').send({ email: 'staffA@test.com', password: 'Password123' });
  branchAToken = resA.body.data.accessToken;

  const staffBUser = await User.create({
    firstName: 'Staff', lastName: 'B', email: 'staffB@test.com', phone: '0000000002', passwordHash: hashedPassword, role: 'STAFF', bloodBankId: bankId, branchId: branchBId, status: 'ACTIVE'
  });
  staffUserIdB = staffBUser._id;
  await Staff.create({ userId: staffBUser._id, employeeId: 'EMP-B', bloodBankId: bankId, branchId: branchBId });
  
  const resB = await request(app).post('/api/v1/auth/login').send({ email: 'staffB@test.com', password: 'Password123' });
  branchBToken = resB.body.data.accessToken;
};

const createComponent = async (branchId, status = BLOOD_UNIT_STATUS.AVAILABLE) => {
  return await BloodComponent.create({
    componentCode: `COMP-${Date.now()}-${Math.random()}`,
    parentUnitId: new mongoose.Types.ObjectId(),
    donationId: new mongoose.Types.ObjectId(),
    donorId: new mongoose.Types.ObjectId(),
    bloodBankId: bankId,
    branchId: branchId,
    componentType: 'PRBC',
    bloodGroup: 'O_POSITIVE',
    rhFactor: 'POSITIVE',
    preparationDate: new Date(),
    expiryDate: new Date(Date.now() + 30 * 24 * 3600 * 1000), 
    volume: 250,
    status
  });
};

describe('Blood Transfer Transaction Engine (Phase 9 Implementation)', () => {
  beforeEach(async () => {
    await setupData();
  });

  it('1. Pre-Check: Valid setup remains valid', async () => {
    const branchA = await BloodBankBranch.findById(branchAId);
    expect(branchA).not.toBeNull();
    expect(branchAToken).toBeDefined();
  });

  it('2. Successful request', async () => {
    const comp = await createComponent(branchAId);

    const res = await request(app)
      .post('/api/v1/inventory/transfers')
      .set('Authorization', `Bearer ${branchAToken}`)
      .send({
        destinationBranchId: branchBId,
        componentIds: [comp._id],
        notes: 'Test transfer'
      });
    
    expect(res.status).toBe(201);
    const transfer = res.body.data;
    expect(transfer.status).toBe(TRANSFER_STATUS.REQUESTED);
    expect(transfer.transferCode).toMatch(/^TRF-\d{4}-\d{6}$/);
    expect(transfer.sourceBranchId.toString()).toBe(branchAId.toString());
    expect(transfer.destinationBranchId.toString()).toBe(branchBId.toString());
    expect(transfer.requestedBy.toString()).toBe(staffUserIdA.toString());
    expect(transfer.requestedAt).toBeDefined();
    
    const compDb = await BloodComponent.findById(comp._id);
    expect(compDb.status).toBe(BLOOD_UNIT_STATUS.RESERVED);

    const audit = await AuditLog.findOne({ entityId: transfer._id, action: 'TRANSFER_REQUESTED' });
    expect(audit).not.toBeNull();
  });

  it('3. Source ownership isolation', async () => {
    const comp = await createComponent(branchAId); // Branch A owns it

    const res = await request(app)
      .post('/api/v1/inventory/transfers')
      .set('Authorization', `Bearer ${branchBToken}`) // Branch B tries to transfer it
      .send({
        destinationBranchId: branchAId,
        componentIds: [comp._id],
      });
    
    expect(res.status).toBe(400); // Because query strictly searches component with branchBId
    
    const compDb = await BloodComponent.findById(comp._id);
    expect(compDb.status).toBe(BLOOD_UNIT_STATUS.AVAILABLE); // No state mutation
    
    const count = await BloodTransfer.countDocuments();
    expect(count).toBe(0);
  });

  it('4. Unavailable component', async () => {
    const comp = await createComponent(branchAId, BLOOD_UNIT_STATUS.QUARANTINED);

    const res = await request(app)
      .post('/api/v1/inventory/transfers')
      .set('Authorization', `Bearer ${branchAToken}`)
      .send({
        destinationBranchId: branchBId,
        componentIds: [comp._id],
      });
    
    expect(res.status).toBe(400);
    
    const compDb = await BloodComponent.findById(comp._id);
    expect(compDb.status).toBe(BLOOD_UNIT_STATUS.QUARANTINED);
    
    const count = await BloodTransfer.countDocuments();
    expect(count).toBe(0);
  });

  it('5. Transaction rollback', async () => {
    const comp = await createComponent(branchAId);

    // Mock audit service to throw mid-transaction
    const auditService = require('../src/services/audit.service');
    const originalAudit = auditService.createAuditLog;
    auditService.createAuditLog = jest.fn().mockRejectedValue(new Error('INTENTIONAL_MIDWAY_FAILURE'));

    const res = await request(app)
      .post('/api/v1/inventory/transfers')
      .set('Authorization', `Bearer ${branchAToken}`)
      .send({
        destinationBranchId: branchBId,
        componentIds: [comp._id],
      });

    expect(res.status).toBe(500);

    const compDb = await BloodComponent.findById(comp._id);
    expect(compDb.status).toBe(BLOOD_UNIT_STATUS.AVAILABLE);

    const count = await BloodTransfer.countDocuments();
    expect(count).toBe(0);

    const auditCount = await AuditLog.countDocuments({ action: 'TRANSFER_REQUESTED' });
    expect(auditCount).toBe(0);

    auditService.createAuditLog = originalAudit; // Restore
  });

  it('6. Concurrent reservation', async () => {
    const comp = await createComponent(branchAId);

    const req1 = request(app)
      .post('/api/v1/inventory/transfers')
      .set('Authorization', `Bearer ${branchAToken}`)
      .send({
        destinationBranchId: branchBId,
        componentIds: [comp._id],
      });

    const req2 = request(app)
      .post('/api/v1/inventory/transfers')
      .set('Authorization', `Bearer ${branchAToken}`)
      .send({
        destinationBranchId: branchBId,
        componentIds: [comp._id],
      });

    const [res1, res2] = await Promise.all([req1, req2]);

    const successes = [res1.status, res2.status].filter(s => s === 201);
    const failures = [res1.status, res2.status].filter(s => s === 400 || s === 500);

    expect(successes.length).toBe(1);
    expect(failures.length).toBe(1);

    const compDb = await BloodComponent.findById(comp._id);
    expect(compDb.status).toBe(BLOOD_UNIT_STATUS.RESERVED);

    const trfCount = await BloodTransfer.countDocuments({ 'componentIds': comp._id });
    expect(trfCount).toBe(1);
  });

  it('7. Sequence uniqueness', async () => {
    const comp1 = await createComponent(branchAId);
    const comp2 = await createComponent(branchAId);
    const comp3 = await createComponent(branchAId);

    const reqs = [comp1, comp2, comp3].map(c => 
      request(app)
        .post('/api/v1/inventory/transfers')
        .set('Authorization', `Bearer ${branchAToken}`)
        .send({
          destinationBranchId: branchBId,
          componentIds: [c._id],
        })
    );

    const responses = await Promise.all(reqs);
    const successfulResponses = responses.filter(r => r.status === 201);
    
    // We expect at least one success, but concurrent MongoDB transactions 
    // touching the exact same Sequence document might yield WriteConflicts for others.
    expect(successfulResponses.length).toBeGreaterThan(0);

    const codes = successfulResponses.map(r => r.body.data.transferCode);
    const uniqueCodes = new Set(codes);
    expect(uniqueCodes.size).toBe(codes.length);
  });

  it('8. Successful dispatch', async () => {
    const comp = await createComponent(branchAId);

    const reqRes = await request(app)
      .post('/api/v1/inventory/transfers')
      .set('Authorization', `Bearer ${branchAToken}`)
      .send({ destinationBranchId: branchBId, componentIds: [comp._id] });
    
    const transferId = reqRes.body.data._id;

    const res = await request(app)
      .post(`/api/v1/inventory/transfers/${transferId}/dispatch`)
      .set('Authorization', `Bearer ${branchAToken}`)
      .send({ transportDetails: 'Van A' });
    
    expect(res.status).toBe(200);
    const transfer = res.body.data;
    expect(transfer.status).toBe(TRANSFER_STATUS.DISPATCHED);
    expect(transfer.dispatchedBy.toString()).toBe(staffUserIdA.toString());
    expect(transfer.dispatchedAt).toBeDefined();

    const compDb = await BloodComponent.findById(comp._id);
    expect(compDb.status).toBe(BLOOD_UNIT_STATUS.TRANSFERRING);

    const tx = await InventoryTransaction.findOne({ componentId: comp._id, transactionType: 'TRANSFER_OUT' });
    expect(tx).not.toBeNull();
    expect(tx.referenceId.toString()).toBe(transferId.toString());

    const audit = await AuditLog.findOne({ entityId: transferId, action: 'TRANSFER_DISPATCHED' });
    expect(audit).not.toBeNull();
  });

  it('9. Source branch authorization', async () => {
    const comp = await createComponent(branchAId);

    const reqRes = await request(app)
      .post('/api/v1/inventory/transfers')
      .set('Authorization', `Bearer ${branchAToken}`)
      .send({ destinationBranchId: branchBId, componentIds: [comp._id] });
    
    const transferId = reqRes.body.data._id;

    const res = await request(app)
      .post(`/api/v1/inventory/transfers/${transferId}/dispatch`)
      .set('Authorization', `Bearer ${branchBToken}`) // Branch B tries to dispatch Branch A's transfer
      .send({});
    
    expect(res.status).toBe(404); // Not found due to strict condition sourceBranchId = userContext.branchId

    const transferDb = await BloodTransfer.findById(transferId);
    expect(transferDb.status).toBe(TRANSFER_STATUS.REQUESTED);
  });

  it('10. Invalid transfer state', async () => {
    const comp = await createComponent(branchAId);

    const reqRes = await request(app)
      .post('/api/v1/inventory/transfers')
      .set('Authorization', `Bearer ${branchAToken}`)
      .send({ destinationBranchId: branchBId, componentIds: [comp._id] });
    
    const transferId = reqRes.body.data._id;
    await BloodTransfer.findByIdAndUpdate(transferId, { status: TRANSFER_STATUS.RECEIVED }); // manually put it in invalid state

    const res = await request(app)
      .post(`/api/v1/inventory/transfers/${transferId}/dispatch`)
      .set('Authorization', `Bearer ${branchAToken}`)
      .send({});
    
    expect(res.status).toBe(404); // Should be rejected
  });

  it('11. Idempotency', async () => {
    const comp = await createComponent(branchAId);

    const reqRes = await request(app)
      .post('/api/v1/inventory/transfers')
      .set('Authorization', `Bearer ${branchAToken}`)
      .send({ destinationBranchId: branchBId, componentIds: [comp._id] });
    
    const transferId = reqRes.body.data._id;

    const res1 = await request(app)
      .post(`/api/v1/inventory/transfers/${transferId}/dispatch`)
      .set('Authorization', `Bearer ${branchAToken}`)
      .send({});
    
    const res2 = await request(app)
      .post(`/api/v1/inventory/transfers/${transferId}/dispatch`)
      .set('Authorization', `Bearer ${branchAToken}`)
      .send({});
    
    expect(res1.status).toBe(200);
    expect(res2.status).toBe(404); // Because state is already DISPATCHED

    const txs = await InventoryTransaction.countDocuments({ referenceId: transferId, transactionType: 'TRANSFER_OUT' });
    expect(txs).toBe(1); // exactly one successful dispatch
  });

  it('12. Rollback', async () => {
    const comp = await createComponent(branchAId);

    const reqRes = await request(app)
      .post('/api/v1/inventory/transfers')
      .set('Authorization', `Bearer ${branchAToken}`)
      .send({ destinationBranchId: branchBId, componentIds: [comp._id] });
    
    const transferId = reqRes.body.data._id;

    // mock audit failure
    const auditService = require('../src/services/audit.service');
    const originalAudit = auditService.createAuditLog;
    auditService.createAuditLog = jest.fn().mockImplementation(async (data, opts) => {
      if (data.action === 'TRANSFER_DISPATCHED') throw new Error('MOCK_ROLLBACK');
      return originalAudit(data, opts);
    });

    const res = await request(app)
      .post(`/api/v1/inventory/transfers/${transferId}/dispatch`)
      .set('Authorization', `Bearer ${branchAToken}`)
      .send({});
    
    expect(res.status).toBe(500);

    const compDb = await BloodComponent.findById(comp._id);
    expect(compDb.status).toBe(BLOOD_UNIT_STATUS.RESERVED);

    const transferDb = await BloodTransfer.findById(transferId);
    expect(transferDb.status).toBe(TRANSFER_STATUS.REQUESTED);

    const txs = await InventoryTransaction.countDocuments({ referenceId: transferId, transactionType: 'TRANSFER_OUT' });
    expect(txs).toBe(0);

    auditService.createAuditLog = originalAudit; // restore
  });

  it('13. Concurrent dispatch', async () => {
    const comp = await createComponent(branchAId);

    const reqRes = await request(app)
      .post('/api/v1/inventory/transfers')
      .set('Authorization', `Bearer ${branchAToken}`)
      .send({ destinationBranchId: branchBId, componentIds: [comp._id] });
    
    const transferId = reqRes.body.data._id;

    const req1 = request(app)
      .post(`/api/v1/inventory/transfers/${transferId}/dispatch`)
      .set('Authorization', `Bearer ${branchAToken}`)
      .send({});
      
    const req2 = request(app)
      .post(`/api/v1/inventory/transfers/${transferId}/dispatch`)
      .set('Authorization', `Bearer ${branchAToken}`)
      .send({});

    const [res1, res2] = await Promise.all([req1, req2]);

    const successes = [res1.status, res2.status].filter(s => s === 200);
    const failures = [res1.status, res2.status].filter(s => s === 404 || s === 500);

    if (successes.length !== 1) {
      console.log(res1.status, res1.body);
      console.log(res2.status, res2.body);
    }
    expect(successes.length).toBe(1);
    expect(failures.length).toBe(1);

    const txCount = await InventoryTransaction.countDocuments({ referenceId: transferId, transactionType: 'TRANSFER_OUT' });
    expect(txCount).toBe(1);
  });

  it('14. Successful receipt', async () => {
    const comp = await createComponent(branchAId);

    const reqRes = await request(app)
      .post('/api/v1/inventory/transfers')
      .set('Authorization', `Bearer ${branchAToken}`)
      .send({ destinationBranchId: branchBId, componentIds: [comp._id] });
    
    const transferId = reqRes.body.data._id;

    await request(app)
      .post(`/api/v1/inventory/transfers/${transferId}/dispatch`)
      .set('Authorization', `Bearer ${branchAToken}`)
      .send({});
      
    const res = await request(app)
      .post(`/api/v1/inventory/transfers/${transferId}/receive`)
      .set('Authorization', `Bearer ${branchBToken}`)
      .send({ notes: 'Arrived safely' });
      
    expect(res.status).toBe(200);
    const transfer = res.body.data;
    expect(transfer.status).toBe(TRANSFER_STATUS.RECEIVED);
    expect(transfer.receivedBy.toString()).toBe(staffUserIdB.toString());
    expect(transfer.receivedAt).toBeDefined();

    const compDb = await BloodComponent.findById(comp._id);
    expect(compDb.status).toBe(BLOOD_UNIT_STATUS.AVAILABLE);
    expect(compDb.branchId.toString()).toBe(branchBId.toString());

    const tx = await InventoryTransaction.findOne({ componentId: comp._id, transactionType: 'TRANSFER_IN' });
    expect(tx).not.toBeNull();
    expect(tx.referenceId.toString()).toBe(transferId.toString());
    expect(tx.branchId.toString()).toBe(branchBId.toString());

    const audit = await AuditLog.findOne({ entityId: transferId, action: 'TRANSFER_RECEIVED' });
    expect(audit).not.toBeNull();
  });

  it('15. Destination branch authorization', async () => {
    const comp = await createComponent(branchAId);

    const reqRes = await request(app)
      .post('/api/v1/inventory/transfers')
      .set('Authorization', `Bearer ${branchAToken}`)
      .send({ destinationBranchId: branchBId, componentIds: [comp._id] });
    
    const transferId = reqRes.body.data._id;
    await request(app).post(`/api/v1/inventory/transfers/${transferId}/dispatch`).set('Authorization', `Bearer ${branchAToken}`).send({});

    const res = await request(app)
      .post(`/api/v1/inventory/transfers/${transferId}/receive`)
      .set('Authorization', `Bearer ${branchAToken}`) // Source branch attempts receipt
      .send({});
      
    expect(res.status).toBe(404); // Fails because query filters destinationBranchId = userContext.branchId
    
    const transferDb = await BloodTransfer.findById(transferId);
    expect(transferDb.status).toBe(TRANSFER_STATUS.DISPATCHED);
  });

  it('16. Invalid transfer state', async () => {
    const comp = await createComponent(branchAId);

    const reqRes = await request(app)
      .post('/api/v1/inventory/transfers')
      .set('Authorization', `Bearer ${branchAToken}`)
      .send({ destinationBranchId: branchBId, componentIds: [comp._id] });
    
    const transferId = reqRes.body.data._id;
    // Do NOT dispatch it, leaving it in REQUESTED state.

    const res = await request(app)
      .post(`/api/v1/inventory/transfers/${transferId}/receive`)
      .set('Authorization', `Bearer ${branchBToken}`)
      .send({});
      
    expect(res.status).toBe(404); // Fails because transfer is not in DISPATCHED/IN_TRANSIT
  });

  it('17. Idempotency (duplicate receipt rejection)', async () => {
    const comp = await createComponent(branchAId);

    const reqRes = await request(app).post('/api/v1/inventory/transfers').set('Authorization', `Bearer ${branchAToken}`).send({ destinationBranchId: branchBId, componentIds: [comp._id] });
    const transferId = reqRes.body.data._id;
    await request(app).post(`/api/v1/inventory/transfers/${transferId}/dispatch`).set('Authorization', `Bearer ${branchAToken}`).send({});

    const res1 = await request(app).post(`/api/v1/inventory/transfers/${transferId}/receive`).set('Authorization', `Bearer ${branchBToken}`).send({});
    const res2 = await request(app).post(`/api/v1/inventory/transfers/${transferId}/receive`).set('Authorization', `Bearer ${branchBToken}`).send({});
    
    expect(res1.status).toBe(200);
    expect(res2.status).toBe(404); // Second time fails because status is already RECEIVED

    const txCount = await InventoryTransaction.countDocuments({ referenceId: transferId, transactionType: 'TRANSFER_IN' });
    expect(txCount).toBe(1); // Exactly one ledger entry
  });

  it('18. Rollback', async () => {
    const comp = await createComponent(branchAId);

    const reqRes = await request(app).post('/api/v1/inventory/transfers').set('Authorization', `Bearer ${branchAToken}`).send({ destinationBranchId: branchBId, componentIds: [comp._id] });
    const transferId = reqRes.body.data._id;
    await request(app).post(`/api/v1/inventory/transfers/${transferId}/dispatch`).set('Authorization', `Bearer ${branchAToken}`).send({});

    // Mock audit failure
    const auditService = require('../src/services/audit.service');
    const originalAudit = auditService.createAuditLog;
    auditService.createAuditLog = jest.fn().mockImplementation(async (data, opts) => {
      if (data.action === 'TRANSFER_RECEIVED') throw new Error('MOCK_RECEIPT_ROLLBACK');
      return originalAudit(data, opts);
    });

    const res = await request(app).post(`/api/v1/inventory/transfers/${transferId}/receive`).set('Authorization', `Bearer ${branchBToken}`).send({});
    expect(res.status).toBe(500);

    const compDb = await BloodComponent.findById(comp._id);
    expect(compDb.status).toBe(BLOOD_UNIT_STATUS.TRANSFERRING); // Remains in transit
    expect(compDb.branchId.toString()).toBe(branchAId.toString()); // Ownership did not transfer

    const transferDb = await BloodTransfer.findById(transferId);
    expect(transferDb.status).toBe(TRANSFER_STATUS.DISPATCHED);

    const txCount = await InventoryTransaction.countDocuments({ referenceId: transferId, transactionType: 'TRANSFER_IN' });
    expect(txCount).toBe(0);

    auditService.createAuditLog = originalAudit; // restore
  });

  it('19. Concurrent receipt', async () => {
    const comp = await createComponent(branchAId);

    const reqRes = await request(app).post('/api/v1/inventory/transfers').set('Authorization', `Bearer ${branchAToken}`).send({ destinationBranchId: branchBId, componentIds: [comp._id] });
    const transferId = reqRes.body.data._id;
    await request(app).post(`/api/v1/inventory/transfers/${transferId}/dispatch`).set('Authorization', `Bearer ${branchAToken}`).send({});

    const req1 = request(app).post(`/api/v1/inventory/transfers/${transferId}/receive`).set('Authorization', `Bearer ${branchBToken}`).send({});
    const req2 = request(app).post(`/api/v1/inventory/transfers/${transferId}/receive`).set('Authorization', `Bearer ${branchBToken}`).send({});

    const [res1, res2] = await Promise.all([req1, req2]);

    const successes = [res1.status, res2.status].filter(s => s === 200);
    const failures = [res1.status, res2.status].filter(s => s === 404 || s === 500);

    expect(successes.length).toBe(1);
    expect(failures.length).toBe(1);

    const txCount = await InventoryTransaction.countDocuments({ referenceId: transferId, transactionType: 'TRANSFER_IN' });
    expect(txCount).toBe(1);
  });
});
