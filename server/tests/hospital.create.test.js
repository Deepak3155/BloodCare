const request = require('supertest');
const bcrypt = require('bcrypt');
const app = require('../src/app');
const { User, Hospital, BloodBank, BloodBankBranch, Staff, Donation, BloodUnit, BloodComponent, AuditLog } = require('../src/models');
const { USER_ROLES, USER_STATUS, VERIFICATION_STATUS } = require('../src/constants');
const { runSeedData } = require('../src/scripts/seed');
const { startMongo, stopMongo, clearDatabase } = require('./helpers/mongoTestServer');

jest.setTimeout(120000);

const validHospitalPayload = {
  legalName: 'CityCare Multispeciality Hospital',
  hospitalCode: 'HOS-CITY-01',
  registrationNumber: 'REG-CITY-2026-01',
  licenseNumber: 'LIC-MH-9081',
  authorizedContact: 'Dr. Arjun Singh',
  email: 'ops@citycare.example.com',
  phone: '+91 98765 43210',
  emergencyPhone: '+91 98765 43211',
  emergencyDepartment: true,
  address: 'Sector 14, MG Road',
  city: 'Gurugram',
  state: 'Haryana',
  country: 'India',
  postalCode: '122001',
  latitude: 28.4595,
  longitude: 77.0266,
  status: 'ACTIVE',
};

const loginUser = async ({ email, role, phone, bloodBankId, firstName = 'Test', lastName = 'User' }) => {
  const password = 'Password123';
  const passwordHash = await bcrypt.hash(password, 10);
  const user = await User.create({
    firstName,
    lastName,
    email,
    phone,
    passwordHash,
    role,
    status: USER_STATUS.ACTIVE,
    ...(bloodBankId ? { bloodBankId } : {}),
  });
  const res = await request(app).post('/api/v1/auth/login').send({ email, password });
  return { user, token: res.body.data.accessToken };
};

const createBloodBank = async (name, registrationNumber, createdBy) =>
  BloodBank.create({
    name,
    registrationNumber,
    licenseNumber: `LIC-${registrationNumber}`,
    address: 'Sector 14',
    city: 'Gurugram',
    state: 'Haryana',
    country: 'India',
    postalCode: '122001',
    contactPhone: '+91 98765 00099',
    contactEmail: `${registrationNumber.toLowerCase()}@example.com`,
    createdBy,
  });

