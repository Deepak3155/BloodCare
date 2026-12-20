const mongoose = require('mongoose');
const request = require('supertest');
const app = require('../src/app');
const { User, Donor, Donation, BloodBank, BloodBankBranch, Appointment, BloodUnit, Achievement, DonorAchievement, Sequence, AuditLog, Notification } = require('../src/models');
const { COLLECTION_STATUS, USER_ROLES, DONATION_TYPES, ELIGIBILITY_STATUS } = require('../src/constants');
const bcrypt = require('bcrypt');
const { startMongo, stopMongo, clearDatabase } = require('./helpers/mongoTestServer');

jest.setTimeout(120000);

let donorAToken, donorBToken, staffToken;
let userA, userB, staff, donorA, donorB, bank, branch;
let achievement1, achievement2;
let donationA; // to be used for collecting

const setupData = async () => {
  await clearDatabase();
  await Sequence.create({ _id: 'BloodUnitCode', sequence_value: 0 });
  await Sequence.create({ _id: 'InventoryTransactionCode', sequence_value: 0 });
  
  const salt = await bcrypt.genSalt(10);
  const hashedPassword = await bcrypt.hash('Password123', salt);
  
  userA = await User.create({ firstName: 'User', lastName: 'A', email: 'a@test.com', phone: '111', passwordHash: hashedPassword, role: 'DONOR', status: 'ACTIVE' });
  userB = await User.create({ firstName: 'User', lastName: 'B', email: 'b@test.com', phone: '222', passwordHash: hashedPassword, role: 'DONOR', status: 'ACTIVE' });
  staff = await User.create({ firstName: 'Staff', lastName: 'S', email: 's@test.com', phone: '333', passwordHash: hashedPassword, role: 'STAFF', status: 'ACTIVE' });

  donorA = await Donor.create({
    userId: userA._id, donorCode: 'D-A', dateOfBirth: new Date(), gender: 'MALE', city: 'C', state: 'S', postalCode: '1', donorConsent: true, privacyConsent: true, totalDonations: 0, totalPoints: 0
  });
  donorB = await Donor.create({
    userId: userB._id, donorCode: 'D-B', dateOfBirth: new Date(), gender: 'FEMALE', city: 'C', state: 'S', postalCode: '1', donorConsent: true, privacyConsent: true, totalDonations: 0, totalPoints: 0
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

  achievement1 = await Achievement.create({
    code: 'FIRST_DONATION', name: 'First Donation', points: 10, requirementType: 'DONATION_COUNT', requirementValue: 1, active: true
  });
  achievement2 = await Achievement.create({
    code: 'POINTS_50', name: 'Fifty Points', points: 0, requirementType: 'POINTS', requirementValue: 50, active: true
  });

  donationA = await Donation.create({
    donationCode: 'DON-A', donorId: donorA._id, bloodBankId: bank._id, branchId: branch._id, donationType: DONATION_TYPES.WHOLE_BLOOD, donationDate: new Date(),
    collectionStatus: COLLECTION_STATUS.SCREENING, eligibilityStatus: ELIGIBILITY_STATUS.ELIGIBLE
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

describe('Achievement and Points Workflow (Phase 18)', () => {
  
  it('1. authorized achievement definition creation', async () => {
    const res = await request(app).post('/api/v1/achievements').set('Authorization', `Bearer ${staffToken}`).send({
      code: 'NEW_ACH', name: 'New Ach', requirementType: 'POINTS', requirementValue: 100
    });
    expect(res.status).toBe(201);
    expect(res.body.data.name).toBe('New Ach');
  });

  it('2. donor cannot create achievement definitions', async () => {
    const res = await request(app).post('/api/v1/achievements').set('Authorization', `Bearer ${donorAToken}`).send({
      code: 'HACK', name: 'Hack Ach', requirementType: 'POINTS', requirementValue: 1
    });
    expect(res.status).toBe(403);
  });

  it('3. achievement definition validation', async () => {
    const res = await request(app).post('/api/v1/achievements').set('Authorization', `Bearer ${staffToken}`).send({
      code: 'X' // Too short
    });
    expect(res.status).toBe(400);
  });

  it('4. achievement identifier uniqueness', async () => {
    const res = await request(app).post('/api/v1/achievements').set('Authorization', `Bearer ${staffToken}`).send({
      code: 'FIRST_DONATION', name: 'Dup'
    });
    // Should fail duplicate key on Mongoose schema unique (mapped to 409 or 400)
    expect([400, 409]).toContain(res.status); 
  });

  it('5. valid donor achievement retrieval', async () => {
    const res = await request(app).get('/api/v1/donors/me/achievements').set('Authorization', `Bearer ${donorAToken}`);
    expect(res.status).toBe(200);
    expect(res.body.data.donorAchievements).toEqual([]);
  });

  it('6. donor achievement ownership isolation', async () => {
    await DonorAchievement.create({ donorId: donorA._id, achievementId: achievement1._id });
    const res = await request(app).get('/api/v1/donors/me/achievements').set('Authorization', `Bearer ${donorBToken}`);
    expect(res.body.data.donorAchievements.length).toBe(0);
  });

  it('7. points are awarded only from completed donation', async () => {
    // Complete the donation collection
    const res = await request(app).patch(`/api/v1/donations/${donationA._id}/complete-collection`).set('Authorization', `Bearer ${staffToken}`).send({
      collectionVolume: 450, collectionUnit: 'ml', collectionStartTime: new Date(), collectionEndTime: new Date()
    });
    
    expect(res.status).toBe(200);
    
    const donor = await Donor.findById(donorA._id);
    expect(donor.totalPoints).toBe(50);
  });

  it('8. incomplete donation awards no points', async () => {
    const donor = await Donor.findById(donorA._id);
    expect(donor.totalPoints).toBe(0);
  });

  it('9. cancelled/rejected donation awards no points', async () => {
    const donationC = await Donation.create({
      donationCode: 'DON-C', donorId: donorA._id, bloodBankId: bank._id, branchId: branch._id, donationType: DONATION_TYPES.WHOLE_BLOOD, donationDate: new Date(),
      collectionStatus: COLLECTION_STATUS.SCREENING
    });
    await request(app).post(`/api/v1/donations/${donationC._id}/cancel`).set('Authorization', `Bearer ${staffToken}`).send({ reason: 'TEST' });
    
    const donor = await Donor.findById(donorA._id);
    expect(donor.totalPoints).toBe(0);
  });

  it('10. client cannot inject points', async () => {
    // The collection payload only accepts volume, unit, and times.
    const res = await request(app).patch(`/api/v1/donations/${donationA._id}/complete-collection`).set('Authorization', `Bearer ${staffToken}`).send({
      collectionVolume: 450, collectionUnit: 'ml', collectionStartTime: new Date(), collectionEndTime: new Date(),
      totalPoints: 5000 // Injected
    });
    
    const donor = await Donor.findById(donorA._id);
    expect(donor.totalPoints).toBe(50); // Just standard points, ignored injected
  });

  it('11. client cannot inject donation count', async () => {
    await request(app).patch(`/api/v1/donations/${donationA._id}/complete-collection`).set('Authorization', `Bearer ${staffToken}`).send({
      collectionVolume: 450, collectionUnit: 'ml', collectionStartTime: new Date(), collectionEndTime: new Date(),
      totalDonations: 100 // Injected
    });
    const donor = await Donor.findById(donorA._id);
    expect(donor.totalDonations).toBe(1);
  });

  it('12. completed donation awards points exactly once', async () => {
    await request(app).patch(`/api/v1/donations/${donationA._id}/complete-collection`).set('Authorization', `Bearer ${staffToken}`).send({
      collectionVolume: 450, collectionUnit: 'ml', collectionStartTime: new Date(), collectionEndTime: new Date()
    });
    
    // Attempt complete again
    const res2 = await request(app).patch(`/api/v1/donations/${donationA._id}/complete-collection`).set('Authorization', `Bearer ${staffToken}`).send({
      collectionVolume: 450, collectionUnit: 'ml', collectionStartTime: new Date(), collectionEndTime: new Date()
    });
    expect(res2.status).toBe(400); // Donation already completed
    
    const donor = await Donor.findById(donorA._id);
    expect(donor.totalPoints).toBe(50);
  });

  it('13. applicable achievement is earned', async () => {
    await request(app).patch(`/api/v1/donations/${donationA._id}/complete-collection`).set('Authorization', `Bearer ${staffToken}`).send({
      collectionVolume: 450, collectionUnit: 'ml', collectionStartTime: new Date(), collectionEndTime: new Date()
    });
    
    const achievements = await DonorAchievement.find({ donorId: donorA._id });
    expect(achievements.length).toBe(2); // Should earn FIRST_DONATION (1 donation) and POINTS_50 (50 points)
  });

  it('14. repeated evaluation is idempotent', async () => {
    await request(app).patch(`/api/v1/donations/${donationA._id}/complete-collection`).set('Authorization', `Bearer ${staffToken}`).send({
      collectionVolume: 450, collectionUnit: 'ml', collectionStartTime: new Date(), collectionEndTime: new Date()
    });
    
    // Manually run processing again (simulating repeated evaluate call)
    const achievementService = require('../src/services/achievement.service');
    const don = await Donation.findById(donationA._id);
    const donUser = await Donor.findById(donorA._id);
    
    const session = await mongoose.startSession();
    session.startTransaction();
    await achievementService.processDonationAchievements(don, donUser, { session });
    await session.commitTransaction();
    session.endSession();
    
    const achievements = await DonorAchievement.find({ donorId: donorA._id });
    expect(achievements.length).toBe(2); // No duplicates
  });

  it('15. concurrent processing of same donation produces one award', async () => {
    // Both call complete at same time
    const p1 = request(app).patch(`/api/v1/donations/${donationA._id}/complete-collection`).set('Authorization', `Bearer ${staffToken}`).send({
      collectionVolume: 450, collectionUnit: 'ml', collectionStartTime: new Date(), collectionEndTime: new Date()
    });
    const p2 = request(app).patch(`/api/v1/donations/${donationA._id}/complete-collection`).set('Authorization', `Bearer ${staffToken}`).send({
      collectionVolume: 450, collectionUnit: 'ml', collectionStartTime: new Date(), collectionEndTime: new Date()
    });
    
    await Promise.all([p1, p2]);
    const donor = await Donor.findById(donorA._id);
    expect(donor.totalPoints).toBe(50); // Awarded once
    
    const count = await DonorAchievement.countDocuments({ donorId: donorA._id, achievementId: achievement1._id });
    expect(count).toBe(1);
  });

  it('16. achievement notification created exactly once', async () => {
    await request(app).patch(`/api/v1/donations/${donationA._id}/complete-collection`).set('Authorization', `Bearer ${staffToken}`).send({
      collectionVolume: 450, collectionUnit: 'ml', collectionStartTime: new Date(), collectionEndTime: new Date()
    });
    
    const count = await Notification.countDocuments({ relatedEntityId: achievement1._id, userId: userA._id });
    expect(count).toBe(1);
  });

  it('17. audit record created correctly', async () => {
    await request(app).patch(`/api/v1/donations/${donationA._id}/complete-collection`).set('Authorization', `Bearer ${staffToken}`).send({
      collectionVolume: 450, collectionUnit: 'ml', collectionStartTime: new Date(), collectionEndTime: new Date()
    });
    
    const audit = await AuditLog.findOne({ action: 'DONOR_POINTS_AWARDED', entityId: donorA._id });
    expect(audit).not.toBeNull();
  });

  it('18. transaction rollback', async () => {
    const notificationService = require('../src/services/notification.service');
    const spy = jest.spyOn(notificationService, 'createNotification').mockRejectedValue(new Error('MOCK_ROLLBACK'));
    
    await request(app).patch(`/api/v1/donations/${donationA._id}/complete-collection`).set('Authorization', `Bearer ${staffToken}`).send({
      collectionVolume: 450, collectionUnit: 'ml', collectionStartTime: new Date(), collectionEndTime: new Date()
    });
    
    const donor = await Donor.findById(donorA._id);
    expect(donor.totalPoints).toBe(0); // Rolled back points
    expect(donor.totalDonations).toBe(0); // Rolled back donation completion
    
    const count = await DonorAchievement.countDocuments({ donorId: donorA._id });
    expect(count).toBe(0); // No achievements
    
    spy.mockRestore();
  });

  it('19. donor recognition summary', async () => {
    await request(app).patch(`/api/v1/donations/${donationA._id}/complete-collection`).set('Authorization', `Bearer ${staffToken}`).send({
      collectionVolume: 450, collectionUnit: 'ml', collectionStartTime: new Date(), collectionEndTime: new Date()
    });
    
    const res = await request(app).get('/api/v1/donors/me/recognition').set('Authorization', `Bearer ${donorAToken}`);
    expect(res.status).toBe(200);
    expect(res.body.data.totalPoints).toBe(50);
    expect(res.body.data.totalDonations).toBe(1);
    expect(res.body.data.earnedAchievementsCount).toBe(2);
  });

  it('20. protected achievement fields cannot be modified', async () => {
    // Only name, description, icon, points, requirementType, requirementValue, active.
    // Ensure we cannot inject random stuff in patch
    const res = await request(app).patch(`/api/v1/achievements/${achievement1._id}`).set('Authorization', `Bearer ${staffToken}`).send({
      points: 20, hackedField: 'YES'
    });
    // Zod .strict() rejects the payload completely with 400
    expect(res.status).toBe(400);
  });

  it('21. donor cannot manually mark achievement earned', async () => {
    // Attempt to post to achievements or anywhere
    const res = await request(app).post(`/api/v1/donors/me/achievements`).set('Authorization', `Bearer ${donorAToken}`).send({
      achievementId: achievement1._id
    });
    expect([403, 404]).toContain(res.status); // Route doesn't exist for posting donor achievements manually, caught by catch-all or admin guard
  });

  it('22. cross-donor achievement access rejected', async () => {
    await request(app).patch(`/api/v1/donations/${donationA._id}/complete-collection`).set('Authorization', `Bearer ${staffToken}`).send({
      collectionVolume: 450, collectionUnit: 'ml', collectionStartTime: new Date(), collectionEndTime: new Date()
    });
    
    const res = await request(app).get('/api/v1/donors/me/recognition').set('Authorization', `Bearer ${donorBToken}`);
    expect(res.body.data.totalPoints).toBe(0);
  });

  it('23. duplicate donor-achievement prevented', async () => {
    await DonorAchievement.create({ donorId: donorA._id, achievementId: achievement1._id });
    
    // Now trigger completion which should evaluate FIRST_DONATION but skip it
    await request(app).patch(`/api/v1/donations/${donationA._id}/complete-collection`).set('Authorization', `Bearer ${staffToken}`).send({
      collectionVolume: 450, collectionUnit: 'ml', collectionStartTime: new Date(), collectionEndTime: new Date()
    });
    
    const count = await DonorAchievement.countDocuments({ donorId: donorA._id, achievementId: achievement1._id });
    expect(count).toBe(1); // Still 1
  });

  it('24. points remain consistent after concurrent requests', async () => {
    const p1 = request(app).patch(`/api/v1/donations/${donationA._id}/complete-collection`).set('Authorization', `Bearer ${staffToken}`).send({
      collectionVolume: 450, collectionUnit: 'ml', collectionStartTime: new Date(), collectionEndTime: new Date()
    });
    const p2 = request(app).patch(`/api/v1/donations/${donationA._id}/complete-collection`).set('Authorization', `Bearer ${staffToken}`).send({
      collectionVolume: 450, collectionUnit: 'ml', collectionStartTime: new Date(), collectionEndTime: new Date()
    });
    
    await Promise.all([p1, p2]);
    const donor = await Donor.findById(donorA._id);
    expect(donor.totalPoints).toBe(50); // Ensure no double points
  });

});
