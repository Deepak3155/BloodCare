const mongoose = require('mongoose');
const request = require('supertest');
const app = require('../src/app');
const { User, Hospital, Patient, EmergencyRequest, BloodRequest, BloodReservation, BloodComponent, AuditLog, Notification, Sequence, BloodBankBranch } = require('../src/models');
const { USER_ROLES, EMERGENCY_SEVERITY, EMERGENCY_STATUS, REQUEST_STATUS, BLOOD_GROUPS, COMPONENT_TYPES } = require('../src/constants');
const bcrypt = require('bcrypt');
const { startMongo, stopMongo, clearDatabase } = require('./helpers/mongoTestServer');

jest.setTimeout(120000);

let hospAUserToken, hospBUserToken, donorToken, staffAToken;
let hospA, hospB, patientA, patientB;
let hospAUser, bank, branchA;

const setupData = async () => {
  await clearDatabase();
  
  await Sequence.create({ _id: 'EmergencyRequest', sequence_value: 0 });
  await Sequence.create({ _id: 'BloodRequest', sequence_value: 0 });
  
  const salt = await bcrypt.genSalt(10);
  const hashedPassword = await bcrypt.hash('Password123', salt);

  bank = await require('../src/models/BloodBank').create({
    name: 'National Blood Bank', registrationNumber: 'REG-NBB', licenseNumber: 'NBB-123',
    address: 'HQ', city: 'Metro', state: 'ST', country: 'US', postalCode: '11111',
    contactPhone: '111', contactEmail: 'hq@nbb.com', status: 'ACTIVE'
  });
  
  branchA = await require('../src/models/BloodBankBranch').create({
    bloodBankId: bank._id, name: 'Branch A', branchCode: 'BR-A',
    address: 'A St', city: 'Metro', state: 'ST', country: 'US', postalCode: '22222',
    phone: '222', email: 'a@nbb.com', status: 'ACTIVE'
  });

  hospAUser = await User.create({
    firstName: 'Hosp', lastName: 'A', email: 'ha@test.com', phone: '1111', passwordHash: hashedPassword, role: 'HOSPITAL', status: 'ACTIVE'
  });

  hospA = await Hospital.create({
    userId: hospAUser._id, hospitalCode: 'HOSP-A', legalName: 'Hospital A', registrationNumber: 'REG-A',
    address: '1', city: 'City', state: 'ST', country: 'US', postalCode: '111',
    phone: '111', email: 'a@hosp.com', status: 'ACTIVE'
  });
  
  const hospBUser = await User.create({
    firstName: 'Hosp', lastName: 'B', email: 'hb@test.com', phone: '2222', passwordHash: hashedPassword, role: 'HOSPITAL', status: 'ACTIVE'
  });

  hospB = await Hospital.create({
    userId: hospBUser._id, hospitalCode: 'HOSP-B', legalName: 'Hospital B', registrationNumber: 'REG-B',
    address: '2', city: 'City', state: 'ST', country: 'US', postalCode: '222',
    phone: '222', email: 'b@hosp.com', status: 'ACTIVE'
  });
  
  patientA = await Patient.create({
    hospitalId: hospA._id, patientCode: 'PAT-A', firstName: 'Pat', lastName: 'A',
    dateOfBirth: new Date('1990-01-01'), gender: 'MALE', bloodGroup: 'O_POSITIVE', rhFactor: 'POSITIVE',
    city: 'C', state: 'S', postalCode: '0'
  });

  patientB = await Patient.create({
    hospitalId: hospB._id, patientCode: 'PAT-B', firstName: 'Pat', lastName: 'B',
    dateOfBirth: new Date('1990-01-01'), gender: 'MALE', bloodGroup: 'A_POSITIVE', rhFactor: 'POSITIVE',
    city: 'C', state: 'S', postalCode: '0'
  });
  
  const loginA = await request(app).post('/api/v1/auth/login').send({ email: 'ha@test.com', password: 'Password123' });
  hospAUserToken = loginA.body.data.accessToken;

  const loginB = await request(app).post('/api/v1/auth/login').send({ email: 'hb@test.com', password: 'Password123' });
  hospBUserToken = loginB.body.data.accessToken;
  
  const donorUser = await User.create({
    firstName: 'Donor', lastName: 'X', email: 'donor@test.com', phone: '000', passwordHash: hashedPassword, role: 'DONOR', status: 'ACTIVE'
  });
  const loginDonor = await request(app).post('/api/v1/auth/login').send({ email: 'donor@test.com', password: 'Password123' });
  donorToken = loginDonor.body.data.accessToken;
  const staffUser = await User.create({
    firstName: 'Staff', lastName: 'X', email: 'staff@test.com', phone: '333', passwordHash: hashedPassword, role: 'STAFF', status: 'ACTIVE',
    bloodBankId: bank._id, branchId: branchA._id
  });
  const loginStaff = await request(app).post('/api/v1/auth/login').send({ email: 'staff@test.com', password: 'Password123' });
  staffAToken = loginStaff.body.data.accessToken;
};

