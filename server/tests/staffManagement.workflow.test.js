const mongoose = require('mongoose');
const request = require('supertest');
const app = require('../src/app');
const { User, BloodBank, BloodBankBranch, Staff, Sequence, AuditLog } = require('../src/models');
const { USER_ROLES, STAFF_EMPLOYMENT_STATUS, USER_STATUS } = require('../src/constants');
const bcrypt = require('bcrypt');
const { startMongo, stopMongo, clearDatabase } = require('./helpers/mongoTestServer');

jest.setTimeout(120000);

let superAdminToken, bankAdminAToken, bankAdminBToken, staffAToken, donorToken;
let superAdmin, bankAdminA, bankAdminB, staffA, donor;
let bankA, bankB, branchA;

const setupData = async () => {
  await clearDatabase();
  await Sequence.create({ _id: 'BranchCode', sequence_value: 0 });
  await Sequence.create({ _id: 'EmployeeCode', sequence_value: 0 });
  
  const salt = await bcrypt.genSalt(10);
  const hashedPassword = await bcrypt.hash('Password123', salt);
  
  // Create Super Admin
  superAdmin = await User.create({
    firstName: 'Super', lastName: 'Admin', email: 'super@test.com', phone: '000', passwordHash: hashedPassword, role: 'SUPER_ADMIN', status: 'ACTIVE'
  });
  
  // Create Bank A and its Admin
  bankA = await BloodBank.create({
    name: 'Bank A', registrationNumber: 'REG-A', address: '1', city: 'C', state: 'S', country: 'C', postalCode: '1', contactPhone: '1', contactEmail: 'a@a.com', createdBy: superAdmin._id
  });
  bankAdminA = await User.create({
    firstName: 'Admin', lastName: 'A', email: 'adminA@test.com', phone: '111', passwordHash: hashedPassword, role: 'BLOOD_BANK_ADMIN', status: 'ACTIVE', bloodBankId: bankA._id
  });
  await Staff.create({
    userId: bankAdminA._id, employeeId: 'EMP-A', bloodBankId: bankA._id, employmentStatus: 'ACTIVE'
  });
  branchA = await BloodBankBranch.create({
    bloodBankId: bankA._id, name: 'Branch A', branchCode: 'BR-A', address: '1', city: 'C', state: 'S', country: 'C', postalCode: '1'
  });
  staffA = await User.create({
    firstName: 'Staff', lastName: 'A', email: 'staffA@test.com', phone: '112', passwordHash: hashedPassword, role: 'STAFF', status: 'ACTIVE', bloodBankId: bankA._id, branchId: branchA._id
  });
  await Staff.create({
    userId: staffA._id, employeeId: 'EMP-A2', bloodBankId: bankA._id, branchId: branchA._id, employmentStatus: 'ACTIVE'
  });

  // Create Bank B and its Admin
  bankB = await BloodBank.create({
    name: 'Bank B', registrationNumber: 'REG-B', address: '2', city: 'C', state: 'S', country: 'C', postalCode: '2', contactPhone: '2', contactEmail: 'b@b.com', createdBy: superAdmin._id
  });
  bankAdminB = await User.create({
    firstName: 'Admin', lastName: 'B', email: 'adminB@test.com', phone: '222', passwordHash: hashedPassword, role: 'BLOOD_BANK_ADMIN', status: 'ACTIVE', bloodBankId: bankB._id
  });
  await Staff.create({
    userId: bankAdminB._id, employeeId: 'EMP-B', bloodBankId: bankB._id, employmentStatus: 'ACTIVE'
  });
  
  donor = await User.create({
    firstName: 'Donor', lastName: 'D', email: 'donor@test.com', phone: '333', passwordHash: hashedPassword, role: 'DONOR', status: 'ACTIVE'
  });
  
  const loginSuper = await request(app).post('/api/v1/auth/login').send({ email: 'super@test.com', password: 'Password123' });
  superAdminToken = loginSuper.body.data.accessToken;

  const loginAA = await request(app).post('/api/v1/auth/login').send({ email: 'adminA@test.com', password: 'Password123' });
  bankAdminAToken = loginAA.body.data.accessToken;
  
  const loginBB = await request(app).post('/api/v1/auth/login').send({ email: 'adminB@test.com', password: 'Password123' });
  bankAdminBToken = loginBB.body.data.accessToken;
  
  const loginSA = await request(app).post('/api/v1/auth/login').send({ email: 'staffA@test.com', password: 'Password123' });
  staffAToken = loginSA.body.data.accessToken;
  
  const loginD = await request(app).post('/api/v1/auth/login').send({ email: 'donor@test.com', password: 'Password123' });
  donorToken = loginD.body.data.accessToken;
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

describe('Staff Management Engine (Phase 15)', () => {
  
  it('1. valid BloodBank creation', async () => {
    const res = await request(app).post('/api/v1/blood-banks').set('Authorization', `Bearer ${superAdminToken}`).send({
      name: 'New Bank', registrationNumber: 'REG-NEW', address: '12345', city: 'City', state: 'State', country: 'Country', postalCode: '12345', contactPhone: '123456', contactEmail: 'new@bank.com'
    });
    expect(res.status).toBe(201);
    expect(res.body.data.name).toBe('New Bank');
  });

  it('2. unauthorized BloodBank creation rejected', async () => {
    const res = await request(app).post('/api/v1/blood-banks').set('Authorization', `Bearer ${bankAdminAToken}`).send({
      name: 'New Bank', registrationNumber: 'REG-NEW', address: '12345', city: 'City', state: 'State', country: 'Country', postalCode: '12345', contactPhone: '123456', contactEmail: 'new@bank.com'
    });
    expect(res.status).toBe(403);
  });

  it('3. BloodBank ownership injection rejected', async () => {
    // Attempting to inject createdBy
    const res = await request(app).post('/api/v1/blood-banks').set('Authorization', `Bearer ${superAdminToken}`).send({
      name: 'New Bank', registrationNumber: 'REG-NEW', address: '12345', city: 'City', state: 'State', country: 'Country', postalCode: '12345', contactPhone: '123456', contactEmail: 'new@bank.com', createdBy: donor._id.toString()
    });
    expect(res.status).toBe(400); // Zod blocks strict extra fields
  });

  it('4. valid Branch creation', async () => {
    const res = await request(app).post(`/api/v1/blood-banks/${bankA._id}/branches`).set('Authorization', `Bearer ${bankAdminAToken}`).send({
      name: 'New Branch', address: '12345', city: 'City', state: 'State', country: 'Country', postalCode: '12345'
    });
    expect(res.status).toBe(201);
    expect(res.body.data.branchCode).toBeDefined();
    expect(res.body.data.bloodBankId).toBe(bankA._id.toString());
  });

  it('5. cross-BloodBank branch injection rejected', async () => {
    const res = await request(app).post(`/api/v1/blood-banks/${bankA._id}/branches`).set('Authorization', `Bearer ${bankAdminBToken}`).send({
      name: 'New Branch', address: '12345', city: 'City', state: 'State', country: 'Country', postalCode: '12345'
    });
    expect(res.status).toBe(403);
  });

  it('6. Branch identifier uniqueness', async () => {
    const res1 = await request(app).post(`/api/v1/blood-banks/${bankA._id}/branches`).set('Authorization', `Bearer ${superAdminToken}`).send({
      name: 'Branch 1', address: '12345', city: 'City', state: 'State', country: 'Country', postalCode: '12345'
    });
    const res2 = await request(app).post(`/api/v1/blood-banks/${bankA._id}/branches`).set('Authorization', `Bearer ${superAdminToken}`).send({
      name: 'Branch 2', address: '12345', city: 'City', state: 'State', country: 'Country', postalCode: '12345'
    });
    expect(res1.body.data.branchCode).not.toBe(res2.body.data.branchCode);
  });

  it('7. valid Staff creation', async () => {
    const res = await request(app).post('/api/v1/staff').set('Authorization', `Bearer ${bankAdminAToken}`).send({
      firstName: 'New', lastName: 'Staff', email: 'newstaff@test.com', phone: '12345', password: 'Password123', role: 'STAFF', branchId: branchA._id.toString()
    });
    if(res.status !== 201) console.log(res.body);
    expect(res.status).toBe(201);
    expect(res.body.data.user).toBeDefined();
    expect(res.body.data.staff).toBeDefined();
    expect(res.body.data.staff.employeeId).toBeDefined();
  });

  it('8. User + Staff atomic creation', async () => {
    await request(app).post('/api/v1/staff').set('Authorization', `Bearer ${superAdminToken}`).send({
      firstName: 'New', lastName: 'Staff', email: 'atomic@test.com', phone: '12345', password: 'Password123', role: 'BLOOD_BANK_ADMIN', bloodBankId: bankA._id.toString()
    });
    const user = await User.findOne({ email: 'atomic@test.com' });
    const staff = await Staff.findOne({ userId: user._id });
    expect(user).not.toBeNull();
    expect(staff).not.toBeNull();
  });

  it('9. staff creation rollback', async () => {
    const auditService = require('../src/services/audit.service');
    const spy = jest.spyOn(auditService, 'createAuditLog').mockRejectedValue(new Error('MOCK_ROLLBACK'));
    
    try {
      await request(app).post('/api/v1/staff').set('Authorization', `Bearer ${superAdminToken}`).send({
        firstName: 'Rollback', lastName: 'Staff', email: 'rollback@test.com', phone: '12345', password: 'Password123', role: 'STAFF', bloodBankId: bankA._id.toString()
      });
      const user = await User.findOne({ email: 'rollback@test.com' });
      expect(user).toBeNull();
    } finally {
      spy.mockRestore();
    }
  });

  it('10. role escalation rejected', async () => {
    const res = await request(app).post('/api/v1/staff').set('Authorization', `Bearer ${bankAdminAToken}`).send({
      firstName: 'New', lastName: 'Admin', email: 'escalate@test.com', phone: '12345', password: 'Password123', role: 'SUPER_ADMIN'
    });
    expect(res.status).toBe(403);
  });

  it('11. SUPER_ADMIN creation restrictions', async () => {
    const res = await request(app).post('/api/v1/staff').set('Authorization', `Bearer ${superAdminToken}`).send({
      firstName: 'New', lastName: 'Super', email: 'newsuper@test.com', phone: '12345', password: 'Password123', role: 'SUPER_ADMIN'
    });
    expect(res.status).toBe(403);
  });

  it('12. staff branch ownership isolation', async () => {
    const res = await request(app).post('/api/v1/staff').set('Authorization', `Bearer ${bankAdminAToken}`).send({
      firstName: 'New', lastName: 'Staff', email: 'cross@test.com', phone: '12345', password: 'Password123', role: 'STAFF', bloodBankId: bankB._id.toString() // Trying to create in another bank
    });
    expect(res.status).toBe(403);
  });

  it('13. staff profile retrieval', async () => {
    const res = await request(app).get('/api/v1/staff/me').set('Authorization', `Bearer ${staffAToken}`);
    expect(res.status).toBe(200);
    expect(res.body.data.employeeId).toBe('EMP-A2');
  });

  it('14. protected staff profile fields cannot be modified', async () => {
    const res = await request(app).patch('/api/v1/staff/me').set('Authorization', `Bearer ${staffAToken}`).send({
      role: 'SUPER_ADMIN', employmentStatus: 'SUSPENDED', designation: 'Manager'
    });
    expect(res.status).toBe(400); // Zod blocks
  });

  it('15. authorized staff status change', async () => {
    const staffRec = await Staff.findOne({ userId: staffA._id });
    const res = await request(app).patch(`/api/v1/staff/${staffRec._id}/status`).set('Authorization', `Bearer ${bankAdminAToken}`).send({
      status: 'SUSPENDED'
    });
    expect(res.status).toBe(200);
    const user = await User.findById(staffA._id);
    expect(user.status).toBe('SUSPENDED');
  });

  it('16. unauthorized staff status change rejected', async () => {
    const staffRec = await Staff.findOne({ userId: staffA._id });
    const res = await request(app).patch(`/api/v1/staff/${staffRec._id}/status`).set('Authorization', `Bearer ${bankAdminBToken}`).send({
      status: 'SUSPENDED'
    });
    expect(res.status).toBe(403);
  });

  it('17. suspended/deactivated staff cannot perform protected operations', async () => {
    const staffRec = await Staff.findOne({ userId: staffA._id });
    await request(app).patch(`/api/v1/staff/${staffRec._id}/status`).set('Authorization', `Bearer ${bankAdminAToken}`).send({
      status: 'SUSPENDED'
    });
    
    // staffAToken should now be blocked by protect middleware
    const res = await request(app).get('/api/v1/staff/me').set('Authorization', `Bearer ${staffAToken}`);
    expect(res.status).toBe(403);
  });

  it('18. administrative staff listing isolation', async () => {
    const resA = await request(app).get('/api/v1/staff').set('Authorization', `Bearer ${bankAdminAToken}`);
    console.log(JSON.stringify(resA.body.data, null, 2));
    expect(resA.body.data.staff.some(s => s.userId.email === 'admina@test.com')).toBe(true);
    expect(resA.body.data.staff.some(s => s.userId.email === 'adminb@test.com')).toBe(false);
  });

  it('19. duplicate/concurrent staff creation', async () => {
    const payload = {
      firstName: 'Double', lastName: 'Staff', email: 'double@test.com', phone: '12345', password: 'Password123', role: 'STAFF', branchId: branchA._id.toString()
    };
    const p1 = request(app).post('/api/v1/staff').set('Authorization', `Bearer ${bankAdminAToken}`).send(payload);
    const p2 = request(app).post('/api/v1/staff').set('Authorization', `Bearer ${bankAdminAToken}`).send(payload);
    
    const [r1, r2] = await Promise.all([p1, p2]);
    const successes = [r1, r2].filter(r => r.status === 201);
    expect(successes.length).toBe(1);
    
    const count = await User.countDocuments({ email: 'double@test.com' });
    expect(count).toBe(1);
  });

  it('20. audit records', async () => {
    const res = await request(app).post('/api/v1/blood-banks').set('Authorization', `Bearer ${superAdminToken}`).send({
      name: 'Audit Bank', registrationNumber: 'REG-AUD', address: '12345', city: 'City', state: 'State', country: 'Country', postalCode: '12345', contactPhone: '123456', contactEmail: 'aud@bank.com'
    });
    
    const audit = await AuditLog.findOne({ action: 'BLOOD_BANK_CREATED', entityId: res.body.data._id });
    expect(audit).not.toBeNull();
  });

});
