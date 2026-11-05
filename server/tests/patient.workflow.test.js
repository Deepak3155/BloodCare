const mongoose = require('mongoose');
const request = require('supertest');
const app = require('../src/app');
const { User, Hospital, AuditLog, Patient, Sequence, BloodRequest, BloodReservation, BloodComponent } = require('../src/models');
const { USER_ROLES, VERIFICATION_STATUS, REQUEST_STATUS, RESERVATION_STATUS, BLOOD_UNIT_STATUS, COMPONENT_TYPES, BLOOD_GROUPS } = require('../src/constants');
const bcrypt = require('bcrypt');
const { startMongo, stopMongo, clearDatabase } = require('./helpers/mongoTestServer');

jest.setTimeout(120000);

let adminToken, hospAToken, hospBToken;
let hospA, hospB;
let hospAUser, hospBUser;
let adminUser;

const setupData = async () => {
  await clearDatabase();
  
  const salt = await bcrypt.genSalt(10);
  const hashedPassword = await bcrypt.hash('Password123', salt);
  
  // Hospital A
  hospAUser = await User.create({
    firstName: 'Hosp', lastName: 'A', email: 'hospA@test.com', phone: '111', passwordHash: hashedPassword, role: 'HOSPITAL', status: 'ACTIVE'
  });
  hospA = await Hospital.create({
    userId: hospAUser._id, hospitalCode: 'HOS-A', legalName: 'Hosp A', registrationNumber: 'REG-A', verificationStatus: 'VERIFIED',
    address: '123 St', city: 'City', state: 'ST', country: 'US', postalCode: '12345', phone: '111', email: 'hospa@test.com'
  });
  hospAUser.hospitalId = hospA._id; await hospAUser.save();
  const loginA = await request(app).post('/api/v1/auth/login').send({ email: 'hospA@test.com', password: 'Password123' });
  hospAToken = loginA.body.data.accessToken;

  // Hospital B
  hospBUser = await User.create({
    firstName: 'Hosp', lastName: 'B', email: 'hospB@test.com', phone: '222', passwordHash: hashedPassword, role: 'HOSPITAL', status: 'ACTIVE'
  });
  hospB = await Hospital.create({
    userId: hospBUser._id, hospitalCode: 'HOS-B', legalName: 'Hosp B', registrationNumber: 'REG-B', verificationStatus: 'VERIFIED',
    address: '123 St', city: 'City', state: 'ST', country: 'US', postalCode: '12345', phone: '222', email: 'hospb@test.com'
  });
  hospBUser.hospitalId = hospB._id; await hospBUser.save();
  const loginB = await request(app).post('/api/v1/auth/login').send({ email: 'hospB@test.com', password: 'Password123' });
  hospBToken = loginB.body.data.accessToken;
  
  // Admin user
  adminUser = await User.create({
    firstName: 'Admin', lastName: 'Super', email: 'admin@test.com', phone: '000', passwordHash: hashedPassword, role: 'SUPER_ADMIN', status: 'ACTIVE'
  });
  const loginAdmin = await request(app).post('/api/v1/auth/login').send({ email: 'admin@test.com', password: 'Password123' });
  adminToken = loginAdmin.body.data.accessToken;
  // Pre-create sequence to avoid upsert duplicate key error on concurrent inserts
  await Sequence.create({ _id: 'Patient', sequence_value: 0 });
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

describe('Patient Management Engine (Phase 11)', () => {

  it('1. valid patient creation', async () => {
    const res = await request(app).post('/api/v1/patients').set('Authorization', `Bearer ${hospAToken}`).send({
      firstName: 'John', lastName: 'Doe', medicalRecordNumber: 'MRN001'
    });
    
    expect(res.status).toBe(201);
    expect(res.body.data.patientCode).toMatch(/^PAT-\d{4}-\d{6}$/);
    expect(res.body.data.hospitalId.toString()).toBe(hospA._id.toString());
  });

  it('2. patient code/identifier uniqueness', async () => {
    const res1 = await request(app).post('/api/v1/patients').set('Authorization', `Bearer ${hospAToken}`).send({
      firstName: 'P1', lastName: 'L1'
    });
    const res2 = await request(app).post('/api/v1/patients').set('Authorization', `Bearer ${hospAToken}`).send({
      firstName: 'P2', lastName: 'L2'
    });
    
    expect(res1.status).toBe(201);
    expect(res2.status).toBe(201);
    expect(res1.body.data.patientCode).not.toBe(res2.body.data.patientCode);
  });

  it('3. duplicate/conflicting patient identifier rejection', async () => {
    const res1 = await request(app).post('/api/v1/patients').set('Authorization', `Bearer ${hospAToken}`).send({
      firstName: 'P1', lastName: 'L1'
    });
    const code = res1.body.data.patientCode;
    
    // Attempt manual insert bypassing sequence
    await expect(Patient.create({
      patientCode: code, hospitalId: hospA._id, firstName: 'P2', lastName: 'L2'
    })).rejects.toThrow(/duplicate key error/);
  });

  it('4. creation rollback', async () => {
    const auditService = require('../src/services/audit.service');
    const spy = jest.spyOn(auditService, 'createAuditLog').mockRejectedValue(new Error('MOCK_ROLLBACK'));
    
    const countBefore = await Patient.countDocuments();
    const seqBefore = await Sequence.findById('Patient');
    
    const res = await request(app).post('/api/v1/patients').set('Authorization', `Bearer ${hospAToken}`).send({
      firstName: 'Rollback', lastName: 'Test'
    });
    expect(res.status).toBe(500);
    
    const countAfter = await Patient.countDocuments();
    expect(countAfter).toBe(countBefore);
    
    spy.mockRestore();
  });

  it('5. hospital ownership cannot be injected', async () => {
    const res = await request(app).post('/api/v1/patients').set('Authorization', `Bearer ${hospAToken}`).send({
      firstName: 'Inject', lastName: 'Test', hospitalId: hospB._id.toString()
    });
    
    // Zod .strict() rejects the payload with 400
    expect(res.status).toBe(400);
  });

  it('6. hospital can retrieve its own patient', async () => {
    const pRes = await request(app).post('/api/v1/patients').set('Authorization', `Bearer ${hospAToken}`).send({
      firstName: 'John', lastName: 'Doe'
    });
    const patientId = pRes.body.data._id;
    
    const res = await request(app).get(`/api/v1/patients/${patientId}`).set('Authorization', `Bearer ${hospAToken}`);
    expect(res.status).toBe(200);
    expect(res.body.data.firstName).toBe('John');
  });

  it('7. hospital cannot retrieve another hospital\'s patient', async () => {
    const pRes = await request(app).post('/api/v1/patients').set('Authorization', `Bearer ${hospAToken}`).send({
      firstName: 'John', lastName: 'Doe'
    });
    const patientId = pRes.body.data._id;
    
    const res = await request(app).get(`/api/v1/patients/${patientId}`).set('Authorization', `Bearer ${hospBToken}`);
    expect(res.status).toBe(404);
  });

  it('8. valid patient update', async () => {
    const pRes = await request(app).post('/api/v1/patients').set('Authorization', `Bearer ${hospAToken}`).send({
      firstName: 'John', lastName: 'Doe'
    });
    const patientId = pRes.body.data._id;
    
    const res = await request(app).patch(`/api/v1/patients/${patientId}`).set('Authorization', `Bearer ${hospAToken}`).send({
      lastName: 'Smith'
    });
    
    expect(res.status).toBe(200);
    expect(res.body.data.lastName).toBe('Smith');
  });

  it('9. protected patient fields cannot be changed', async () => {
    const pRes = await request(app).post('/api/v1/patients').set('Authorization', `Bearer ${hospAToken}`).send({
      firstName: 'John', lastName: 'Doe'
    });
    const patientId = pRes.body.data._id;
    
    const res = await request(app).patch(`/api/v1/patients/${patientId}`).set('Authorization', `Bearer ${hospAToken}`).send({
      lastName: 'Smith', patientCode: 'HACKED', hospitalId: hospB._id.toString()
    });
    
    // Zod .strict() causes 400 Bad Request
    expect(res.status).toBe(400);
  });

  it('10. patient list is hospital-isolated', async () => {
    const r1 = await request(app).post('/api/v1/patients').set('Authorization', `Bearer ${hospAToken}`).send({ firstName: 'User', lastName: 'AOne' });
    const r2 = await request(app).post('/api/v1/patients').set('Authorization', `Bearer ${hospAToken}`).send({ firstName: 'User', lastName: 'ATwo' });
    const r3 = await request(app).post('/api/v1/patients').set('Authorization', `Bearer ${hospBToken}`).send({ firstName: 'User', lastName: 'BOne' });
    
    expect(r1.status).toBe(201);
    expect(r2.status).toBe(201);
    expect(r3.status).toBe(201);
    
    const resA = await request(app).get('/api/v1/patients').set('Authorization', `Bearer ${hospAToken}`);
    expect(resA.status).toBe(200);
    expect(resA.body.data.total).toBe(2);
    
    const resB = await request(app).get('/api/v1/patients').set('Authorization', `Bearer ${hospBToken}`);
    expect(resB.status).toBe(200);
    expect(resB.body.data.total).toBe(1);
  });

  it('11. Blood Request cannot associate another hospital\'s patient', async () => {
    const pRes = await request(app).post('/api/v1/patients').set('Authorization', `Bearer ${hospAToken}`).send({
      firstName: 'John', lastName: 'Doe'
    });
    const patientId = pRes.body.data._id;
    
    // Hospital B attempts to create Blood Request for Hospital A's patient
    const res = await request(app).post('/api/v1/blood-requests').set('Authorization', `Bearer ${hospBToken}`).send({
      patientId, bloodGroup: BLOOD_GROUPS.O_POSITIVE, rhFactor: 'POSITIVE', componentType: 'WHOLE_BLOOD', unitsRequested: 1, requiredBy: new Date().toISOString()
    });
    
    expect([400, 403, 404, 422]).toContain(res.status); // Should be rejected
  });

  it('12. Blood Issue cannot substitute another hospital\'s patient', async () => {
    const patient = await Patient.create({ patientCode: 'P-123', hospitalId: hospA._id, firstName: 'A', lastName: 'B' });
    const req = await BloodRequest.create({ requestCode: 'R-123', hospitalId: hospA._id, patientId: patient._id, requestedBy: hospAUser._id, bloodGroup: BLOOD_GROUPS.O_POSITIVE, rhFactor: 'POSITIVE', componentType: 'WHOLE_BLOOD', unitsRequested: 1, requiredBy: new Date() });
    
    const comp = await BloodComponent.create({
      componentCode: 'C-123', componentType: 'WHOLE_BLOOD', bloodGroup: BLOOD_GROUPS.O_POSITIVE, rhFactor: 'POSITIVE', volume: 200, status: BLOOD_UNIT_STATUS.RESERVED, expiryDate: new Date(Date.now() + 86400000), preparationDate: new Date(), branchId: new mongoose.Types.ObjectId(), bloodBankId: new mongoose.Types.ObjectId(), donorId: new mongoose.Types.ObjectId(), donationId: new mongoose.Types.ObjectId(), parentUnitId: new mongoose.Types.ObjectId()
    });
    
    const resv = await BloodReservation.create({
      reservationCode: 'RES-123', reservedBy: hospAUser._id, bloodRequestId: req._id, hospitalId: hospA._id, patientId: patient._id, componentId: comp._id, status: RESERVATION_STATUS.ACTIVE, expiresAt: new Date(Date.now() + 86400000)
    });
    
    const bloodIssueService = require('../src/services/bloodIssue.service');
    
    await Patient.findByIdAndUpdate(patient._id, { hospitalId: hospB._id });
    
    await expect(bloodIssueService.issueBlood({
      reservationId: resv._id, componentId: comp._id
    }, adminUser._id)).rejects.toThrow(/Patient does not exist or does not belong to the hospital/);
  });

  it('13. concurrent patient creation/identifier generation', async () => {
    const promises = Array(5).fill(0).map((_, i) => 
      request(app).post('/api/v1/patients').set('Authorization', `Bearer ${hospAToken}`).send({
        firstName: `Concur${i}`, lastName: 'Test'
      })
    );
    
    const responses = await Promise.all(promises);
    responses.forEach(res => {
      if (res.status !== 201) console.log(res.body);
      expect(res.status).toBe(201);
    });
    
    const codes = responses.map(r => r.body.data.patientCode);
    const uniqueCodes = new Set(codes);
    expect(uniqueCodes.size).toBe(5); // No duplicates
  });

  it('14. audit records are correct', async () => {
    const res = await request(app).post('/api/v1/patients').set('Authorization', `Bearer ${hospAToken}`).send({
      firstName: 'Audit', lastName: 'Test'
    });
    const patientId = res.body.data._id;
    
    const audit = await AuditLog.findOne({ entityId: patientId, action: 'PATIENT_CREATED' });
    expect(audit).not.toBeNull();
    expect(audit.newValues.firstName).toBe('Audit');
    
    await request(app).patch(`/api/v1/patients/${patientId}`).set('Authorization', `Bearer ${hospAToken}`).send({
      lastName: 'Audit2'
    });
    
    const audit2 = await AuditLog.findOne({ entityId: patientId, action: 'PATIENT_UPDATED' });
    expect(audit2).not.toBeNull();
    expect(audit2.newValues.lastName).toBe('Audit2');
  });

  it('15. unauthorized patient access is rejected', async () => {
    // Missing token
    const res = await request(app).get('/api/v1/patients');
    expect(res.status).toBe(401);
  });

});
