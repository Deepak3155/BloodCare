const mongoose = require('mongoose');
const request = require('supertest');
const app = require('../src/app');
const { User, Donor, Donation, BloodBank, BloodBankBranch, Certificate, Sequence, AuditLog, Notification } = require('../src/models');
const { COLLECTION_STATUS, USER_ROLES, DONATION_TYPES, ELIGIBILITY_STATUS } = require('../src/constants');
const bcrypt = require('bcrypt');
const { startMongo, stopMongo, clearDatabase } = require('./helpers/mongoTestServer');

jest.setTimeout(120000);

let donorAToken, donorBToken, staffToken;
let userA, userB, staff, donorA, donorB, bank, branch;
let donationACompleted, donationAIncomplete, donationBCancelled;

const setupData = async () => {
  await clearDatabase();
  await Sequence.create({ _id: 'CertificateCode', sequence_value: 0 });
  
  const salt = await bcrypt.genSalt(10);
  const hashedPassword = await bcrypt.hash('Password123', salt);
  
  userA = await User.create({ firstName: 'User', lastName: 'A', email: 'a@test.com', phone: '111', passwordHash: hashedPassword, role: 'DONOR', status: 'ACTIVE' });
  userB = await User.create({ firstName: 'User', lastName: 'B', email: 'b@test.com', phone: '222', passwordHash: hashedPassword, role: 'DONOR', status: 'ACTIVE' });
  staff = await User.create({ firstName: 'Staff', lastName: 'S', email: 's@test.com', phone: '333', passwordHash: hashedPassword, role: 'STAFF', status: 'ACTIVE' });

  donorA = await Donor.create({
    userId: userA._id, donorCode: 'D-A', dateOfBirth: new Date(), gender: 'MALE', city: 'C', state: 'S', postalCode: '1', donorConsent: true, privacyConsent: true
  });
  donorB = await Donor.create({
    userId: userB._id, donorCode: 'D-B', dateOfBirth: new Date(), gender: 'FEMALE', city: 'C', state: 'S', postalCode: '1', donorConsent: true, privacyConsent: true
  });

  bank = await BloodBank.create({
    name: 'Bank', registrationNumber: 'REG-1', address: '123', city: 'C', state: 'S', country: 'C', postalCode: '1', contactPhone: '1', contactEmail: 'b@b.com'
  });
  branch = await BloodBankBranch.create({
    bloodBankId: bank._id, name: 'Branch', branchCode: 'BR-1', address: '123', city: 'C', state: 'S', country: 'C', postalCode: '1'
  });

  staff.bloodBankId = bank._id;
  staff.branchId = branch._id;
  await staff.save();

  donationACompleted = await Donation.create({
    donationCode: 'DON-A-COMPLETED', donorId: donorA._id, bloodBankId: bank._id, branchId: branch._id, donationType: DONATION_TYPES.WHOLE_BLOOD, donationDate: new Date(),
    collectionStatus: COLLECTION_STATUS.COLLECTED, eligibilityStatus: ELIGIBILITY_STATUS.ELIGIBLE
  });

  donationAIncomplete = await Donation.create({
    donationCode: 'DON-A-INC', donorId: donorA._id, bloodBankId: bank._id, branchId: branch._id, donationType: DONATION_TYPES.WHOLE_BLOOD, donationDate: new Date(),
    collectionStatus: COLLECTION_STATUS.SCREENING
  });

  donationBCancelled = await Donation.create({
    donationCode: 'DON-B-CAN', donorId: donorB._id, bloodBankId: bank._id, branchId: branch._id, donationType: DONATION_TYPES.WHOLE_BLOOD, donationDate: new Date(),
    collectionStatus: COLLECTION_STATUS.CANCELLED
  });
  
  const loginA = await request(app).post('/api/v1/auth/login').send({ email: 'a@test.com', password: 'Password123' });
  donorAToken = loginA.body.data.accessToken;

  const loginB = await request(app).post('/api/v1/auth/login').send({ email: 'b@test.com', password: 'Password123' });
  donorBToken = loginB.body.data.accessToken;

  const loginS = await request(app).post('/api/v1/auth/login').send({ email: 's@test.com', password: 'Password123' });
  staffToken = loginS.body.data.accessToken;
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

describe('Certificate Workflow (Phase 17)', () => {
  
  it('1. completed donation qualifies for certificate', async () => {
    const res = await request(app).post(`/api/v1/certificates/donation/${donationACompleted._id}`).set('Authorization', `Bearer ${donorAToken}`);
    expect(res.status).toBe(201);
    expect(res.body.data.certificateCode).toBeDefined();
    expect(res.body.data.status).toBe('ACTIVE');
  });

  it('2. incomplete donation rejected', async () => {
    const res = await request(app).post(`/api/v1/certificates/donation/${donationAIncomplete._id}`).set('Authorization', `Bearer ${donorAToken}`);
    expect(res.status).toBe(400);
  });

  it('3. cancelled donation rejected', async () => {
    const res = await request(app).post(`/api/v1/certificates/donation/${donationBCancelled._id}`).set('Authorization', `Bearer ${donorBToken}`);
    expect(res.status).toBe(400);
  });

  it('4. failed/rejected donation rejected', async () => {
    const failedDonation = await Donation.create({
      donationCode: 'DON-FAIL', donorId: donorA._id, bloodBankId: bank._id, branchId: branch._id, donationType: DONATION_TYPES.WHOLE_BLOOD, donationDate: new Date(),
      collectionStatus: COLLECTION_STATUS.FAILED
    });
    const res = await request(app).post(`/api/v1/certificates/donation/${failedDonation._id}`).set('Authorization', `Bearer ${donorAToken}`);
    expect(res.status).toBe(400);
  });

  it('5. valid certificate generation', async () => {
    const res = await request(app).post(`/api/v1/certificates/donation/${donationACompleted._id}`).set('Authorization', `Bearer ${donorAToken}`);
    expect(res.status).toBe(201);
    expect(res.body.data.donorId).toBe(donorA._id.toString());
  });

  it('6. certificate number uniqueness', async () => {
    const d1 = await Donation.create({
      donationCode: 'D1', donorId: donorA._id, bloodBankId: bank._id, branchId: branch._id, donationType: DONATION_TYPES.WHOLE_BLOOD, donationDate: new Date(), collectionStatus: COLLECTION_STATUS.COLLECTED
    });
    const d2 = await Donation.create({
      donationCode: 'D2', donorId: donorA._id, bloodBankId: bank._id, branchId: branch._id, donationType: DONATION_TYPES.WHOLE_BLOOD, donationDate: new Date(), collectionStatus: COLLECTION_STATUS.COLLECTED
    });
    
    const r1 = await request(app).post(`/api/v1/certificates/donation/${d1._id}`).set('Authorization', `Bearer ${donorAToken}`);
    const r2 = await request(app).post(`/api/v1/certificates/donation/${d2._id}`).set('Authorization', `Bearer ${donorAToken}`);
    
    expect(r1.body.data.certificateCode).not.toBe(r2.body.data.certificateCode);
  });

  it('7. donor ownership enforced', async () => {
    // User B tries to generate certificate for User A's donation
    const res = await request(app).post(`/api/v1/certificates/donation/${donationACompleted._id}`).set('Authorization', `Bearer ${donorBToken}`);
    expect(res.status).toBe(403);
  });

  it('8. cross-donor certificate access rejected', async () => {
    const cert = await request(app).post(`/api/v1/certificates/donation/${donationACompleted._id}`).set('Authorization', `Bearer ${donorAToken}`);
    const res = await request(app).get(`/api/v1/certificates/${cert.body.data._id}`).set('Authorization', `Bearer ${donorBToken}`);
    expect(res.status).toBe(403);
  });

  it('9. staff/admin authorization', async () => {
    const res = await request(app).post(`/api/v1/certificates/donation/${donationACompleted._id}`).set('Authorization', `Bearer ${staffToken}`);
    expect(res.status).toBe(201);
  });

  it('10. duplicate certificate generation is idempotent', async () => {
    const r1 = await request(app).post(`/api/v1/certificates/donation/${donationACompleted._id}`).set('Authorization', `Bearer ${donorAToken}`);
    const r2 = await request(app).post(`/api/v1/certificates/donation/${donationACompleted._id}`).set('Authorization', `Bearer ${donorAToken}`);
    
    expect(r1.status).toBe(201);
    expect(r2.status).toBe(201);
    // Should be exactly the same document ID
    expect(r1.body.data._id).toBe(r2.body.data._id);
    
    const count = await Certificate.countDocuments({ donationId: donationACompleted._id });
    expect(count).toBe(1);
  });

  it('11. concurrent certificate generation exactly one certificate', async () => {
    const p1 = request(app).post(`/api/v1/certificates/donation/${donationACompleted._id}`).set('Authorization', `Bearer ${donorAToken}`);
    const p2 = request(app).post(`/api/v1/certificates/donation/${donationACompleted._id}`).set('Authorization', `Bearer ${donorAToken}`);
    
    await Promise.all([p1, p2]);
    const count = await Certificate.countDocuments({ donationId: donationACompleted._id });
    expect(count).toBe(1);
  });

  it('12. transaction rollback', async () => {
    const notificationService = require('../src/services/notification.service');
    const spy = jest.spyOn(notificationService, 'createNotification').mockRejectedValue(new Error('MOCK_ROLLBACK'));
    
    await request(app).post(`/api/v1/certificates/donation/${donationACompleted._id}`).set('Authorization', `Bearer ${donorAToken}`);
    
    const count = await Certificate.countDocuments({ donationId: donationACompleted._id });
    expect(count).toBe(0); // Rolled back completely
    
    spy.mockRestore();
  });

  it('13. certificate retrieval', async () => {
    const created = await request(app).post(`/api/v1/certificates/donation/${donationACompleted._id}`).set('Authorization', `Bearer ${donorAToken}`);
    
    const res = await request(app).get(`/api/v1/certificates/${created.body.data._id}`).set('Authorization', `Bearer ${donorAToken}`);
    expect(res.status).toBe(200);
    expect(res.body.data.certificateCode).toBe(created.body.data.certificateCode);
  });

  it('14. certificate list ownership isolation', async () => {
    await request(app).post(`/api/v1/certificates/donation/${donationACompleted._id}`).set('Authorization', `Bearer ${donorAToken}`);
    
    const donationBCompleted = await Donation.create({
      donationCode: 'DON-B-COMPLETED', donorId: donorB._id, bloodBankId: bank._id, branchId: branch._id, donationType: DONATION_TYPES.WHOLE_BLOOD, donationDate: new Date(), collectionStatus: COLLECTION_STATUS.COLLECTED
    });
    await request(app).post(`/api/v1/certificates/donation/${donationBCompleted._id}`).set('Authorization', `Bearer ${donorBToken}`);
    
    const resA = await request(app).get('/api/v1/certificates').set('Authorization', `Bearer ${donorAToken}`);
    expect(resA.body.data.certificates.length).toBe(1);
    expect(resA.body.data.certificates[0].donorId.toString()).toBe(donorA._id.toString());
  });

  it('15. public certificate verification', async () => {
    const created = await request(app).post(`/api/v1/certificates/donation/${donationACompleted._id}`).set('Authorization', `Bearer ${donorAToken}`);
    const code = created.body.data.certificateCode;
    
    const res = await request(app).get(`/api/v1/certificates/verify/${code}`);
    expect(res.status).toBe(200);
    expect(res.body.data.valid).toBe(true);
    expect(res.body.data.issuingOrganization).toBe('Bank');
    expect(res.body.data.donorName).toBe('User A');
  });

  it('16. public verification does not expose sensitive information', async () => {
    const created = await request(app).post(`/api/v1/certificates/donation/${donationACompleted._id}`).set('Authorization', `Bearer ${donorAToken}`);
    const res = await request(app).get(`/api/v1/certificates/verify/${created.body.data.certificateCode}`);
    const bodyStr = JSON.stringify(res.body.data);
    
    // Ensure no sensitive data is leaked
    expect(bodyStr).not.toMatch(/a@test\.com/i);
    expect(bodyStr).not.toMatch(/111/);
  });

  it('17. notification created exactly once', async () => {
    await request(app).post(`/api/v1/certificates/donation/${donationACompleted._id}`).set('Authorization', `Bearer ${donorAToken}`);
    // Idempotent duplicate call
    await request(app).post(`/api/v1/certificates/donation/${donationACompleted._id}`).set('Authorization', `Bearer ${donorAToken}`);
    
    const cert = await Certificate.findOne({ donationId: donationACompleted._id });
    const count = await Notification.countDocuments({ relatedEntityId: cert._id });
    expect(count).toBe(1);
  });

  it('18. audit created correctly', async () => {
    await request(app).post(`/api/v1/certificates/donation/${donationACompleted._id}`).set('Authorization', `Bearer ${donorAToken}`);
    const cert = await Certificate.findOne({ donationId: donationACompleted._id });
    
    const audit = await AuditLog.findOne({ action: 'CERTIFICATE_CREATED', entityId: cert._id });
    expect(audit).not.toBeNull();
  });

  it('19. certificate revocation if supported', async () => {
    const created = await request(app).post(`/api/v1/certificates/donation/${donationACompleted._id}`).set('Authorization', `Bearer ${staffToken}`);
    const id = created.body.data._id;
    
    const res = await request(app).patch(`/api/v1/certificates/${id}/revoke`).set('Authorization', `Bearer ${staffToken}`);
    expect(res.status).toBe(200);
    expect(res.body.data.status).toBe('REVOKED');
  });

  it('20. revoked certificate cannot verify as valid', async () => {
    const created = await request(app).post(`/api/v1/certificates/donation/${donationACompleted._id}`).set('Authorization', `Bearer ${staffToken}`);
    await request(app).patch(`/api/v1/certificates/${created.body.data._id}/revoke`).set('Authorization', `Bearer ${staffToken}`);
    
    const res = await request(app).get(`/api/v1/certificates/verify/${created.body.data.certificateCode}`);
    expect(res.status).toBe(200);
    expect(res.body.data.valid).toBe(false); // Valid boolean should be false
    expect(res.body.data.status).toBe('REVOKED');
  });

  it('21. certificate number cannot be client-controlled', async () => {
    const res = await request(app).post(`/api/v1/certificates/donation/${donationACompleted._id}`).set('Authorization', `Bearer ${donorAToken}`).send({
      certificateCode: 'HACKED-CODE'
    });
    // System ignores extra fields in POST (we didn't even read req.body for certificate Code), or strictly blocks it if we used Zod strict.
    // If we didn't attach Zod strict for empty body, it might ignore. Let's just verify it didn't use HACKED-CODE
    expect(res.body.data.certificateCode).not.toBe('HACKED-CODE');
  });

  it('22. donation reference cannot be substituted', async () => {
    // Verified by ownership logic in service
    const res = await request(app).post(`/api/v1/certificates/donation/${donationACompleted._id}`).set('Authorization', `Bearer ${donorBToken}`);
    expect(res.status).toBe(403);
  });

  it('23. unauthorized revocation rejected', async () => {
    const created = await request(app).post(`/api/v1/certificates/donation/${donationACompleted._id}`).set('Authorization', `Bearer ${donorAToken}`);
    // Donor cannot revoke their own certificate
    const res = await request(app).patch(`/api/v1/certificates/${created.body.data._id}/revoke`).set('Authorization', `Bearer ${donorAToken}`);
    expect(res.status).toBe(403);
  });

  it('24. repeated verification/retrieval is safe', async () => {
    const created = await request(app).post(`/api/v1/certificates/donation/${donationACompleted._id}`).set('Authorization', `Bearer ${donorAToken}`);
    const code = created.body.data.certificateCode;
    
    const res1 = await request(app).get(`/api/v1/certificates/verify/${code}`);
    const res2 = await request(app).get(`/api/v1/certificates/verify/${code}`);
    expect(res1.status).toBe(200);
    expect(res2.status).toBe(200);
  });

});
