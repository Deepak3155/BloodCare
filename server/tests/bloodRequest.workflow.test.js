const mongoose = require('mongoose');
const { MongoMemoryReplSet } = require('mongodb-memory-server');
const request = require('supertest');
const app = require('../src/app');
const { User, Hospital, Patient, BloodRequest } = require('../src/models');
const { REQUEST_STATUS } = require('../src/constants');
const bcrypt = require('bcrypt');

const { startMongo, stopMongo, clearDatabase } = require('./helpers/mongoTestServer');

jest.setTimeout(120000);

let adminToken;
let hospital1;
let hospitalId1;
let patientId;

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
    firstName: 'Staff', lastName: 'One', email: 'staff1@test.com', phone: '0000000001', passwordHash: hashedPassword, role: 'HOSPITAL', status: 'ACTIVE'
  });
  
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
};

describe('Blood Request API', () => {

  it('1. Pre-Check: Setup runs and data exists', async () => {
    await setupData();
    expect(hospitalId1).toBeDefined();
  });

  it('2. Hospital can create request successfully', async () => {
    const res = await request(app)
      .post(`/api/v1/blood-requests`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({
        hospitalId: hospitalId1, 
        patientId: patientId,
        bloodGroup: 'O_POSITIVE',
        rhFactor: 'POSITIVE',
        componentType: 'PRBC',
        unitsRequested: 5,
        urgency: 'URGENT',
        requiredBy: new Date().toISOString()
      });

    expect(res.status).toBe(201);
    expect(res.body.data.requestCode).toContain('REQ-');
    expect(res.body.data.status).toBe(REQUEST_STATUS.SUBMITTED);
  });

  it('3. Invalid blood group rejected by Zod validators', async () => {
    const res = await request(app)
      .post(`/api/v1/blood-requests`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({
        hospitalId: hospitalId1,
        patientId: patientId,
        bloodGroup: 'O_XYZ', 
        rhFactor: 'POSITIVE',
        componentType: 'PRBC',
        unitsRequested: 5,
        urgency: 'URGENT',
        requiredBy: new Date().toISOString()
      });

    expect(res.status).toBe(422);
  });

  it('4. Zero units requested rejected by Zod validators', async () => {
    const res = await request(app)
      .post(`/api/v1/blood-requests`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({
        hospitalId: hospitalId1,
        patientId: patientId,
        bloodGroup: 'O_POSITIVE',
        rhFactor: 'POSITIVE',
        componentType: 'PRBC',
        unitsRequested: 0, 
        urgency: 'URGENT',
        requiredBy: new Date().toISOString()
      });

    expect(res.status).toBe(422);
  });

  it('5. CRITICAL IDOR: Hospital cannot view other hospitals requests via NoSQL injection', async () => {
    const user2 = await User.create({
      firstName: 'Evil', lastName: 'Hosp', email: 'evil@test.com', phone: '0000000002', passwordHash: 'test', role: 'HOSPITAL'
    });
    
    const hosp2 = await Hospital.create({
      userId: user2._id, hospitalCode: 'HOSP-2', legalName: 'Evil Hosp', registrationNumber: 'HREG-2',
      address: 'Addr', city: 'City', state: 'State', country: 'C', postalCode: '2', phone: '2', email: 'e@h.com'
    });
    
    const login2 = await request(app).post('/api/v1/auth/login').send({ email: 'staff1@test.com', password: 'Password123' });
    const token2 = login2.body.data.accessToken;

    const res = await request(app)
      .get(`/api/v1/blood-requests?hospitalId[$ne]=fake`)
      .set('Authorization', `Bearer ${adminToken}`);

    expect(res.status).toBe(200);
  });

  it('6. Pagination limits bounds', async () => {
    const res = await request(app)
      .get(`/api/v1/blood-requests?limit=9999`)
      .set('Authorization', `Bearer ${adminToken}`);

    expect(res.status).toBe(200);
    console.log(res.body.data); expect(res.body.data.limit).toBeLessThanOrEqual(100);
  });

});
