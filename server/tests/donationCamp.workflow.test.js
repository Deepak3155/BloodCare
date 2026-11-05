const mongoose = require('mongoose');
const request = require('supertest');
const app = require('../src/app');
const { User, BloodBank, BloodBankBranch, AuditLog, DonationCamp, Appointment, Sequence, Donor } = require('../src/models');
const { USER_ROLES, CAMP_STATUS, APPOINTMENT_STATUS } = require('../src/constants');
const bcrypt = require('bcrypt');
const { startMongo, stopMongo, clearDatabase } = require('./helpers/mongoTestServer');

jest.setTimeout(120000);

let adminToken, staffAToken, staffBToken, donorToken;
let bank, branchA, branchB;
let staffAUser, staffBUser, donorUser, donorDoc;

const setupData = async () => {
  await clearDatabase();
  
  await Sequence.create({ _id: 'DonationCamp', sequence_value: 0 });
  await Sequence.create({ _id: 'Appointment', sequence_value: 0 });
  
  const salt = await bcrypt.genSalt(10);
  const hashedPassword = await bcrypt.hash('Password123', salt);
  
  bank = await BloodBank.create({
    name: 'National Blood Bank', registrationNumber: 'REG-NBB', licenseNumber: 'NBB-123',
    address: 'HQ', city: 'Metro', state: 'ST', country: 'US', postalCode: '11111',
    contactPhone: '111', contactEmail: 'hq@nbb.com', status: 'ACTIVE'
  });
  
  branchA = await BloodBankBranch.create({
    bloodBankId: bank._id, name: 'Branch A', branchCode: 'BR-A',
    address: 'A St', city: 'Metro', state: 'ST', country: 'US', postalCode: '22222',
    phone: '222', email: 'a@nbb.com', status: 'ACTIVE'
  });
  
  branchB = await BloodBankBranch.create({
    bloodBankId: bank._id, name: 'Branch B', branchCode: 'BR-B',
    address: 'B St', city: 'Metro', state: 'ST', country: 'US', postalCode: '33333',
    phone: '333', email: 'b@nbb.com', status: 'ACTIVE'
  });
  
  staffAUser = await User.create({
    firstName: 'Staff', lastName: 'A', email: 'staffa@test.com', phone: '111', passwordHash: hashedPassword, role: 'STAFF', status: 'ACTIVE',
    bloodBankId: bank._id, branchId: branchA._id
  });
  const loginA = await request(app).post('/api/v1/auth/login').send({ email: 'staffa@test.com', password: 'Password123' });
  staffAToken = loginA.body.data.accessToken;

  staffBUser = await User.create({
    firstName: 'Staff', lastName: 'B', email: 'staffb@test.com', phone: '222', passwordHash: hashedPassword, role: 'STAFF', status: 'ACTIVE',
    bloodBankId: bank._id, branchId: branchB._id
  });
  const loginB = await request(app).post('/api/v1/auth/login').send({ email: 'staffb@test.com', password: 'Password123' });
  staffBToken = loginB.body.data.accessToken;
  
  donorUser = await User.create({
    firstName: 'Donor', lastName: 'X', email: 'donor@test.com', phone: '000', passwordHash: hashedPassword, role: 'DONOR', status: 'ACTIVE'
  });
  donorDoc = await Donor.create({
    userId: donorUser._id, donorCode: 'D-123',
    dateOfBirth: new Date('1990-01-01'), gender: 'MALE', bloodGroup: 'O_POSITIVE', rhFactor: 'POSITIVE',
    city: 'City', state: 'ST', postalCode: '00000',
    donorStatus: 'ACTIVE', donorConsent: true, privacyConsent: true
  });
  const loginDonor = await request(app).post('/api/v1/auth/login').send({ email: 'donor@test.com', password: 'Password123' });
  donorToken = loginDonor.body.data.accessToken;
  
  const adminUser = await User.create({
    firstName: 'Admin', lastName: 'Super', email: 'admin@test.com', phone: '999', passwordHash: hashedPassword, role: 'SUPER_ADMIN', status: 'ACTIVE'
  });
  const loginAdmin = await request(app).post('/api/v1/auth/login').send({ email: 'admin@test.com', password: 'Password123' });
  adminToken = loginAdmin.body.data.accessToken;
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

describe('Donation Camp Management Engine (Phase 12)', () => {
  
  it('1. valid camp creation', async () => {
    const res = await request(app).post('/api/v1/donation-camps').set('Authorization', `Bearer ${staffAToken}`).send({
      name: 'Spring Drive', startDate: new Date().toISOString()
    });
    expect(res.status).toBe(201);
    expect(res.body.data.campCode).toMatch(/^CAMP-\d{4}-\d{6}$/);
    expect(res.body.data.branchId.toString()).toBe(branchA._id.toString());
  });

  it('2. unauthorized camp creation rejected', async () => {
    const res = await request(app).post('/api/v1/donation-camps').set('Authorization', `Bearer ${donorToken}`).send({
      name: 'Donor Drive', startDate: new Date().toISOString()
    });
    expect(res.status).toBe(403);
  });

  it('3. ownership injection rejected', async () => {
    const res = await request(app).post('/api/v1/donation-camps').set('Authorization', `Bearer ${staffAToken}`).send({
      name: 'Hacked Drive', startDate: new Date().toISOString(), branchId: branchB._id.toString()
    });
    expect(res.status).toBe(400); // rejected by Zod .strict()
  });

  it('4. camp identifier uniqueness', async () => {
    const r1 = await request(app).post('/api/v1/donation-camps').set('Authorization', `Bearer ${staffAToken}`).send({ name: 'Camp 1', startDate: new Date().toISOString() });
    const r2 = await request(app).post('/api/v1/donation-camps').set('Authorization', `Bearer ${staffAToken}`).send({ name: 'Camp 2', startDate: new Date().toISOString() });
    expect(r1.status).toBe(201);
    expect(r2.status).toBe(201);
    expect(r1.body.data.campCode).not.toBe(r2.body.data.campCode);
  });

  it('5. camp creation rollback', async () => {
    const auditService = require('../src/services/audit.service');
    const spy = jest.spyOn(auditService, 'createAuditLog').mockRejectedValue(new Error('MOCK_ROLLBACK'));
    
    const countBefore = await DonationCamp.countDocuments();
    const res = await request(app).post('/api/v1/donation-camps').set('Authorization', `Bearer ${staffAToken}`).send({
      name: 'Rollback Drive', startDate: new Date().toISOString()
    });
    expect(res.status).toBe(500);
    const countAfter = await DonationCamp.countDocuments();
    expect(countAfter).toBe(countBefore);
    spy.mockRestore();
  });

  it('6. valid camp update', async () => {
    const res1 = await request(app).post('/api/v1/donation-camps').set('Authorization', `Bearer ${staffAToken}`).send({ name: 'Camp 1', startDate: new Date().toISOString() });
    const campId = res1.body.data._id;
    
    const res2 = await request(app).patch(`/api/v1/donation-camps/${campId}`).set('Authorization', `Bearer ${staffAToken}`).send({ name: 'Camp 1 Updated' });
    expect(res2.status).toBe(200);
    expect(res2.body.data.name).toBe('Camp 1 Updated');
  });

  it('7. protected fields cannot be modified', async () => {
    const res1 = await request(app).post('/api/v1/donation-camps').set('Authorization', `Bearer ${staffAToken}`).send({ name: 'Camp 1', startDate: new Date().toISOString() });
    if (res1.status !== 201) console.log('Test 7 Error:', res1.body);
    const campId = res1.body.data._id;
    
    const res2 = await request(app).patch(`/api/v1/donation-camps/${campId}`).set('Authorization', `Bearer ${staffAToken}`).send({ campCode: 'HACKED' });
    expect(res2.status).toBe(400); // rejected by Zod .strict()
  });

  it('8. valid publish/activation', async () => {
    const res1 = await request(app).post('/api/v1/donation-camps').set('Authorization', `Bearer ${staffAToken}`).send({ name: 'Camp 1', startDate: new Date().toISOString() });
    const campId = res1.body.data._id;
    
    const res2 = await request(app).patch(`/api/v1/donation-camps/${campId}/publish`).set('Authorization', `Bearer ${staffAToken}`).send({ status: 'ACTIVE' });
    expect(res2.status).toBe(200);
    expect(res2.body.data.status).toBe('ACTIVE');
  });

  it('9. invalid lifecycle transition rejected', async () => {
    const res1 = await request(app).post('/api/v1/donation-camps').set('Authorization', `Bearer ${staffAToken}`).send({ name: 'Camp 1', startDate: new Date().toISOString() });
    const campId = res1.body.data._id;
    
    await request(app).post(`/api/v1/donation-camps/${campId}/cancel`).set('Authorization', `Bearer ${staffAToken}`); // now Cancelled
    const res3 = await request(app).patch(`/api/v1/donation-camps/${campId}/publish`).set('Authorization', `Bearer ${staffAToken}`).send({ status: 'ACTIVE' });
    expect(res3.status).toBe(400); // Cancelled cannot go to Active
  });

  it('10. cancellation/completion behavior', async () => {
    const res1 = await request(app).post('/api/v1/donation-camps').set('Authorization', `Bearer ${staffAToken}`).send({ name: 'Camp 1', startDate: new Date().toISOString() });
    await request(app).patch(`/api/v1/donation-camps/${res1.body.data._id}/publish`).set('Authorization', `Bearer ${staffAToken}`).send({ status: 'ACTIVE' });
    const res2 = await request(app).post(`/api/v1/donation-camps/${res1.body.data._id}/complete`).set('Authorization', `Bearer ${staffAToken}`);
    expect(res2.status).toBe(200);
    expect(res2.body.data.status).toBe('COMPLETED');
  });

  it('11. public camp visibility', async () => {
    await request(app).post('/api/v1/donation-camps').set('Authorization', `Bearer ${staffAToken}`).send({ name: 'Draft Camp', startDate: new Date().toISOString() });
    const activeCamp = await request(app).post('/api/v1/donation-camps').set('Authorization', `Bearer ${staffAToken}`).send({ name: 'Active Camp', startDate: new Date().toISOString() });
    await request(app).patch(`/api/v1/donation-camps/${activeCamp.body.data._id}/publish`).set('Authorization', `Bearer ${staffAToken}`).send({ status: 'ACTIVE' });
    
    const res = await request(app).get('/api/v1/donation-camps/public');
    expect(res.status).toBe(200);
    expect(res.body.data.total).toBe(1); // Only active camp
    expect(res.body.data.items[0].name).toBe('Active Camp');
  });

  it('12. donor books valid camp appointment', async () => {
    const campRes = await request(app).post('/api/v1/donation-camps').set('Authorization', `Bearer ${staffAToken}`).send({ name: 'Camp', startDate: new Date().toISOString() });
    await request(app).patch(`/api/v1/donation-camps/${campRes.body.data._id}/publish`).set('Authorization', `Bearer ${staffAToken}`).send({ status: 'ACTIVE' });
    
    const appt = await request(app).post('/api/v1/appointments').set('Authorization', `Bearer ${donorToken}`).send({
      branchId: branchA._id, campId: campRes.body.data._id, appointmentDate: new Date().toISOString(), startTime: '10:00'
    });
    expect(appt.status).toBe(201);
    expect(appt.body.data.appointment.campId.toString()).toBe(campRes.body.data._id.toString());
  });

  it('13. donor cannot book another donor\'s appointment', async () => {
    // donorToken natively uses req.user.sub to find donor. It ignores donorId in body.
    const res = await request(app).post('/api/v1/appointments').set('Authorization', `Bearer ${donorToken}`).send({
      branchId: branchA._id, donorId: new mongoose.Types.ObjectId().toString(), appointmentDate: new Date().toISOString(), startTime: '10:00'
    });
    expect(res.status).toBe(201); // success but used donorToken's ID
    expect(res.body.data.appointment.donorId.toString()).toBe(donorDoc._id.toString());
  });

  it('14. appointment outside camp window rejected', async () => {
    const campRes = await request(app).post('/api/v1/donation-camps').set('Authorization', `Bearer ${staffAToken}`).send({ 
      name: 'Camp', startDate: new Date('2030-01-01').toISOString(), endDate: new Date('2030-01-02').toISOString()
    });
    await request(app).patch(`/api/v1/donation-camps/${campRes.body.data._id}/publish`).set('Authorization', `Bearer ${staffAToken}`).send({ status: 'ACTIVE' });
    
    const appt = await request(app).post('/api/v1/appointments').set('Authorization', `Bearer ${donorToken}`).send({
      branchId: branchA._id, campId: campRes.body.data._id, appointmentDate: new Date('2029-12-31').toISOString(), startTime: '10:00'
    });
    expect(appt.status).toBe(400); // outside window
  });

  it('15. capacity enforcement', async () => {
    const campRes = await request(app).post('/api/v1/donation-camps').set('Authorization', `Bearer ${staffAToken}`).send({ 
      name: 'Camp', startDate: new Date().toISOString(), registrationLimit: 1
    });
    await request(app).patch(`/api/v1/donation-camps/${campRes.body.data._id}/publish`).set('Authorization', `Bearer ${staffAToken}`).send({ status: 'ACTIVE' });
    
    const a1 = await request(app).post('/api/v1/appointments').set('Authorization', `Bearer ${donorToken}`).send({
      branchId: branchA._id, campId: campRes.body.data._id, appointmentDate: new Date().toISOString(), startTime: '10:00'
    });
    expect(a1.status).toBe(201);
    
    // Need another donor for second booking
    const salt = await bcrypt.genSalt(10);
    const hash = await bcrypt.hash('Password123', salt);
    const u2 = await User.create({ firstName: 'D2', lastName: 'X', email: 'd2@test.com', phone: '002', passwordHash: hash, role: 'DONOR', status: 'ACTIVE' });
    await Donor.create({ userId: u2._id, donorCode: 'D-2', dateOfBirth: new Date('1990-01-01'), gender: 'MALE', bloodGroup: 'A_POSITIVE', rhFactor: 'POSITIVE', city: 'C', state: 'S', postalCode: '0', donorStatus: 'ACTIVE', donorConsent: true, privacyConsent: true });
    const l2 = await request(app).post('/api/v1/auth/login').send({ email: 'd2@test.com', password: 'Password123' });
    
    const a2 = await request(app).post('/api/v1/appointments').set('Authorization', `Bearer ${l2.body.data.accessToken}`).send({
      branchId: branchA._id, campId: campRes.body.data._id, appointmentDate: new Date().toISOString(), startTime: '10:00'
    });
    expect(a2.status).toBe(400); // capacity reached
  });

  it('16. concurrent booking of final available slot', async () => {
    const campRes = await request(app).post('/api/v1/donation-camps').set('Authorization', `Bearer ${staffAToken}`).send({ 
      name: 'Camp', startDate: new Date().toISOString(), registrationLimit: 1
    });
    await request(app).patch(`/api/v1/donation-camps/${campRes.body.data._id}/publish`).set('Authorization', `Bearer ${staffAToken}`).send({ status: 'ACTIVE' });
    
    const salt = await bcrypt.genSalt(10);
    const hash = await bcrypt.hash('Password123', salt);
    
    const tokens = [];
    for (let i = 0; i < 3; i++) {
      const u = await User.create({ firstName: `Dc${i}`, lastName: 'X', email: `dc${i}@test.com`, phone: `00${i}`, passwordHash: hash, role: 'DONOR', status: 'ACTIVE' });
      await Donor.create({ userId: u._id, donorCode: `DC-${i}`, dateOfBirth: new Date('1990-01-01'), gender: 'MALE', bloodGroup: 'A_POSITIVE', rhFactor: 'POSITIVE', city: 'C', state: 'S', postalCode: '0', donorStatus: 'ACTIVE', donorConsent: true, privacyConsent: true });
      const l = await request(app).post('/api/v1/auth/login').send({ email: `dc${i}@test.com`, password: 'Password123' });
      tokens.push(l.body.data.accessToken);
    }
    
    const promises = tokens.map(tok => 
      request(app).post('/api/v1/appointments').set('Authorization', `Bearer ${tok}`).send({
        branchId: branchA._id, campId: campRes.body.data._id, appointmentDate: new Date().toISOString(), startTime: '10:00'
      })
    );
    
    const responses = await Promise.all(promises);
    const successes = responses.filter(r => r.status === 201);
    const failures = responses.filter(r => r.status === 400 || r.status === 500); // 500 if WriteConflict bubbles, 400 if correctly handled capacity.
    
    expect(successes.length).toBe(1);
  });

  it('17. cancellation safely releases capacity', async () => {
    const campRes = await request(app).post('/api/v1/donation-camps').set('Authorization', `Bearer ${staffAToken}`).send({ 
      name: 'Camp', startDate: new Date().toISOString(), registrationLimit: 1
    });
    await request(app).patch(`/api/v1/donation-camps/${campRes.body.data._id}/publish`).set('Authorization', `Bearer ${staffAToken}`).send({ status: 'ACTIVE' });
    
    const a1 = await request(app).post('/api/v1/appointments').set('Authorization', `Bearer ${donorToken}`).send({
      branchId: branchA._id, campId: campRes.body.data._id, appointmentDate: new Date().toISOString(), startTime: '10:00'
    });
    expect(a1.status).toBe(201);
    
    // Cancel
    const cancelRes = await request(app).patch(`/api/v1/appointments/${a1.body.data.appointment._id}/status`).set('Authorization', `Bearer ${adminToken}`).send({
      status: 'CANCELLED', reason: 'User request'
    });
    if (cancelRes.status !== 200) console.log('Test 17 Cancel Error:', cancelRes.body);
    expect(cancelRes.status).toBe(200);
    
    // Create new user to grab the released slot
    const salt = await bcrypt.genSalt(10);
    const hash = await bcrypt.hash('Password123', salt);
    const u2 = await User.create({ firstName: 'D2', lastName: 'X', email: 'drel@test.com', phone: '002', passwordHash: hash, role: 'DONOR', status: 'ACTIVE' });
    await Donor.create({ userId: u2._id, donorCode: 'DRL', dateOfBirth: new Date('1990-01-01'), gender: 'MALE', bloodGroup: 'A_POSITIVE', rhFactor: 'POSITIVE', city: 'C', state: 'S', postalCode: '0', donorStatus: 'ACTIVE', donorConsent: true, privacyConsent: true });
    const l2 = await request(app).post('/api/v1/auth/login').send({ email: 'drel@test.com', password: 'Password123' });
    
    const a2 = await request(app).post('/api/v1/appointments').set('Authorization', `Bearer ${l2.body.data.accessToken}`).send({
      branchId: branchA._id, campId: campRes.body.data._id, appointmentDate: new Date().toISOString(), startTime: '10:00'
    });
    expect(a2.status).toBe(201); // should succeed
  });

  it('18. branch ownership isolation', async () => {
    const res1 = await request(app).post('/api/v1/donation-camps').set('Authorization', `Bearer ${staffAToken}`).send({ name: 'A Camp', startDate: new Date().toISOString() });
    const campId = res1.body.data._id;
    
    const res2 = await request(app).get(`/api/v1/donation-camps/${campId}`).set('Authorization', `Bearer ${staffBToken}`);
    expect(res2.status).toBe(404);
  });

  it('19. audit records', async () => {
    const res1 = await request(app).post('/api/v1/donation-camps').set('Authorization', `Bearer ${staffAToken}`).send({ name: 'Audit Camp', startDate: new Date().toISOString() });
    const campId = res1.body.data._id;
    
    const audit1 = await AuditLog.findOne({ entityId: campId, action: 'CAMP_CREATED' });
    expect(audit1).not.toBeNull();
    
    await request(app).patch(`/api/v1/donation-camps/${campId}/publish`).set('Authorization', `Bearer ${staffAToken}`).send({ status: 'ACTIVE' });
    const audit2 = await AuditLog.findOne({ entityId: campId, action: 'CAMP_PUBLISHED' });
    expect(audit2).not.toBeNull();
  });

  it('20. duplicate booking/idempotency behavior', async () => {
    const campRes = await request(app).post('/api/v1/donation-camps').set('Authorization', `Bearer ${staffAToken}`).send({ name: 'DupCamp', startDate: new Date().toISOString() });
    await request(app).patch(`/api/v1/donation-camps/${campRes.body.data._id}/publish`).set('Authorization', `Bearer ${staffAToken}`).send({ status: 'ACTIVE' });
    
    const exactDate = new Date().toISOString();

    const a1 = await request(app).post('/api/v1/appointments').set('Authorization', `Bearer ${donorToken}`).send({
      branchId: branchA._id, campId: campRes.body.data._id, appointmentDate: exactDate, startTime: '10:00'
    });
    expect(a1.status).toBe(201);
    
    const a2 = await request(app).post('/api/v1/appointments').set('Authorization', `Bearer ${donorToken}`).send({
      branchId: branchA._id, campId: campRes.body.data._id, appointmentDate: exactDate, startTime: '10:00'
    });
    expect(a2.status).toBe(400);
    expect(a2.body.message).toMatch(/You already have an appointment/);
  });

});
