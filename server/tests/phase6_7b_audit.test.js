const request = require('supertest');
const mongoose = require('mongoose');
const jwt = require('jsonwebtoken');
const { startMongo, stopMongo } = require('./helpers/mongoTestServer');
const app = require('../src/app');
const {
  User,
  BloodBank,
  BloodBankBranch,
  BloodComponent,
  BloodUnit,
  BloodRequest,
  BloodReservation,
  BloodIssue,
  Hospital,
  Patient,
  Appointment,
  Donation,
  DonorScreening,
  Donor,
  Token,
  AuditLog
} = require('../src/models');
const {
  USER_ROLES,
  USER_STATUS,
  BLOOD_UNIT_STATUS,
  RESERVATION_STATUS,
  REQUEST_STATUS,
  APPOINTMENT_STATUS,
  VERIFICATION_STATUS,
  BLOOD_GROUPS
} = require('../src/constants');
const jwtUtils = require('../src/utils/jwt');
const { hashPassword } = require('../src/utils/password');

describe('Phase 6.7B — Final Clinical Integrity, Production Configuration & Deployment Security Audit', () => {
  let bankA;
  let branchA;
  let hospitalA;
  let patientA;
  let staffA, staffAToken;
  let superAdminUser, superAdminToken;
  let activeDonorUser, activeDonorRecord, activeDonorToken;
  let inactiveUser, suspendedUser, pendingUser;

  beforeAll(async () => {
    await startMongo();

    // 1. Blood Bank & Branch
    bankA = await BloodBank.create({
      registrationNumber: 'REG-67B-A',
      name: 'City Central Blood Bank 67B',
      licenseNumber: 'LIC-67B-A',
      category: 'GOVERNMENT',
      address: 'Main Road 67B, Metropolis',
      city: 'Metropolis',
      state: 'Karnataka',
      country: 'India',
      postalCode: '560001',
      contactEmail: 'contact67b@bloodbank.org',
      contactPhone: '9876543210',
      status: 'ACTIVE'
    });

    branchA = await BloodBankBranch.create({
      bloodBankId: bankA._id,
      branchCode: 'BRA-67B-01',
      name: 'Branch 67B',
      phone: '9876543211',
      address: 'Branch St 67B',
      city: 'Metropolis',
      state: 'Karnataka',
      country: 'India',
      postalCode: '560001',
      isActive: true
    });

    // 2. Hospital & Patient
    const hospitalUser = await User.create({
      email: 'hosp.67b@example.com',
      passwordHash: await hashPassword('Password123!'),
      firstName: 'Hospital',
      lastName: 'Admin67B',
      role: USER_ROLES.HOSPITAL,
      status: USER_STATUS.ACTIVE
    });

    hospitalA = await Hospital.create({
      userId: hospitalUser._id,
      hospitalCode: 'HSP-67B-001',
      legalName: 'Memorial Hospital 67B',
      registrationNumber: 'HOSP-REG-67B',
      licenseNumber: 'HOSP-LIC-67B',
      address: 'Hospital Way',
      city: 'Metropolis',
      state: 'Karnataka',
      country: 'India',
      postalCode: '560001',
      phone: '9876543212',
      email: 'hosp67b@example.com',
      verificationStatus: VERIFICATION_STATUS.VERIFIED,
      status: 'ACTIVE'
    });

    patientA = await Patient.create({
      patientCode: 'PAT-67B-001',
      hospitalId: hospitalA._id,
      firstName: 'Pamela',
      lastName: 'Patient',
      dateOfBirth: new Date('1990-05-15'),
      gender: 'FEMALE',
      bloodGroup: BLOOD_GROUPS.O_POSITIVE,
      rhFactor: 'POSITIVE',
      contactPhone: '9988776655'
    });

    // 3. Staff & Super Admin
    staffA = await User.create({
      email: 'staff.67b@bloodbank.org',
      passwordHash: await hashPassword('Password123!'),
      firstName: 'Sam',
      lastName: 'Staff',
      role: USER_ROLES.STAFF,
      bloodBankId: bankA._id,
      branchId: branchA._id,
      status: USER_STATUS.ACTIVE
    });
    staffAToken = jwtUtils.generateAccessToken(staffA);

    superAdminUser = await User.create({
      email: 'superadmin.67b@bloodbank.org',
      passwordHash: await hashPassword('Password123!'),
      firstName: 'Super',
      lastName: 'Admin',
      role: USER_ROLES.SUPER_ADMIN,
      status: USER_STATUS.ACTIVE
    });
    superAdminToken = jwtUtils.generateAccessToken(superAdminUser);

    // 4. Accounts in various statuses
    inactiveUser = await User.create({
      email: 'inactive.67b@bloodbank.org',
      passwordHash: await hashPassword('Password123!'),
      firstName: 'Ian',
      lastName: 'Inactive',
      role: USER_ROLES.STAFF,
      status: USER_STATUS.INACTIVE
    });

    suspendedUser = await User.create({
      email: 'suspended.67b@bloodbank.org',
      passwordHash: await hashPassword('Password123!'),
      firstName: 'Sue',
      lastName: 'Suspended',
      role: USER_ROLES.STAFF,
      status: USER_STATUS.SUSPENDED
    });

    pendingUser = await User.create({
      email: 'pending.67b@bloodbank.org',
      passwordHash: await hashPassword('Password123!'),
      firstName: 'Pete',
      lastName: 'Pending',
      role: USER_ROLES.STAFF,
      status: USER_STATUS.PENDING_VERIFICATION
    });

    // 5. Active Donor
    activeDonorUser = await User.create({
      email: 'donor.67b@example.com',
      passwordHash: await hashPassword('Password123!'),
      firstName: 'Dave',
      lastName: 'Donor',
      phone: '9876543299',
      role: USER_ROLES.DONOR,
      status: USER_STATUS.ACTIVE
    });

    activeDonorRecord = await Donor.create({
      userId: activeDonorUser._id,
      donorCode: 'DNR-67B-001',
      firstName: 'Dave',
      lastName: 'Donor',
      dateOfBirth: new Date('1994-08-20'),
      gender: 'MALE',
      bloodGroup: BLOOD_GROUPS.O_POSITIVE,
      rhFactor: 'POSITIVE',
      contactPhone: '9876543299',
      email: 'donor.67b@example.com',
      city: 'Metropolis',
      state: 'Karnataka',
      country: 'India',
      postalCode: '560001',
      privacyConsent: true,
      donorConsent: true,
      status: 'ACTIVE'
    });
    activeDonorToken = jwtUtils.generateAccessToken(activeDonorUser);
  }, 30000);

  afterAll(async () => {
    await stopMongo();
  }, 30000);

  // =========================================================================
  // 1. Production Authentication & Session Hardening
  // =========================================================================
  describe('1. Production Authentication & Session Security', () => {
    it('rejects login attempts for INACTIVE accounts with HTTP 403', async () => {
      const res = await request(app)
        .post('/api/v1/auth/login')
        .send({ email: 'inactive.67b@bloodbank.org', password: 'Password123!' });
      expect(res.status).toBe(403);
      expect(res.body.message).toMatch(/inactive or suspended/i);
    });

    it('rejects login attempts for SUSPENDED accounts with HTTP 403', async () => {
      const res = await request(app)
        .post('/api/v1/auth/login')
        .send({ email: 'suspended.67b@bloodbank.org', password: 'Password123!' });
      expect(res.status).toBe(403);
      expect(res.body.message).toMatch(/inactive or suspended/i);
    });

    it('rejects login attempts for PENDING_VERIFICATION accounts with HTTP 403', async () => {
      const res = await request(app)
        .post('/api/v1/auth/login')
        .send({ email: 'pending.67b@bloodbank.org', password: 'Password123!' });
      expect(res.status).toBe(403);
      expect(res.body.message).toMatch(/pending verification/i);
    });

    it('rejects refresh token attempts for non-active accounts with HTTP 403', async () => {
      const tokenService = require('../src/services/token.service');
      const sessionService = require('../src/services/session.service');
      const session = await sessionService.createSession(inactiveUser._id, '127.0.0.1', 'jest-agent');
      const inactiveRefresh = jwtUtils.generateRefreshToken(inactiveUser, session._id);
      const expiresAt = new Date(Date.now() + 7 * 86400000);
      await tokenService.createRefreshToken(inactiveUser._id, session._id, inactiveRefresh, expiresAt, '127.0.0.1', 'jest-agent');

      const res = await request(app)
        .post('/api/v1/auth/refresh')
        .set('Cookie', [`jwt=${inactiveRefresh}`]);
      expect(res.status).toBe(403);
    });

    it('rejects JWT signed with algorithm "none" (algorithm confusion protection)', async () => {
      // Craft an unverified token with algorithm 'none'
      const unsignedPayload = { sub: staffA._id.toString(), role: staffA.role };
      const forgedToken = jwt.sign(unsignedPayload, '', { algorithm: 'none' });

      const res = await request(app)
        .get('/api/v1/auth/me')
        .set('Authorization', `Bearer ${forgedToken}`);
      expect(res.status).toBe(401);
    });

    it('rejects JWT with expired lifetime with HTTP 401', async () => {
      const expiredToken = jwt.sign(
        { sub: staffA._id.toString(), role: staffA.role },
        process.env.JWT_ACCESS_SECRET,
        { algorithm: 'HS256', expiresIn: '-1s' }
      );

      const res = await request(app)
        .get('/api/v1/auth/me')
        .set('Authorization', `Bearer ${expiredToken}`);
      expect(res.status).toBe(401);
      expect(res.body.message).toMatch(/expired/i);
    });

    it('enforces single-use password reset tokens (cannot be reused)', async () => {
      const tokenService = require('../src/services/token.service');
      const resetTokenRaw = tokenService.generateRandomToken();
      const tokenHash = tokenService.hashToken(resetTokenRaw);

      await Token.create({
        userId: activeDonorUser._id,
        tokenHash,
        type: 'PASSWORD_RESET',
        expiresAt: new Date(Date.now() + 10 * 60 * 1000)
      });

      // First reset: must succeed
      const res1 = await request(app)
        .post('/api/v1/auth/reset-password')
        .send({ token: resetTokenRaw, newPassword: 'NewPassword123!' });
      expect(res1.status).toBe(200);

      // Second reset attempt with same token: must be rejected (400)
      const res2 = await request(app)
        .post('/api/v1/auth/reset-password')
        .send({ token: resetTokenRaw, newPassword: 'AnotherPassword123!' });
      expect(res2.status).toBe(400);
      expect(res2.body.message).toMatch(/invalid or expired/i);
    });

    it('never leaks passwordHash in API responses', async () => {
      const res = await request(app)
        .get('/api/v1/auth/me')
        .set('Authorization', `Bearer ${staffAToken}`);
      expect(res.status).toBe(200);
      expect(res.body.data.user.passwordHash).toBeUndefined();
      expect(res.body.data.user.password).toBeUndefined();
    });
  });

  // =========================================================================
  // 2. Database Constraints & Multi-Tenant Inventory Integrity
  // =========================================================================
  describe('2. Database Constraints & Inventory Invariants', () => {
    it('enforces partial unique index on BloodReservation (cannot have two ACTIVE reservations on same component)', async () => {
      const comp = await BloodComponent.create({
        componentCode: 'CMP-67B-UNIQ',
        parentUnitId: new mongoose.Types.ObjectId(),
        donationId: new mongoose.Types.ObjectId(),
        donorId: activeDonorRecord._id,
        bloodBankId: bankA._id,
        branchId: branchA._id,
        componentType: 'PRBC',
        bloodGroup: BLOOD_GROUPS.O_POSITIVE,
        rhFactor: 'POSITIVE',
        volume: 300,
        volumeUnit: 'ml',
        status: BLOOD_UNIT_STATUS.RESERVED,
        preparationDate: new Date(),
        expiryDate: new Date(Date.now() + 10 * 86400000)
      });

      const reqA = await BloodRequest.create({
        requestCode: 'REQ-67B-UNIQ',
        hospitalId: hospitalA._id,
        patientId: patientA._id,
        requestedBy: staffA._id,
        bloodBankId: bankA._id,
        branchId: branchA._id,
        bloodGroup: BLOOD_GROUPS.O_POSITIVE,
        rhFactor: 'POSITIVE',
        componentType: 'PRBC',
        unitsRequested: 1,
        status: REQUEST_STATUS.RESERVED,
        requiredBy: new Date(Date.now() + 86400000)
      });

      // Create first active reservation
      await BloodReservation.create({
        reservationCode: 'RES-67B-UNIQ-1',
        bloodRequestId: reqA._id,
        hospitalId: hospitalA._id,
        patientId: patientA._id,
        componentId: comp._id,
        reservedBy: staffA._id,
        expiresAt: new Date(Date.now() + 3600000),
        status: RESERVATION_STATUS.ACTIVE
      });

      // Attempting to create a second ACTIVE reservation directly in MongoDB must trigger unique index error (code 11000)
      let duplicateError = null;
      try {
        await BloodReservation.create({
          reservationCode: 'RES-67B-UNIQ-2',
          bloodRequestId: reqA._id,
          hospitalId: hospitalA._id,
          patientId: patientA._id,
          componentId: comp._id,
          reservedBy: staffA._id,
          expiresAt: new Date(Date.now() + 3600000),
          status: RESERVATION_STATUS.ACTIVE
        });
      } catch (err) {
        duplicateError = err;
      }
      expect(duplicateError).not.toBeNull();
      expect(duplicateError.code).toBe(11000);
    });

    it('enforces partial unique index on BloodIssue (cannot issue same component more than once)', async () => {
      const comp = await BloodComponent.create({
        componentCode: 'CMP-67B-ISS-UNIQ',
        parentUnitId: new mongoose.Types.ObjectId(),
        donationId: new mongoose.Types.ObjectId(),
        donorId: activeDonorRecord._id,
        bloodBankId: bankA._id,
        branchId: branchA._id,
        componentType: 'PRBC',
        bloodGroup: BLOOD_GROUPS.O_POSITIVE,
        rhFactor: 'POSITIVE',
        volume: 280,
        volumeUnit: 'ml',
        status: BLOOD_UNIT_STATUS.ISSUED,
        preparationDate: new Date(),
        expiryDate: new Date(Date.now() + 10 * 86400000)
      });

      const reqRecord = await BloodRequest.create({
        requestCode: 'REQ-67B-ISS-UNIQ',
        hospitalId: hospitalA._id,
        patientId: patientA._id,
        requestedBy: staffA._id,
        bloodBankId: bankA._id,
        branchId: branchA._id,
        bloodGroup: BLOOD_GROUPS.O_POSITIVE,
        rhFactor: 'POSITIVE',
        componentType: 'PRBC',
        unitsRequested: 1,
        status: REQUEST_STATUS.RESERVED,
        requiredBy: new Date(Date.now() + 86400000)
      });

      // Create first BloodIssue
      await BloodIssue.create({
        issueCode: 'ISS-67B-UNIQ-1',
        bloodRequestId: reqRecord._id,
        hospitalId: hospitalA._id,
        patientId: patientA._id,
        componentId: comp._id,
        issuedBy: staffA._id
      });

      // Attempt second BloodIssue on same componentId -> must fail unique index check
      let dupIssueErr = null;
      try {
        await BloodIssue.create({
          issueCode: 'ISS-67B-UNIQ-2',
          bloodRequestId: reqRecord._id,
          hospitalId: hospitalA._id,
          patientId: patientA._id,
          componentId: comp._id,
          issuedBy: staffA._id
        });
      } catch (err) {
        dupIssueErr = err;
      }
      expect(dupIssueErr).not.toBeNull();
      expect(dupIssueErr.code).toBe(11000);
    });

    it('rejects issue of an expired blood component with HTTP 400', async () => {
      const expiredComp = await BloodComponent.create({
        componentCode: 'CMP-67B-EXP',
        parentUnitId: new mongoose.Types.ObjectId(),
        donationId: new mongoose.Types.ObjectId(),
        donorId: activeDonorRecord._id,
        bloodBankId: bankA._id,
        branchId: branchA._id,
        componentType: 'PRBC',
        bloodGroup: BLOOD_GROUPS.O_POSITIVE,
        rhFactor: 'POSITIVE',
        volume: 300,
        volumeUnit: 'ml',
        status: BLOOD_UNIT_STATUS.RESERVED,
        preparationDate: new Date(Date.now() - 40 * 86400000),
        expiryDate: new Date(Date.now() - 5 * 86400000) // Expired 5 days ago!
      });

      const reqA = await BloodRequest.create({
        requestCode: 'REQ-67B-EXP',
        hospitalId: hospitalA._id,
        patientId: patientA._id,
        requestedBy: staffA._id,
        bloodBankId: bankA._id,
        branchId: branchA._id,
        bloodGroup: BLOOD_GROUPS.O_POSITIVE,
        rhFactor: 'POSITIVE',
        componentType: 'PRBC',
        unitsRequested: 1,
        status: REQUEST_STATUS.RESERVED,
        requiredBy: new Date(Date.now() + 86400000)
      });

      const resA = await BloodReservation.create({
        reservationCode: 'RES-67B-EXP',
        bloodRequestId: reqA._id,
        hospitalId: hospitalA._id,
        patientId: patientA._id,
        componentId: expiredComp._id,
        reservedBy: staffA._id,
        expiresAt: new Date(Date.now() + 3600000),
        status: RESERVATION_STATUS.ACTIVE
      });

      const res = await request(app)
        .post('/api/v1/inventory/issues')
        .set('Authorization', `Bearer ${staffAToken}`)
        .send({
          reservationId: resA._id.toString(),
          componentId: expiredComp._id.toString()
        });

      expect(res.status).toBe(400);
      expect(res.body.message).toMatch(/expired/i);
    });
  });

  // =========================================================================
  // 3. Clinical Eligibility & Quality Protection
  // =========================================================================
  describe('3. Clinical Eligibility & Threshold Safeguards', () => {
    it('rejects donor screening clearance when Hemoglobin < 12.5 g/dL', async () => {
      const appt = await Appointment.create({
        appointmentCode: 'APT-67B-CLIN-1',
        donorId: activeDonorRecord._id,
        bloodBankId: bankA._id,
        branchId: branchA._id,
        appointmentType: 'WHOLE_BLOOD',
        appointmentDate: new Date(),
        status: APPOINTMENT_STATUS.CHECKED_IN
      });

      const screening = await DonorScreening.create({
        screeningCode: 'SCR-67B-CLIN-1',
        donorId: activeDonorRecord._id,
        appointmentId: appt._id,
        conductedBy: staffA._id,
        vitals: { hemoglobin: 11.8, weight: 65, bloodPressure: '120/80' }, // Hb below 12.5!
        screeningOutcome: 'PENDING'
      });

      const res = await request(app)
        .patch(`/api/v1/screenings/${screening._id}/decision`)
        .set('Authorization', `Bearer ${staffAToken}`)
        .send({ screeningOutcome: 'ELIGIBLE', notes: 'Attempting to clear low Hb donor' });

      expect(res.status).toBe(400);
      expect(res.body.message).toMatch(/hemoglobin.*12\.5/i);
    });

    it('rejects donor screening clearance when Weight < 45 kg', async () => {
      const appt = await Appointment.create({
        appointmentCode: 'APT-67B-CLIN-2',
        donorId: activeDonorRecord._id,
        bloodBankId: bankA._id,
        branchId: branchA._id,
        appointmentType: 'WHOLE_BLOOD',
        appointmentDate: new Date(),
        status: APPOINTMENT_STATUS.CHECKED_IN
      });

      const screening = await DonorScreening.create({
        screeningCode: 'SCR-67B-CLIN-2',
        donorId: activeDonorRecord._id,
        appointmentId: appt._id,
        conductedBy: staffA._id,
        vitals: { hemoglobin: 14.0, weight: 42, bloodPressure: '120/80' }, // Weight below 45kg!
        screeningOutcome: 'PENDING'
      });

      const res = await request(app)
        .patch(`/api/v1/screenings/${screening._id}/decision`)
        .set('Authorization', `Bearer ${staffAToken}`)
        .send({ screeningOutcome: 'ELIGIBLE', notes: 'Attempting to clear underweight donor' });

      expect(res.status).toBe(400);
      expect(res.body.message).toMatch(/weight.*45/i);
    });

    it('under-collected whole blood units (< 300 mL) cannot be separated into components', async () => {
      const underCollectedUnit = await BloodUnit.create({
        unitCode: 'UNT-67B-UNDER-SEP',
        bloodBankId: bankA._id,
        branchId: branchA._id,
        currentOwnerType: 'BLOOD_BANK',
        currentOwnerId: bankA._id,
        donationId: new mongoose.Types.ObjectId(),
        donorId: activeDonorRecord._id,
        bloodGroup: BLOOD_GROUPS.O_POSITIVE,
        rhFactor: 'POSITIVE',
        status: BLOOD_UNIT_STATUS.AVAILABLE,
        volume: 280, // Under-collected!
        collectionDate: new Date(),
        expiryDate: new Date(Date.now() + 35 * 86400000)
      });

      const res = await request(app)
        .post(`/api/v1/laboratory/units/${underCollectedUnit._id}/separate-components`)
        .set('Authorization', `Bearer ${staffAToken}`)
        .send({
          components: [{ componentType: 'PRBC', volume: 200 }]
        });

      expect(res.status).toBe(400);
      expect(res.body.message).toMatch(/below 300ml threshold/i);
    });
  });

  // =========================================================================
  // 4. API Input Validation & Error Response Sanitization
  // =========================================================================
  describe('4. API Input Validation & Sanitization', () => {
    it('rejects malformed JSON or invalid schema parameters with HTTP 422/400', async () => {
      const res = await request(app)
        .post('/api/v1/auth/login')
        .send({ email: 'not-an-email', password: '' });
      expect([400, 422]).toContain(res.status);
      expect(res.body.success).toBe(false);
    });

    it('sanitizes 500 error messages and hides stack traces in production mode', async () => {
      const origEnv = process.env.NODE_ENV;
      process.env.NODE_ENV = 'production';

      const errorHandler = require('../src/middleware/errorHandler');
      let capturedStatusCode = null;
      let capturedBody = null;

      const mockRes = {
        status: (code) => {
          capturedStatusCode = code;
          return mockRes;
        },
        json: (payload) => {
          capturedBody = payload;
          return mockRes;
        }
      };

      const serverErr = new Error('Sensitive DB connection stack: connection timed out at 10.0.0.12');
      serverErr.statusCode = 500;

      errorHandler(serverErr, {}, mockRes, () => {});

      expect(capturedStatusCode).toBe(500);
      expect(capturedBody.message).toBe('Something went wrong');
      expect(JSON.stringify(capturedBody)).not.toContain('10.0.0.12');
      expect(capturedBody.stack).toBeUndefined();

      process.env.NODE_ENV = origEnv;
    });

    it('records immutable audit logs for critical administrative operations', async () => {
      const auditCountBefore = await AuditLog.countDocuments({ action: 'USER_REGISTERED' });

      await request(app)
        .post('/api/v1/auth/register')
        .send({
          firstName: 'Audit',
          lastName: 'TestUser',
          email: 'audit.testuser@example.com',
          phone: '9876540011',
          password: 'Password123!'
        });

      const auditCountAfter = await AuditLog.countDocuments({ action: 'USER_REGISTERED' });
      expect(auditCountAfter).toBeGreaterThan(auditCountBefore);
    });
  });
});