describe('Admin Create Hospital Endpoint (POST /api/v1/hospitals)', () => {
  beforeAll(async () => {
    await startMongo();
    await clearDatabase();
  });

  afterAll(async () => {
    await stopMongo();
  });

  beforeEach(async () => {
    await clearDatabase();
  });

  it('creates a hospital facility as SUPER_ADMIN without creating a HOSPITAL login account', async () => {
    const { user: adminUser, token: adminToken } = await loginUser({
      email: 'superadmin@test.com',
      role: USER_ROLES.SUPER_ADMIN,
      phone: '9000000001',
    });

    const userCountBefore = await User.countDocuments();

    const createRes = await request(app)
      .post('/api/v1/hospitals')
      .set('Authorization', `Bearer ${adminToken}`)
      .send(validHospitalPayload);

    expect(createRes.status).toBe(201);
    expect(createRes.body.success).toBe(true);
    expect(createRes.body.data.legalName).toBe(validHospitalPayload.legalName);
    expect(createRes.body.data.hospitalCode).toBe(validHospitalPayload.hospitalCode);
    expect(createRes.body.data.verificationStatus).toBe(VERIFICATION_STATUS.PENDING);
    expect(createRes.body.data.userId).toBeFalsy();

    // No new User account created
    const userCountAfter = await User.countDocuments();
    expect(userCountAfter).toBe(userCountBefore);

    // Appears in GET /api/v1/hospitals
    const listRes = await request(app)
      .get('/api/v1/hospitals')
      .set('Authorization', `Bearer ${adminToken}`);
    expect(listRes.status).toBe(200);
    expect(listRes.body.data.items.some((h) => h.hospitalCode === validHospitalPayload.hospitalCode)).toBe(true);

    // Audit log recorded
    const audit = await AuditLog.findOne({
      entityId: createRes.body.data._id,
      action: 'HOSPITAL_CREATED',
    });
    expect(audit).not.toBeNull();
    expect(String(audit.actorUserId)).toBe(String(adminUser._id));
  });

  it('always creates hospitals with verificationStatus = PENDING even if client requests VERIFIED', async () => {
    const { token: adminToken } = await loginUser({
      email: 'superadmin@test.com',
      role: USER_ROLES.SUPER_ADMIN,
      phone: '9000000001',
    });

    const res = await request(app)
      .post('/api/v1/hospitals')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({
        ...validHospitalPayload,
        verificationStatus: VERIFICATION_STATUS.VERIFIED,
      });

    expect(res.status).toBe(201);
    expect(res.body.data.verificationStatus).toBe(VERIFICATION_STATUS.PENDING);
    expect(res.body.data.verifiedBy).toBeFalsy();
    expect(res.body.data.verifiedAt).toBeFalsy();
  });

  it('allows an assigned BLOOD_BANK_ADMIN to create a hospital scoped to their own bloodBankId', async () => {
    const { user: adminUser } = await loginUser({
      email: 'superadmin@test.com',
      role: USER_ROLES.SUPER_ADMIN,
      phone: '9000000001',
    });
    const bankA = await createBloodBank('Bank A', 'BB-TEST-A', adminUser._id);

    const { token: bbAdminToken } = await loginUser({
      email: 'bbadmin@test.com',
      role: USER_ROLES.BLOOD_BANK_ADMIN,
      phone: '9000000002',
      bloodBankId: bankA._id,
    });

    const res = await request(app)
      .post('/api/v1/hospitals')
      .set('Authorization', `Bearer ${bbAdminToken}`)
      .send({
        ...validHospitalPayload,
        hospitalCode: 'HOS-CITY-02',
        registrationNumber: 'REG-CITY-2026-02',
      });

    expect(res.status).toBe(201);
    expect(res.body.data.hospitalCode).toBe('HOS-CITY-02');
    expect(res.body.data.verificationStatus).toBe(VERIFICATION_STATUS.PENDING);
    expect(String(res.body.data.bloodBankId)).toBe(String(bankA._id));
    expect(res.body.data.userId).toBeFalsy();
  });

  it('rejects an unassigned BLOOD_BANK_ADMIN with 403 Forbidden', async () => {
    const { token: unassignedToken } = await loginUser({
      email: 'unassigned.bbadmin@test.com',
      role: USER_ROLES.BLOOD_BANK_ADMIN,
      phone: '9000000010',
    });

    const res = await request(app)
      .post('/api/v1/hospitals')
      .set('Authorization', `Bearer ${unassignedToken}`)
      .send(validHospitalPayload);

    expect(res.status).toBe(403);
  });

  it('rejects cross-tenant hospital creation by BLOOD_BANK_ADMIN with 403 Forbidden', async () => {
    const { user: adminUser } = await loginUser({
      email: 'superadmin@test.com',
      role: USER_ROLES.SUPER_ADMIN,
      phone: '9000000001',
    });
    const bankA = await createBloodBank('Bank A', 'BB-TEST-A', adminUser._id);
    const bankB = await createBloodBank('Bank B', 'BB-TEST-B', adminUser._id);

    const { token: bbAdminToken } = await loginUser({
      email: 'bbadmin.a@test.com',
      role: USER_ROLES.BLOOD_BANK_ADMIN,
      phone: '9000000011',
      bloodBankId: bankA._id,
    });

    const res = await request(app)
      .post('/api/v1/hospitals')
      .set('Authorization', `Bearer ${bbAdminToken}`)
      .send({
        ...validHospitalPayload,
        bloodBankId: String(bankB._id),
      });

    expect(res.status).toBe(403);
  });

  it('rejects duplicate hospitalCode and duplicate registrationNumber with 409', async () => {
    const { token: adminToken } = await loginUser({
      email: 'superadmin@test.com',
      role: USER_ROLES.SUPER_ADMIN,
      phone: '9000000001',
    });

    const first = await request(app)
      .post('/api/v1/hospitals')
      .set('Authorization', `Bearer ${adminToken}`)
      .send(validHospitalPayload);
    expect(first.status).toBe(201);

    const dupCode = await request(app)
      .post('/api/v1/hospitals')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({
        ...validHospitalPayload,
        registrationNumber: 'REG-DIFFERENT-01',
      });
    expect(dupCode.status).toBe(409);

    const dupReg = await request(app)
      .post('/api/v1/hospitals')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({
        ...validHospitalPayload,
        hospitalCode: 'HOS-DIFFERENT-01',
      });
    expect(dupReg.status).toBe(409);
  });

  it('rejects missing required fields with 400', async () => {
    const { token: adminToken } = await loginUser({
      email: 'superadmin@test.com',
      role: USER_ROLES.SUPER_ADMIN,
      phone: '9000000001',
    });

    const res = await request(app)
      .post('/api/v1/hospitals')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ legalName: 'Incomplete Hospital' });

    expect(res.status).toBe(400);
  });

  it('rejects unauthenticated requests (401) and unauthorized roles (403)', async () => {
    const unauth = await request(app).post('/api/v1/hospitals').send(validHospitalPayload);
    expect(unauth.status).toBe(401);

    for (const [role, phone] of [
      [USER_ROLES.STAFF, '9000000003'],
      [USER_ROLES.HOSPITAL, '9000000004'],
      [USER_ROLES.DONOR, '9000000005'],
    ]) {
      const { token } = await loginUser({
        email: `${role.toLowerCase()}@test.com`,
        role,
        phone,
      });
      const res = await request(app)
        .post('/api/v1/hospitals')
        .set('Authorization', `Bearer ${token}`)
        .send(validHospitalPayload);
      expect(res.status).toBe(403);
    }
  });

  it('verifies a facility-only hospital (no userId) without throwing or altering admin User.status', async () => {
    const { user: adminUser, token: adminToken } = await loginUser({
      email: 'superadmin@test.com',
      role: USER_ROLES.SUPER_ADMIN,
      phone: '9000000001',
    });

    const createRes = await request(app)
      .post('/api/v1/hospitals')
      .set('Authorization', `Bearer ${adminToken}`)
      .send(validHospitalPayload);
    expect(createRes.status).toBe(201);

    const verifyRes = await request(app)
      .patch(`/api/v1/hospitals/${createRes.body.data._id}/verify`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ status: VERIFICATION_STATUS.VERIFIED });

    expect(verifyRes.status).toBe(200);
    expect(verifyRes.body.data.verificationStatus).toBe(VERIFICATION_STATUS.VERIFIED);

    const reloadedAdmin = await User.findById(adminUser._id);
    expect(reloadedAdmin.status).toBe(USER_STATUS.ACTIVE);
  });

  it('preserves manual accounts across repeated seed runs, separates credentials, and links real Donation/BloodUnit/BloodComponent records', async () => {
    const prevAdminPw = process.env.SEED_ADMIN_PASSWORD;
    const prevDemoPw = process.env.SEED_DEMO_PASSWORD;
    try {
      delete process.env.SEED_ADMIN_PASSWORD;
      process.env.SEED_DEMO_PASSWORD = 'DemoTestOnlyPassword99!';

      const manualHash = await bcrypt.hash('ManualStrongPass99!', 10);
      const manualUser = await User.create({
        firstName: 'Manual',
        lastName: 'Admin',
        email: 'manual.owner@example.com',
        phone: '+91 90000 12345',
        passwordHash: manualHash,
        role: USER_ROLES.BLOOD_BANK_ADMIN,
        status: USER_STATUS.ACTIVE,
      });

      // Without SEED_ADMIN_PASSWORD, private SUPER_ADMIN is skipped (not created with a default password)
      const firstRun = await runSeedData();
      expect(firstRun.skippedAccounts).toContain('admin@example.com');
      expect(await User.findOne({ email: 'admin@example.com' })).toBeNull();

      // Now provide SEED_ADMIN_PASSWORD and re-run to test idempotency and preservation
      process.env.SEED_ADMIN_PASSWORD = 'AdminTestOnlyPassword99!';
      const secondRun = await runSeedData();
      const thirdRun = await runSeedData();

      expect(firstRun.roleMismatches).toHaveLength(0);
      expect(secondRun.roleMismatches).toHaveLength(0);
      expect(thirdRun.roleMismatches).toHaveLength(0);
      expect(thirdRun.skippedAccounts).toHaveLength(0);

      // Manual account preserved untouched
      const reloadedManual = await User.findById(manualUser._id).select('+passwordHash');
      expect(reloadedManual).not.toBeNull();
      expect(reloadedManual.email).toBe('manual.owner@example.com');
      expect(reloadedManual.passwordHash).toBe(manualHash);
      expect(reloadedManual.role).toBe(USER_ROLES.BLOOD_BANK_ADMIN);
      expect(reloadedManual.firstName).toBe('Manual');

      // No duplicate designated accounts created
      expect(await User.countDocuments({ email: 'admin@example.com' })).toBe(1);
      expect(await User.countDocuments({ email: 'bloodbank@example.com' })).toBe(1);
      expect(await User.countDocuments({ email: 'staff@example.com' })).toBe(1);
      expect(await User.countDocuments({ email: 'hospital@example.com' })).toBe(1);
      expect(await User.countDocuments({ email: 'donor@example.com' })).toBe(1);

      // Deterministic branch & blood bank linkage
      const mainBank = await BloodBank.findOne({ registrationNumber: 'BB-GGM-2026-001' });
      const mainBranch = await BloodBankBranch.findOne({ bloodBankId: mainBank._id, branchCode: 'CC-B-01' });
      const staffUser = await User.findOne({ email: 'staff@example.com' });
      const staffProfile = await Staff.findOne({ userId: staffUser._id });
      const demoHospital = await Hospital.findOne({ hospitalCode: 'HOSP-GGM-001' });

      expect(String(staffProfile.bloodBankId)).toBe(String(mainBank._id));
      expect(String(staffProfile.branchId)).toBe(String(mainBranch._id));
      expect(String(demoHospital.bloodBankId)).toBe(String(mainBank._id));

      // Valid referential integrity: BloodComponent -> BloodUnit -> Donation
      const sampleComponent = await BloodComponent.findOne({ componentCode: 'PRBC-DEMO-2026-0001' });
      expect(sampleComponent).not.toBeNull();
      const linkedUnit = await BloodUnit.findById(sampleComponent.parentUnitId);
      const linkedDonation = await Donation.findById(sampleComponent.donationId);
      expect(linkedUnit).not.toBeNull();
      expect(linkedDonation).not.toBeNull();
      expect(String(linkedUnit.donationId)).toBe(String(linkedDonation._id));
    } finally {
      if (prevAdminPw === undefined) delete process.env.SEED_ADMIN_PASSWORD;
      else process.env.SEED_ADMIN_PASSWORD = prevAdminPw;
      if (prevDemoPw === undefined) delete process.env.SEED_DEMO_PASSWORD;
      else process.env.SEED_DEMO_PASSWORD = prevDemoPw;
    }
  });

  it('reports role mismatch on a designated demo email without modifying that existing account', async () => {
    const prevAdminPw = process.env.SEED_ADMIN_PASSWORD;
    const prevDemoPw = process.env.SEED_DEMO_PASSWORD;
    try {
      process.env.SEED_ADMIN_PASSWORD = 'AdminTestOnlyPassword99!';
      process.env.SEED_DEMO_PASSWORD = 'DemoTestOnlyPassword99!';

      const originalHash = await bcrypt.hash('KeepMyRole123!', 10);
      await User.create({
        firstName: 'Existing',
        lastName: 'User',
        email: 'staff@example.com',
        phone: '+91 90000 54321',
        passwordHash: originalHash,
        role: USER_ROLES.DONOR,
        status: USER_STATUS.ACTIVE,
      });

      const result = await runSeedData();

      expect(result.roleMismatches).toEqual(
        expect.arrayContaining([
          expect.objectContaining({
            email: 'staff@example.com',
            expected: USER_ROLES.STAFF,
            actual: USER_ROLES.DONOR,
          }),
        ])
      );

      const unchanged = await User.findOne({ email: 'staff@example.com' }).select('+passwordHash');
      expect(unchanged.role).toBe(USER_ROLES.DONOR);
      expect(unchanged.passwordHash).toBe(originalHash);
      expect(await Staff.findOne({ userId: unchanged._id })).toBeNull();
    } finally {
      if (prevAdminPw === undefined) delete process.env.SEED_ADMIN_PASSWORD;
      else process.env.SEED_ADMIN_PASSWORD = prevAdminPw;
      if (prevDemoPw === undefined) delete process.env.SEED_DEMO_PASSWORD;
      else process.env.SEED_DEMO_PASSWORD = prevDemoPw;
    }
  });

  describe('Tenant-scoped Hospital Read Access (GET /api/v1/hospitals & /:id)', () => {
    const setupHospitals = async () => {
      const { user: adminUser, token: adminToken } = await loginUser({
        email: 'superadmin@test.com',
        role: USER_ROLES.SUPER_ADMIN,
        phone: '9000000001',
      });
      const bankA = await createBloodBank('Bank A', 'BB-READ-A', adminUser._id);
      const bankB = await createBloodBank('Bank B', 'BB-READ-B', adminUser._id);

      const { token: bbAdminAToken } = await loginUser({
        email: 'bbadmin.a@test.com',
        role: USER_ROLES.BLOOD_BANK_ADMIN,
        phone: '9000000021',
        bloodBankId: bankA._id,
      });
      const { token: unassignedToken } = await loginUser({
        email: 'bbadmin.none@test.com',
        role: USER_ROLES.BLOOD_BANK_ADMIN,
        phone: '9000000022',
      });

      const hospA = await Hospital.create({
        ...validHospitalPayload,
        hospitalCode: 'HOS-READ-A',
        registrationNumber: 'REG-READ-A',
        bloodBankId: bankA._id,
      });
      const hospB = await Hospital.create({
        ...validHospitalPayload,
        hospitalCode: 'HOS-READ-B',
        registrationNumber: 'REG-READ-B',
        bloodBankId: bankB._id,
      });
      const hospLegacy = await Hospital.create({
        ...validHospitalPayload,
        hospitalCode: 'HOS-READ-LEGACY',
        registrationNumber: 'REG-READ-LEGACY',
      });

      return { adminToken, bbAdminAToken, unassignedToken, hospA, hospB, hospLegacy };
    };

    it('allows SUPER_ADMIN to list all hospitals including legacy/unassigned', async () => {
      const { adminToken } = await setupHospitals();
      const res = await request(app)
        .get('/api/v1/hospitals')
        .set('Authorization', `Bearer ${adminToken}`);

      expect(res.status).toBe(200);
      const codes = res.body.data.items.map((h) => h.hospitalCode);
      expect(codes).toEqual(expect.arrayContaining(['HOS-READ-A', 'HOS-READ-B', 'HOS-READ-LEGACY']));
      expect(res.body.data.pagination.total).toBe(3);
    });

    it('scopes BLOOD_BANK_ADMIN list strictly to their own bloodBankId and excludes legacy/unassigned', async () => {
      const { bbAdminAToken } = await setupHospitals();
      const res = await request(app)
        .get('/api/v1/hospitals')
        .set('Authorization', `Bearer ${bbAdminAToken}`);

      expect(res.status).toBe(200);
      const codes = res.body.data.items.map((h) => h.hospitalCode);
      expect(codes).toEqual(['HOS-READ-A']);
      expect(res.body.data.pagination.total).toBe(1);
    });

    it('rejects unassigned BLOOD_BANK_ADMIN on list and detail endpoints with 403', async () => {
      const { unassignedToken, hospA } = await setupHospitals();

      const listRes = await request(app)
        .get('/api/v1/hospitals')
        .set('Authorization', `Bearer ${unassignedToken}`);
      expect(listRes.status).toBe(403);

      const detailRes = await request(app)
        .get(`/api/v1/hospitals/${hospA._id}`)
        .set('Authorization', `Bearer ${unassignedToken}`);
      expect(detailRes.status).toBe(403);
    });

    it('rejects cross-tenant and legacy/unassigned detail access for BLOOD_BANK_ADMIN with 403', async () => {
      const { bbAdminAToken, hospB, hospLegacy } = await setupHospitals();

      const crossRes = await request(app)
        .get(`/api/v1/hospitals/${hospB._id}`)
        .set('Authorization', `Bearer ${bbAdminAToken}`);
      expect(crossRes.status).toBe(403);

      const legacyRes = await request(app)
        .get(`/api/v1/hospitals/${hospLegacy._id}`)
        .set('Authorization', `Bearer ${bbAdminAToken}`);
      expect(legacyRes.status).toBe(403);
    });

    it('allows BLOOD_BANK_ADMIN to view hospital details belonging to their own bloodBankId', async () => {
      const { bbAdminAToken, hospA } = await setupHospitals();

      const res = await request(app)
        .get(`/api/v1/hospitals/${hospA._id}`)
        .set('Authorization', `Bearer ${bbAdminAToken}`);

      expect(res.status).toBe(200);
      expect(res.body.data.hospitalCode).toBe('HOS-READ-A');
    });
  });
});