beforeAll(async () => {
  await startMongo();
});

afterAll(async () => {
  await mongoose.disconnect();
  await stopMongo();
});

beforeEach(async () => {
  await setupData();
});

describe('Emergency Blood Request Engine (Phase 13)', () => {
  
  it('1. valid emergency request creation', async () => {
    const res = await request(app).post('/api/v1/emergency-requests').set('Authorization', `Bearer ${hospAUserToken}`).send({
      patientId: patientA._id.toString(), bloodGroup: 'O_POSITIVE', rhFactor: 'POSITIVE', componentType: 'PRBC',
      unitsRequired: 2, severity: 'CRITICAL', incidentDetails: 'Accident'
    });
    if (res.status !== 201) console.log(res.body);
    expect(res.status).toBe(201);
    expect(res.body.data.emergencyCode).toMatch(/^EMR-\d{4}-\d{6}$/);
    expect(res.body.data.bloodRequestId).toBeDefined();
  });

  it('2. invalid payload rejected', async () => {
    const res = await request(app).post('/api/v1/emergency-requests').set('Authorization', `Bearer ${hospAUserToken}`).send({
      patientId: patientA._id.toString(), bloodGroup: 'INVALID', rhFactor: 'POSITIVE', componentType: 'PRBC',
      unitsRequired: 2, severity: 'CRITICAL'
    });
    expect(res.status).toBe(400); // Zod invalid enum
  });

  it('3. hospital ownership cannot be injected', async () => {
    // Attempting to send hospitalId in body, Zod .strict() will block it
    const res = await request(app).post('/api/v1/emergency-requests').set('Authorization', `Bearer ${hospAUserToken}`).send({
      patientId: patientA._id.toString(), bloodGroup: 'O_POSITIVE', rhFactor: 'POSITIVE', componentType: 'PRBC',
      unitsRequired: 2, severity: 'CRITICAL', hospitalId: hospB._id.toString()
    });
    expect(res.status).toBe(400);
  });

  it('4. patient from another hospital rejected', async () => {
    const res = await request(app).post('/api/v1/emergency-requests').set('Authorization', `Bearer ${hospAUserToken}`).send({
      patientId: patientB._id.toString(), bloodGroup: 'A_POSITIVE', rhFactor: 'POSITIVE', componentType: 'PRBC',
      unitsRequired: 2, severity: 'CRITICAL'
    });
    expect(res.status).toBe(403);
  });

  it('5. unauthorized emergency creation rejected', async () => {
    const res = await request(app).post('/api/v1/emergency-requests').set('Authorization', `Bearer ${donorToken}`).send({
      patientId: patientA._id.toString(), bloodGroup: 'O_POSITIVE', rhFactor: 'POSITIVE', componentType: 'PRBC',
      unitsRequired: 2, severity: 'CRITICAL'
    });
    expect(res.status).toBe(403); // Donor role forbidden
  });

  it('6. valid emergency retrieval', async () => {
    const created = await request(app).post('/api/v1/emergency-requests').set('Authorization', `Bearer ${hospAUserToken}`).send({
      patientId: patientA._id.toString(), bloodGroup: 'O_POSITIVE', rhFactor: 'POSITIVE', componentType: 'PRBC',
      unitsRequired: 2, severity: 'CRITICAL'
    });
    const id = created.body.data._id;
    
    const res = await request(app).get(`/api/v1/emergency-requests/${id}`).set('Authorization', `Bearer ${hospAUserToken}`);
    expect(res.status).toBe(200);
    expect(res.body.data.severity).toBe('CRITICAL');
  });

  it('7. hospital emergency-request isolation', async () => {
    const created = await request(app).post('/api/v1/emergency-requests').set('Authorization', `Bearer ${hospAUserToken}`).send({
      patientId: patientA._id.toString(), bloodGroup: 'O_POSITIVE', rhFactor: 'POSITIVE', componentType: 'PRBC',
      unitsRequired: 2, severity: 'CRITICAL'
    });
    const id = created.body.data._id;
    
    const res = await request(app).get(`/api/v1/emergency-requests/${id}`).set('Authorization', `Bearer ${hospBUserToken}`);
    expect(res.status).toBe(404);
  });

  it('8. invalid status transition rejected', async () => {
    const created = await request(app).post('/api/v1/emergency-requests').set('Authorization', `Bearer ${hospAUserToken}`).send({
      patientId: patientA._id.toString(), bloodGroup: 'O_POSITIVE', rhFactor: 'POSITIVE', componentType: 'PRBC',
      unitsRequired: 2, severity: 'CRITICAL'
    });
    const id = created.body.data._id;
    
    // CLOSED directly from OPEN is invalid
    const res = await request(app).patch(`/api/v1/emergency-requests/${id}/status`).set('Authorization', `Bearer ${hospAUserToken}`).send({ status: 'CLOSED' });
    expect(res.status).toBe(400);
  });

  it('9. valid emergency acknowledgement/status transition', async () => {
    const created = await request(app).post('/api/v1/emergency-requests').set('Authorization', `Bearer ${hospAUserToken}`).send({
      patientId: patientA._id.toString(), bloodGroup: 'O_POSITIVE', rhFactor: 'POSITIVE', componentType: 'PRBC',
      unitsRequired: 2, severity: 'CRITICAL'
    });
    const id = created.body.data._id;
    
    const res = await request(app).patch(`/api/v1/emergency-requests/${id}/status`).set('Authorization', `Bearer ${hospAUserToken}`).send({ status: 'MATCHING' });
    expect(res.status).toBe(200);
    expect(res.body.data.status).toBe('MATCHING');
  });

  it('10. valid escalation', async () => {
    const created = await request(app).post('/api/v1/emergency-requests').set('Authorization', `Bearer ${hospAUserToken}`).send({
      patientId: patientA._id.toString(), bloodGroup: 'O_POSITIVE', rhFactor: 'POSITIVE', componentType: 'PRBC',
      unitsRequired: 2, severity: 'CRITICAL'
    });
    const id = created.body.data._id;
    
    const res = await request(app).post(`/api/v1/emergency-requests/${id}/escalate`).set('Authorization', `Bearer ${hospAUserToken}`);
    expect(res.status).toBe(200);
    expect(res.body.data.alertStatus).toBe('IN_PROGRESS');
  });

  it('11. escalation authorization', async () => {
    const created = await request(app).post('/api/v1/emergency-requests').set('Authorization', `Bearer ${hospAUserToken}`).send({
      patientId: patientA._id.toString(), bloodGroup: 'O_POSITIVE', rhFactor: 'POSITIVE', componentType: 'PRBC',
      unitsRequired: 2, severity: 'CRITICAL'
    });
    const id = created.body.data._id;
    
    const res = await request(app).post(`/api/v1/emergency-requests/${id}/escalate`).set('Authorization', `Bearer ${hospBUserToken}`);
    expect(res.status).toBe(404);
  });

  it('12. duplicate escalation/side-effect protection', async () => {
    const created = await request(app).post('/api/v1/emergency-requests').set('Authorization', `Bearer ${hospAUserToken}`).send({
      patientId: patientA._id.toString(), bloodGroup: 'O_POSITIVE', rhFactor: 'POSITIVE', componentType: 'PRBC',
      unitsRequired: 2, severity: 'CRITICAL'
    });
    const id = created.body.data._id;
    
    await request(app).post(`/api/v1/emergency-requests/${id}/escalate`).set('Authorization', `Bearer ${hospAUserToken}`);
    const res = await request(app).post(`/api/v1/emergency-requests/${id}/escalate`).set('Authorization', `Bearer ${hospAUserToken}`);
    expect(res.status).toBe(400); // Already escalated
  });

  it('13. emergency integration with BloodRequest if applicable', async () => {
    const created = await request(app).post('/api/v1/emergency-requests').set('Authorization', `Bearer ${hospAUserToken}`).send({
      patientId: patientA._id.toString(), bloodGroup: 'O_POSITIVE', rhFactor: 'POSITIVE', componentType: 'PRBC',
      unitsRequired: 2, severity: 'CRITICAL'
    });
    
    const bloodReq = await BloodRequest.findById(created.body.data.bloodRequestId);
    expect(bloodReq).not.toBeNull();
    expect(bloodReq.urgency).toBe('CRITICAL'); // mapped from severity
    expect(bloodReq.hospitalId.toString()).toBe(hospA._id.toString());
  });

  it('14. emergency fulfillment uses existing reservation workflow', async () => {
    // This phase does NOT implement a new reservation workflow.
    // Ensure we can still create an Emergency and BloodRequest successfully.
    // The actual verified reservation logic sits in BloodRequest/BloodIssue.
    const created = await request(app).post('/api/v1/emergency-requests').set('Authorization', `Bearer ${hospAUserToken}`).send({
      patientId: patientA._id.toString(), bloodGroup: 'O_POSITIVE', rhFactor: 'POSITIVE', componentType: 'PRBC',
      unitsRequired: 2, severity: 'CRITICAL'
    });
    expect(created.status).toBe(201);
  });

  it('15. unavailable inventory rejected safely', async () => {
    const created = await request(app).post('/api/v1/emergency-requests').set('Authorization', `Bearer ${hospAUserToken}`).send({
      patientId: patientA._id.toString(), bloodGroup: 'O_POSITIVE', rhFactor: 'POSITIVE', componentType: 'PRBC',
      unitsRequired: 1, severity: 'CRITICAL'
    });
    const requestId = created.body.data.bloodRequestId;
    
    // There is no component in DB, reservation should fail safely
    const reserveRes = await request(app).post(`/api/v1/inventory/requests/${requestId}/reserve`).set('Authorization', `Bearer ${staffAToken}`).send({
      componentId: new mongoose.Types.ObjectId().toString()
    });
    expect(reserveRes.status).not.toBe(201); // Either 404 or 400
  });

  it('16. concurrent reservation exactly one winner', async () => {
    // Need a valid component
    const branch = await BloodBankBranch.findOne();
    const donor = await User.findOne({ role: 'DONOR' });
    const comp = await BloodComponent.create({
      componentCode: 'COMP-EMG-1',
      componentType: 'PRBC',
      bloodGroup: 'O_POSITIVE',
      rhFactor: 'POSITIVE',
      volume: 250,
      status: 'AVAILABLE',
      preparationDate: new Date(),
      expiryDate: new Date(Date.now() + 86400000),
      branchId: branch._id,
      bloodBankId: branch.bloodBankId,
      donorId: donor._id,
      donationId: new mongoose.Types.ObjectId(),
      parentUnitId: new mongoose.Types.ObjectId()
    });

    const created1 = await request(app).post('/api/v1/emergency-requests').set('Authorization', `Bearer ${hospAUserToken}`).send({
      patientId: patientA._id.toString(), bloodGroup: 'O_POSITIVE', rhFactor: 'POSITIVE', componentType: 'PRBC',
      unitsRequired: 1, severity: 'CRITICAL'
    });
    const created2 = await request(app).post('/api/v1/emergency-requests').set('Authorization', `Bearer ${hospAUserToken}`).send({
      patientId: patientA._id.toString(), bloodGroup: 'O_POSITIVE', rhFactor: 'POSITIVE', componentType: 'PRBC',
      unitsRequired: 1, severity: 'CRITICAL'
    });
    
    const p1 = request(app).post(`/api/v1/inventory/requests/${created1.body.data.bloodRequestId}/reserve`).set('Authorization', `Bearer ${staffAToken}`).send({
      componentId: comp._id.toString()
    });
    const p2 = request(app).post(`/api/v1/inventory/requests/${created2.body.data.bloodRequestId}/reserve`).set('Authorization', `Bearer ${staffAToken}`).send({
      componentId: comp._id.toString()
    });
    const [r1, r2] = await Promise.all([p1, p2]);
    const successes = [r1, r2].filter(r => r.status === 201);
    expect(successes.length).toBe(1);
    
    // Validate component status
    const dbComp = await BloodComponent.findById(comp._id);
    expect(dbComp.status).toBe('RESERVED');
  });

  it('17. cancellation/resolution behavior', async () => {
    const created = await request(app).post('/api/v1/emergency-requests').set('Authorization', `Bearer ${hospAUserToken}`).send({
      patientId: patientA._id.toString(), bloodGroup: 'O_POSITIVE', rhFactor: 'POSITIVE', componentType: 'PRBC',
      unitsRequired: 2, severity: 'CRITICAL'
    });
    const id = created.body.data._id;
    
    const cancelRes = await request(app).patch(`/api/v1/emergency-requests/${id}/status`).set('Authorization', `Bearer ${hospAUserToken}`).send({ status: 'CANCELLED' });
    expect(cancelRes.status).toBe(200);
    
    const bloodReq = await BloodRequest.findById(created.body.data.bloodRequestId);
    expect(bloodReq.status).toBe('CANCELLED'); // cascaded cancel
  });

  it('18. audit records', async () => {
    const created = await request(app).post('/api/v1/emergency-requests').set('Authorization', `Bearer ${hospAUserToken}`).send({
      patientId: patientA._id.toString(), bloodGroup: 'O_POSITIVE', rhFactor: 'POSITIVE', componentType: 'PRBC',
      unitsRequired: 2, severity: 'CRITICAL'
    });
    
    const audit = await AuditLog.findOne({ entityId: created.body.data._id, action: 'EMERGENCY_REQUEST_CREATED' });
    expect(audit).not.toBeNull();
  });

  it('19. notification record behavior if supported', async () => {
    const created = await request(app).post('/api/v1/emergency-requests').set('Authorization', `Bearer ${hospAUserToken}`).send({
      patientId: patientA._id.toString(), bloodGroup: 'O_POSITIVE', rhFactor: 'POSITIVE', componentType: 'PRBC',
      unitsRequired: 2, severity: 'CRITICAL'
    });
    
    await request(app).post(`/api/v1/emergency-requests/${created.body.data._id}/escalate`).set('Authorization', `Bearer ${hospAUserToken}`);
    const notification = await Notification.findOne({ relatedEntityId: created.body.data._id });
    expect(notification).not.toBeNull();
    expect(notification.type).toBe('EMERGENCY_ESCALATED');
  });

  it('20. transaction rollback', async () => {
    const auditService = require('../src/services/audit.service');
    const spy = jest.spyOn(auditService, 'createAuditLog').mockRejectedValue(new Error('MOCK_ROLLBACK'));
    
    const eCount = await EmergencyRequest.countDocuments();
    const bCount = await BloodRequest.countDocuments();
    
    const res = await request(app).post('/api/v1/emergency-requests').set('Authorization', `Bearer ${hospAUserToken}`).send({
      patientId: patientA._id.toString(), bloodGroup: 'O_POSITIVE', rhFactor: 'POSITIVE', componentType: 'PRBC',
      unitsRequired: 2, severity: 'CRITICAL'
    });
    expect(res.status).toBe(500);
    
    expect(await EmergencyRequest.countDocuments()).toBe(eCount);
    expect(await BloodRequest.countDocuments()).toBe(bCount);
    spy.mockRestore();
  });

});
