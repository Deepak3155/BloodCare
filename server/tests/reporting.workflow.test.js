const mongoose = require('mongoose');
const request = require('supertest');
const app = require('../src/app');
const {
  User, Donor, Donation, BloodComponent, BloodRequest, BloodTransfer,
  EmergencyRequest, Hospital, DonationCamp, MonetaryDonation, Achievement, DonorAchievement, BloodBank, BloodBankBranch
} = require('../src/models');
const bcrypt = require('bcrypt');
const { startMongo, stopMongo, clearDatabase } = require('./helpers/mongoTestServer');

jest.setTimeout(120000);

let adminToken, staffToken, donorToken, hospitalToken;
let userAdmin, userStaff, userDonor, userHospital;
let bank, branch1, branch2;

const setupData = async () => {
  await clearDatabase();
  
  const salt = await bcrypt.genSalt(10);
  const hashedPassword = await bcrypt.hash('Password123', salt);

  bank = await BloodBank.create({ name: 'Bank', registrationNumber: 'REG-1', address: '123', city: 'C', state: 'S', country: 'C', postalCode: '1', contactPhone: '1', contactEmail: 'b@b.com' });
  branch1 = await BloodBankBranch.create({ bloodBankId: bank._id, name: 'Branch 1', branchCode: 'BR-1', address: '123', city: 'C', state: 'S', country: 'C', postalCode: '1' });
  branch2 = await BloodBankBranch.create({ bloodBankId: bank._id, name: 'Branch 2', branchCode: 'BR-2', address: '123', city: 'C', state: 'S', country: 'C', postalCode: '1' });

  userAdmin = await User.create({ firstName: 'Admin', lastName: 'A', email: 'admin@test.com', phone: '111', passwordHash: hashedPassword, role: 'SUPER_ADMIN', status: 'ACTIVE' });
  userStaff = await User.create({ firstName: 'Staff', lastName: 'S', email: 'staff@test.com', phone: '222', passwordHash: hashedPassword, role: 'STAFF', status: 'ACTIVE', bloodBankId: bank._id, branchId: branch1._id });
  userDonor = await User.create({ firstName: 'Donor', lastName: 'D', email: 'donor@test.com', phone: '333', passwordHash: hashedPassword, role: 'DONOR', status: 'ACTIVE' });
  userHospital = await User.create({ firstName: 'Hospital', lastName: 'H', email: 'hosp@test.com', phone: '444', passwordHash: hashedPassword, role: 'HOSPITAL', status: 'ACTIVE' });

  // Generate tokens directly for ease
  const getLogin = async (email) => (await request(app).post('/api/v1/auth/login').send({ email, password: 'Password123' })).body.data.accessToken;
  adminToken = await getLogin('admin@test.com');
  staffToken = await getLogin('staff@test.com');
  donorToken = await getLogin('donor@test.com');
  hospitalToken = await getLogin('hosp@test.com');

  // Seed data
  await Donor.create({ userId: userDonor._id, donorCode: 'D-1', dateOfBirth: new Date(), gender: 'MALE', city: 'C', state: 'S', postalCode: '1', donorConsent: true, privacyConsent: true, totalDonations: 10, totalPoints: 100, bloodGroup: 'O_POSITIVE' });
  
  await Donation.create([
    { donationCode: 'DON-1', donorId: userDonor._id, bloodBankId: bank._id, branchId: branch1._id, donationType: 'WHOLE_BLOOD', collectionStatus: 'COLLECTED', collectionVolume: 450, bloodGroup: 'O_POSITIVE', donationDate: new Date() },
    { donationCode: 'DON-2', donorId: userDonor._id, bloodBankId: bank._id, branchId: branch2._id, donationType: 'WHOLE_BLOOD', collectionStatus: 'COLLECTED', collectionVolume: 450, bloodGroup: 'A_POSITIVE', donationDate: new Date() },
    { donationCode: 'DON-3', donorId: userDonor._id, bloodBankId: bank._id, branchId: branch1._id, donationType: 'WHOLE_BLOOD', collectionStatus: 'FAILED', collectionVolume: 0, bloodGroup: 'B_POSITIVE', donationDate: new Date() }
  ]);

  await BloodComponent.create([
    { componentCode: 'COMP-1', bloodBankId: bank._id, branchId: branch1._id, componentType: 'PRBC', bloodGroup: 'O_POSITIVE', rhFactor: 'POSITIVE', status: 'AVAILABLE', volume: 200, expiryDate: new Date(Date.now() + 100000), preparationDate: new Date(), donorId: userDonor._id, donationId: new mongoose.Types.ObjectId(), parentUnitId: new mongoose.Types.ObjectId() },
    { componentCode: 'COMP-2', bloodBankId: bank._id, branchId: branch1._id, componentType: 'PRBC', bloodGroup: 'O_POSITIVE', rhFactor: 'POSITIVE', status: 'QUARANTINED', volume: 200, expiryDate: new Date(Date.now() + 100000), preparationDate: new Date(), donorId: userDonor._id, donationId: new mongoose.Types.ObjectId(), parentUnitId: new mongoose.Types.ObjectId() },
    { componentCode: 'COMP-3', bloodBankId: bank._id, branchId: branch2._id, componentType: 'PLASMA', bloodGroup: 'A_POSITIVE', rhFactor: 'POSITIVE', status: 'AVAILABLE', volume: 200, expiryDate: new Date(Date.now() + 100000), preparationDate: new Date(), donorId: userDonor._id, donationId: new mongoose.Types.ObjectId(), parentUnitId: new mongoose.Types.ObjectId() }
  ]);

  await BloodRequest.create([
    { requestCode: 'REQ-1', bloodBankId: bank._id, branchId: branch1._id, status: 'SUBMITTED', priority: 'NORMAL', requiredBy: new Date(), unitsRequested: 1, componentType: 'PRBC', rhFactor: 'POSITIVE', bloodGroup: 'O_POSITIVE', requestedBy: userHospital._id, patientId: new mongoose.Types.ObjectId(), hospitalId: new mongoose.Types.ObjectId() },
    { requestCode: 'REQ-2', bloodBankId: bank._id, branchId: branch2._id, status: 'FULFILLED', priority: 'EMERGENCY', requiredBy: new Date(), unitsRequested: 1, componentType: 'PRBC', rhFactor: 'POSITIVE', bloodGroup: 'O_POSITIVE', requestedBy: userHospital._id, patientId: new mongoose.Types.ObjectId(), hospitalId: new mongoose.Types.ObjectId() }
  ]);

  await EmergencyRequest.create([
    { emergencyCode: 'EMERG-1', bloodBankId: bank._id, branchId: branch1._id, status: 'CLOSED', unitsRequired: 2, bloodGroup: 'O_POSITIVE', requestedBy: userHospital._id, hospitalId: new mongoose.Types.ObjectId(), patientId: new mongoose.Types.ObjectId(), requiredBy: new Date(), componentType: 'PRBC', rhFactor: 'POSITIVE', severity: 'HIGH' },
    { emergencyCode: 'EMERG-2', bloodBankId: bank._id, branchId: branch1._id, status: 'OPEN', unitsRequired: 1, bloodGroup: 'A_POSITIVE', requestedBy: userHospital._id, hospitalId: new mongoose.Types.ObjectId(), patientId: new mongoose.Types.ObjectId(), requiredBy: new Date(), componentType: 'PRBC', rhFactor: 'POSITIVE', severity: 'CRITICAL' }
  ]);

  await BloodTransfer.create([
    { transferCode: 'TX-1', sourceBloodBankId: bank._id, sourceBranchId: branch1._id, destinationBloodBankId: bank._id, destinationBranchId: branch2._id, status: 'DISPATCHED' },
    { transferCode: 'TX-2', sourceBloodBankId: bank._id, sourceBranchId: branch2._id, destinationBloodBankId: bank._id, destinationBranchId: branch1._id, status: 'RECEIVED' }
  ]);

  await Hospital.create([
    { userId: userHospital._id, hospitalCode: 'HOSP-1', legalName: 'Hosp Legal', name: 'Hosp', registrationNumber: 'REG-1', verificationStatus: 'VERIFIED', address: '1', city: 'C', state: 'S', country: 'C', postalCode: '1', contactEmail: 'h@h.com', contactPhone: '1', email: 'h@h.com', phone: '1' }
  ]);

  await DonationCamp.create([
    { campCode: 'CAMP-1', name: 'Camp', bloodBankId: bank._id, branchId: branch1._id, status: 'COMPLETED', expectedDonors: 100, bookedCount: 50, startDate: new Date(), endDate: new Date(), address: '1', city: '1', state: '1', country: '1', postalCode: '1' }
  ]);

  await MonetaryDonation.create([
    { donationCode: 'MON-1', donorName: 'John', amount: 100, currency: 'USD', status: 'COMPLETED' },
    { donationCode: 'MON-2', donorName: 'John', amount: 50, currency: 'USD', status: 'FAILED' }
  ]);

  const ach = await Achievement.create({ code: 'A1', name: 'Ach 1', active: true });
  await DonorAchievement.create({ donorId: userDonor._id, achievementId: ach._id });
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

describe('Reporting Workflow (Phase 19)', () => {
  
  it('1. dashboard report returns authoritative metrics', async () => {
    const res = await request(app).get('/api/v1/reports/dashboard').set('Authorization', `Bearer ${adminToken}`);
    expect(res.status).toBe(200);
    expect(res.body.data.totalDonors).toBe(1);
    expect(res.body.data.donationsCompleted).toBe(2); // 2 collected, 1 rejected
    expect(res.body.data.availableComponents).toBe(2); // 2 available, 1 quarantined
    expect(res.body.data.pendingRequests).toBe(1); // 1 submitted, 1 fulfilled
    expect(res.body.data.revenue[0].total).toBe(100); // 1 completed (100), 1 failed (50)
  });

  it('2. dashboard respects RBAC (Staff scoped to Branch 1)', async () => {
    const res = await request(app).get('/api/v1/reports/dashboard').set('Authorization', `Bearer ${staffToken}`);
    expect(res.status).toBe(200);
    expect(res.body.data.donationsCompleted).toBe(1); // Only DON-1 in Branch 1
    expect(res.body.data.availableComponents).toBe(1); // Only COMP-1 in Branch 1
    expect(res.body.data.pendingRequests).toBe(1); // Only REQ-1 in Branch 1
  });

  it('3. branch scope isolation via filter', async () => {
    const res = await request(app).get(`/api/v1/reports/dashboard?branchId=${branch2._id}`).set('Authorization', `Bearer ${adminToken}`);
    expect(res.status).toBe(200);
    expect(res.body.data.donationsCompleted).toBe(1); // Branch 2
  });

  it('4. inventory report correctly separates statuses', async () => {
    const res = await request(app).get('/api/v1/reports/inventory').set('Authorization', `Bearer ${adminToken}`);
    expect(res.status).toBe(200);
    const quarantined = res.body.data.find(x => x.status === 'QUARANTINED');
    const available = res.body.data.find(x => x.status === 'AVAILABLE' && x.bloodGroup === 'O_POSITIVE');
    expect(quarantined.count).toBe(1);
    expect(available.count).toBe(1);
  });

  it('5. inventory report excludes quarantined/testing/rejected inventory from available totals in dashboard', async () => {
    const res = await request(app).get('/api/v1/reports/dashboard').set('Authorization', `Bearer ${adminToken}`);
    expect(res.body.data.availableComponents).toBe(2); // Out of 3 total components
  });

  it('6. donation report date filtering', async () => {
    const tomorrow = new Date(Date.now() + 86400000).toISOString();
    const res = await request(app).get(`/api/v1/reports/donations?startDate=${tomorrow}`).set('Authorization', `Bearer ${adminToken}`);
    expect(res.status).toBe(200);
    expect(res.body.data.length).toBe(0);
  });

  it('7. donation report branch filtering', async () => {
    const res = await request(app).get(`/api/v1/reports/donations?branchId=${branch2._id}`).set('Authorization', `Bearer ${adminToken}`);
    expect(res.status).toBe(200);
    expect(res.body.data.length).toBe(1);
    expect(res.body.data[0]._id.bloodGroup).toBe('A_POSITIVE');
  });

  it('8. blood-request status aggregation', async () => {
    const res = await request(app).get('/api/v1/reports/blood-requests').set('Authorization', `Bearer ${adminToken}`);
    expect(res.status).toBe(200);
    expect(res.body.data.length).toBe(2); // SUBMITTED and FULFILLED
  });

  it('9. emergency-request aggregation', async () => {
    const res = await request(app).get('/api/v1/reports/emergency-requests').set('Authorization', `Bearer ${adminToken}`);
    expect(res.status).toBe(200);
    expect(res.body.data.find(x => x._id.status === 'CLOSED').unitsRequired).toBe(2);
  });

  it('10. transfer aggregation', async () => {
    const res = await request(app).get('/api/v1/reports/transfers').set('Authorization', `Bearer ${staffToken}`);
    expect(res.status).toBe(200);
    // Staff in Branch 1 sees transfers where source or destination is Branch 1 (which is both of them)
    expect(res.body.data.length).toBe(2); 
  });

  it('11. donor aggregate report', async () => {
    const res = await request(app).get('/api/v1/reports/donors').set('Authorization', `Bearer ${adminToken}`);
    expect(res.status).toBe(200);
    expect(res.body.data[0].totalDonations).toBe(10);
    expect(res.body.data[0].avgPoints).toBe(100);
  });

  it('12. camp utilization report', async () => {
    const res = await request(app).get('/api/v1/reports/donation-camps').set('Authorization', `Bearer ${adminToken}`);
    expect(res.status).toBe(200);
    expect(res.body.data[0].totalCapacity).toBe(100);
    expect(res.body.data[0].totalBooked).toBe(50);
  });

  it('13. hospital aggregate report', async () => {
    const res = await request(app).get('/api/v1/reports/hospitals').set('Authorization', `Bearer ${adminToken}`);
    expect(res.status).toBe(200);
    expect(res.body.data[0]._id).toBe('VERIFIED');
    expect(res.body.data[0].count).toBe(1);
  });

  it('14. monetary report counts only successful payments', async () => {
    const res = await request(app).get('/api/v1/reports/monetary-donations').set('Authorization', `Bearer ${adminToken}`);
    expect(res.status).toBe(200);
    expect(res.body.data.length).toBe(1);
    expect(res.body.data[0].totalAmount).toBe(100);
  });

  it('15. failed/pending payments excluded from successful monetary totals', async () => {
    const res = await request(app).get('/api/v1/reports/dashboard').set('Authorization', `Bearer ${adminToken}`);
    expect(res.body.data.revenue[0].total).toBe(100); // Excludes the 50 FAILED
  });

  it('16. achievement/points report', async () => {
    const res = await request(app).get('/api/v1/reports/achievements').set('Authorization', `Bearer ${adminToken}`);
    expect(res.status).toBe(200);
    expect(res.body.data[0].name).toBe('Ach 1');
    expect(res.body.data[0].earnedCount).toBe(1);
  });

  it('17. invalid date range rejected', async () => {
    const from = new Date(Date.now() + 86400000).toISOString();
    const to = new Date().toISOString();
    const res = await request(app).get(`/api/v1/reports/donations?startDate=${from}&endDate=${to}`).set('Authorization', `Bearer ${adminToken}`);
    expect(res.status).toBe(400); // validation error
  });

  it('18. invalid filter rejected', async () => {
    const res = await request(app).get('/api/v1/reports/donations?bloodGroup=INVALID').set('Authorization', `Bearer ${adminToken}`);
    expect(res.status).toBe(400); // strict enum check
  });

  it('19. raw MongoDB operator injection rejected', async () => {
    const res = await request(app).get('/api/v1/reports/donations?bloodGroup[$ne]=O_POSITIVE').set('Authorization', `Bearer ${adminToken}`);
    expect(res.status).toBe(400); // strict zod block
  });

  it('20. donor cannot access administrative global reports', async () => {
    const res = await request(app).get('/api/v1/reports/dashboard').set('Authorization', `Bearer ${donorToken}`);
    expect(res.status).toBe(403);
  });

  it('21. hospital cannot access another hospital\'s report / admin reports', async () => {
    const res = await request(app).get('/api/v1/reports/hospitals').set('Authorization', `Bearer ${hospitalToken}`);
    expect(res.status).toBe(403);
  });

  it('22. report does not expose sensitive personal/payment fields', async () => {
    const res = await request(app).get('/api/v1/reports/donors').set('Authorization', `Bearer ${adminToken}`);
    expect(res.body.data[0].password).toBeUndefined();
    expect(res.body.data[0].email).toBeUndefined();
  });

  it('23. empty dataset returns safe zero/empty results', async () => {
    const from = new Date(Date.now() + 10000000000).toISOString();
    const res = await request(app).get(`/api/v1/reports/dashboard?startDate=${from}`).set('Authorization', `Bearer ${adminToken}`);
    expect(res.status).toBe(200);
    expect(res.body.data.totalDonors).toBe(0);
    expect(res.body.data.revenue).toEqual([]);
  });

  it('24. report values match authoritative database state (Read-Only Check)', async () => {
    await request(app).get('/api/v1/reports/dashboard').set('Authorization', `Bearer ${adminToken}`);
    // State remains unmodified
    const dbCheck = await Donation.countDocuments({ collectionStatus: 'COLLECTED' });
    expect(dbCheck).toBe(2);
  });
});
