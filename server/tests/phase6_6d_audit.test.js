/**
 * Phase 6.6D — Final Privacy, Concurrency & Regression Verification Test Suite
 * 
 * Verifies:
 * 1. Donor Privacy — Field-Level Authorization:
 *    - SUPER_ADMIN receives masked email and masked phone by default.
 *    - STAFF can access unmasked contact details ONLY when operationally authorized within assigned branch scope.
 *    - STAFF cross-branch access attempt is denied with HTTP 403 and audited (UNAUTHORIZED_DONOR_ACCESS_ATTEMPT).
 *    - BLOOD_BANK_ADMIN within assigned blood bank scope receives unmasked contact details.
 *    - BLOOD_BANK_ADMIN cross-facility access attempt is denied with HTTP 403 and audited.
 *    - HOSPITAL user access to donor records is strictly denied with HTTP 403 and audited.
 *    - Donors accessing their own profile (/api/donors/me or isOwner) receive unmasked contact details.
 *    - Bulk donor directory listing (/api/donors) masks email and phone by default to protect against harvesting.
 * 2. Duplicate Registration & Concurrency — Database Integrity:
 *    - Case-insensitive email normalization and pre-check return HTTP 409.
 *    - Phone normalization (+91, leading 0, spaces) and duplicate prevention return HTTP 409.
 *    - Concurrent race conditions on registration trigger MongoDB unique index (code 11000) and map cleanly to HTTP 409.
 * 3. Platelet RhD Exception Authorization:
 *    - Rejects simple boolean-only bypass flag (allowRhIncompatibleWithRhIG: true).
 *    - Rejects incomplete exception authorization object (missing rationale, missing medical director approval).
 *    - Accepts fully structured exception authorization ({ authorizedBy, clinicalRationale, rhIgConsideration, medicalDirectorApproval: true }).
 *    - Reservation service records immutable PLATELET_RHD_EXCEPTION_AUTHORIZED audit log.
 * 4. Clinical Compatibility Regression:
 *    - PRBC, Plasma, Platelets, Cryoprecipitate, and Whole Blood matrices.
 *    - Rejection of unsupported LTOWB without titration qualification.
 */

const mongoose = require('mongoose');
const request = require('supertest');
const app = require('../src/app');
const {
  checkComponentCompatibility,
  checkRbcCompatibility,
  checkPlasmaCompatibility,
  checkPlateletCompatibility,
  checkCryoprecipitateCompatibility,
  checkWholeBloodCompatibility
} = require('../src/utils/clinicalCompatibility');
const {
  User, Donor, BloodBank, BloodBankBranch, BloodComponent, BloodRequest, BloodReservation, AuditLog, Appointment, Donation
} = require('../src/models');
const { USER_ROLES, USER_STATUS, BLOOD_UNIT_STATUS, REQUEST_STATUS } = require('../src/constants');
const authService = require('../src/services/auth.service');
const donorService = require('../src/services/donor.service');
const bloodReservationService = require('../src/services/bloodReservation.service');
const jwt = require('../src/utils/jwt');
const { startMongo, stopMongo, clearDatabase } = require('./helpers/mongoTestServer');

jest.setTimeout(120000);

describe('Phase 6.6D — Final Privacy, Concurrency & Regression Verification', () => {
  let superAdminUser, superAdminToken;
  let branchA, branchB, bankA, bankB;
  let staffUserBranchA, staffTokenBranchA;
  let staffUserBranchB, staffTokenBranchB;
  let bankAdminUserA, bankAdminTokenA;
  let hospitalUser, hospitalToken;
  let donorUserA, donorTokenA, donorRecordA;

  beforeAll(async () => {
    process.env.JWT_ACCESS_SECRET = 'test_access_secret_6_6d_secure';
    await startMongo();
    await clearDatabase();
    await Promise.all([
      User.init(), Donor.init(), BloodBank.init(), BloodBankBranch.init(),
      BloodComponent.init(), BloodRequest.init(), BloodReservation.init(),
      AuditLog.init(), Appointment.init(), Donation.init()
    ]);

    // 1. Setup Blood Banks and Branches
    bankA = await BloodBank.create({
      registrationNumber: 'REG-66D-A',
      name: 'Central Blood Bank Bangalore',
      address: 'MG Road, Bangalore',
      city: 'Bangalore',
      state: 'Karnataka',
      country: 'India',
      postalCode: '560001',
      contactEmail: 'bb-a@bloodcare.org',
      contactPhone: '9876543201',
      status: 'ACTIVE'
    });

    bankB = await BloodBank.create({
      registrationNumber: 'REG-66D-B',
      name: 'Coastal Blood Bank Mangalore',
      address: 'KS Rao Road, Mangalore',
      city: 'Mangalore',
      state: 'Karnataka',
      country: 'India',
      postalCode: '575001',
      contactEmail: 'bb-b@bloodcare.org',
      contactPhone: '9876543202',
      status: 'ACTIVE'
    });

    branchA = await BloodBankBranch.create({
      branchCode: 'BR-66D-A1',
      bloodBankId: bankA._id,
      name: 'Bangalore Indiranagar Branch',
      address: '100 Feet Rd, Indiranagar',
      city: 'Bangalore',
      state: 'Karnataka',
      country: 'India',
      postalCode: '560038',
      status: 'ACTIVE'
    });

    branchB = await BloodBankBranch.create({
      branchCode: 'BR-66D-B1',
      bloodBankId: bankB._id,
      name: 'Mangalore Hampankatta Branch',
      address: 'Light House Hill Rd',
      city: 'Mangalore',
      state: 'Karnataka',
      country: 'India',
      postalCode: '575001',
      status: 'ACTIVE'
    });

    // 2. Setup Users & Roles
    superAdminUser = await User.create({
      firstName: 'Chief',
      lastName: 'SuperAdmin',
      email: 'superadmin.66d@bloodcare.org',
      phone: '9800000001',
      passwordHash: 'dummy_hash',
      role: USER_ROLES.SUPER_ADMIN,
      status: USER_STATUS.ACTIVE
    });
    superAdminToken = jwt.generateAccessToken(superAdminUser);

    staffUserBranchA = await User.create({
      firstName: 'Staff',
      lastName: 'BranchA',
      email: 'staff.a@bloodcare.org',
      phone: '9800000002',
      passwordHash: 'dummy_hash',
      role: USER_ROLES.STAFF,
      status: USER_STATUS.ACTIVE,
      bloodBankId: bankA._id,
      branchId: branchA._id
    });
    staffTokenBranchA = jwt.generateAccessToken(staffUserBranchA);

    staffUserBranchB = await User.create({
      firstName: 'Staff',
      lastName: 'BranchB',
      email: 'staff.b@bloodcare.org',
      phone: '9800000003',
      passwordHash: 'dummy_hash',
      role: USER_ROLES.STAFF,
      status: USER_STATUS.ACTIVE,
      bloodBankId: bankB._id,
      branchId: branchB._id
    });
    staffTokenBranchB = jwt.generateAccessToken(staffUserBranchB);

    bankAdminUserA = await User.create({
      firstName: 'Director',
      lastName: 'BankA',
      email: 'admin.banka@bloodcare.org',
      phone: '9800000004',
      passwordHash: 'dummy_hash',
      role: USER_ROLES.BLOOD_BANK_ADMIN,
      status: USER_STATUS.ACTIVE,
      bloodBankId: bankA._id,
      clinicalAuthorization: true
    });
    bankAdminTokenA = jwt.generateAccessToken(bankAdminUserA);

    hospitalUser = await User.create({
      firstName: 'Hospital',
      lastName: 'Liaison',
      email: 'dr.hospital@manipal.edu',
      phone: '9800000005',
      passwordHash: 'dummy_hash',
      role: USER_ROLES.HOSPITAL,
      status: USER_STATUS.ACTIVE
    });
    hospitalToken = jwt.generateAccessToken(hospitalUser);

    // 3. Setup Donor linked to Branch A
    donorUserA = await User.create({
      firstName: 'Rahul',
      lastName: 'Dravid',
      email: 'rahul.dravid@cricket.in',
      phone: '9876543210',
      passwordHash: 'dummy_hash',
      role: USER_ROLES.DONOR,
      status: USER_STATUS.ACTIVE
    });
    donorTokenA = jwt.generateAccessToken(donorUserA);

    donorRecordA = await Donor.create({
      userId: donorUserA._id,
      donorCode: 'DNR-66D-RD01',
      dateOfBirth: new Date('1990-01-11'),
      gender: 'MALE',
      bloodGroup: 'O_POSITIVE',
      rhFactor: 'POSITIVE',
      bloodGroupVerified: true,
      city: 'Bangalore',
      state: 'Karnataka',
      postalCode: '560038',
      donorConsent: true,
      privacyConsent: true,
      preferredDonationLocations: [branchA._id]
    });

    // Active operational appointment linking donorRecordA to branchA
    await Appointment.create({
      appointmentCode: 'APT-66D-001',
      donorId: donorRecordA._id,
      bloodBankId: bankA._id,
      branchId: branchA._id,
      appointmentDate: new Date(),
      status: 'BOOKED'
    });
  });

  afterAll(async () => {
    await stopMongo();
  });

  // =========================================================================
  // SECTION 1: DONOR PRIVACY — FIELD-LEVEL AUTHORIZATION
  // =========================================================================
  describe('1. Donor Privacy — Field-Level Role and Branch Authorization', () => {
    it('1.1 SUPER_ADMIN receives masked email and phone by default when viewing donor dossier', async () => {
      const res = await request(app)
        .get(`/api/v1/donors/${donorRecordA._id}`)
        .set('Authorization', `Bearer ${superAdminToken}`);

      expect(res.status).toBe(200);
      expect(res.body.data.profile).toBeDefined();
      expect(res.body.data.profile.user.email).toMatch(/^ra\*{3,}@cricket\.in$/);
      expect(res.body.data.profile.user.phone).toBe('98******10');
      // Verify raw PII was NOT leaked
      expect(res.body.data.profile.user.email).not.toBe('rahul.dravid@cricket.in');
      expect(res.body.data.profile.user.phone).not.toBe('9876543210');
    });

    it('1.2 STAFF within assigned branch scope receives unmasked contact details for operational contact', async () => {
      // Staff at Branch A is authorized because donorRecordA has preferredDonationLocations containing branchA._id
      const res = await request(app)
        .get(`/api/v1/donors/${donorRecordA._id}`)
        .set('Authorization', `Bearer ${staffTokenBranchA}`);

      expect(res.status).toBe(200);
      expect(res.body.data.profile.user.email).toBe('rahul.dravid@cricket.in');
      expect(res.body.data.profile.user.phone).toBe('9876543210');
    });

    it('1.3 STAFF attempting cross-branch access without operational linkage is denied (HTTP 403) and audited', async () => {
      // Staff at Branch B has NO association with donorRecordA
      const res = await request(app)
        .get(`/api/v1/donors/${donorRecordA._id}`)
        .set('Authorization', `Bearer ${staffTokenBranchB}`);

      expect(res.status).toBe(403);
      expect(res.body.message).toMatch(/Cross-branch donor access is restricted/i);

      // Verify immutable audit log record created
      const auditLog = await AuditLog.findOne({
        action: 'UNAUTHORIZED_DONOR_ACCESS_ATTEMPT',
        actorUserId: staffUserBranchB._id,
        entityId: donorRecordA._id
      });
      expect(auditLog).toBeDefined();
      expect(auditLog.details.reason).toMatch(/Cross-branch donor access denied/i);
    });

    it('1.4 BLOOD_BANK_ADMIN within assigned blood bank scope receives unmasked contact details', async () => {
      // Bank Admin A owns Branch A, which matches donor's preferred location
      const res = await request(app)
        .get(`/api/v1/donors/${donorRecordA._id}`)
        .set('Authorization', `Bearer ${bankAdminTokenA}`);

      expect(res.status).toBe(200);
      expect(res.body.data.profile.user.email).toBe('rahul.dravid@cricket.in');
      expect(res.body.data.profile.user.phone).toBe('9876543210');
    });

    it('1.5 BLOOD_BANK_ADMIN from another facility is denied (HTTP 403) and audited', async () => {
      const foreignAdmin = await User.create({
        firstName: 'Foreign',
        lastName: 'Admin',
        email: 'foreign.admin@bloodcare.org',
        phone: '9800000099',
        passwordHash: 'dummy_hash',
        role: USER_ROLES.BLOOD_BANK_ADMIN,
        status: USER_STATUS.ACTIVE,
        bloodBankId: bankB._id // Bank B has no link to donorRecordA
      });
      const foreignToken = jwt.generateAccessToken(foreignAdmin);

      const res = await request(app)
        .get(`/api/v1/donors/${donorRecordA._id}`)
        .set('Authorization', `Bearer ${foreignToken}`);

      expect(res.status).toBe(403);
      expect(res.body.message).toMatch(/Cross-facility donor access is restricted/i);

      const auditLog = await AuditLog.findOne({
        action: 'UNAUTHORIZED_DONOR_ACCESS_ATTEMPT',
        actorUserId: foreignAdmin._id,
        entityId: donorRecordA._id
      });
      expect(auditLog).toBeDefined();
    });

    it('1.6 HOSPITAL users attempting to view donor contact details or donor list are denied (HTTP 403) and audited', async () => {
      // Attempt single donor GET
      const resSingle = await request(app)
        .get(`/api/v1/donors/${donorRecordA._id}`)
        .set('Authorization', `Bearer ${hospitalToken}`);

      expect(resSingle.status).toBe(403);
      expect(resSingle.body.message).toMatch(/Hospital users cannot access voluntary donor registry/i);

      // Attempt donor directory list GET
      const resList = await request(app)
        .get('/api/v1/donors')
        .set('Authorization', `Bearer ${hospitalToken}`);

      expect(resList.status).toBe(403);
      expect(resList.body.message).toMatch(/Hospital users cannot access voluntary donor registry/i);

      const hospitalAudit = await AuditLog.findOne({
        action: 'UNAUTHORIZED_DONOR_ACCESS_ATTEMPT',
        actorUserId: hospitalUser._id
      });
      expect(hospitalAudit).toBeDefined();
    });

    it('1.7 DONOR accessing their own profile (/me or isOwner) receives unmasked contact details', async () => {
      const res = await request(app)
        .get('/api/v1/donors/me')
        .set('Authorization', `Bearer ${donorTokenA}`);

      expect(res.status).toBe(200);
      expect(res.body.data.profile.user.email).toBe('rahul.dravid@cricket.in');
      expect(res.body.data.profile.user.phone).toBe('9876543210');
    });

    it('1.8 Bulk donor directory list (/api/v1/donors) masks email and phone by default for all users', async () => {
      const res = await request(app)
        .get('/api/v1/donors')
        .set('Authorization', `Bearer ${superAdminToken}`);

      expect(res.status).toBe(200);
      const items = res.body.data.items;
      expect(items.length).toBeGreaterThan(0);
      const donorItem = items.find(i => i.id.toString() === donorRecordA._id.toString());
      expect(donorItem).toBeDefined();
      expect(donorItem.email).toMatch(/^ra\*{3,}@cricket\.in$/);
      expect(donorItem.phone).toBe('98******10');
    });
  });

  // =========================================================================
  // SECTION 2: DUPLICATE REGISTRATION & CONCURRENCY — DATABASE INTEGRITY
  // =========================================================================
  describe('2. Duplicate Registration & Concurrency — Database Integrity', () => {
    it('2.1 Case-insensitive email normalization prevents duplicate registration and returns HTTP 409', async () => {
      await authService.registerUser({
        firstName: 'Virat',
        lastName: 'Kohli',
        email: 'virat.kohli@cricket.in',
        phone: '9811111111',
        password: 'Password123!',
        role: USER_ROLES.DONOR
      });

      // Try registering with uppercase and leading/trailing whitespace
      await expect(
        authService.registerUser({
          firstName: 'Duplicate',
          lastName: 'Virat',
          email: '  VIRAT.KOHLI@CRICKET.IN  ',
          phone: '9822222222',
          password: 'Password123!',
          role: USER_ROLES.DONOR
        })
      ).rejects.toMatchObject({
        statusCode: 409,
        message: 'Email already in use'
      });
    });

    it('2.2 Phone number normalization handles country code and prefix, rejecting duplicates with HTTP 409', async () => {
      await authService.registerUser({
        firstName: 'Rohit',
        lastName: 'Sharma',
        email: 'rohit.sharma@cricket.in',
        phone: '9833333333',
        password: 'Password123!',
        role: USER_ROLES.DONOR
      });

      // Try duplicate with +91 prefix and formatting spaces
      await expect(
        authService.registerUser({
          firstName: 'Duplicate',
          lastName: 'Rohit',
          email: 'rohit.duplicate@cricket.in',
          phone: '+91 98333 33333',
          password: 'Password123!',
          role: USER_ROLES.DONOR
        })
      ).rejects.toMatchObject({
        statusCode: 409,
        message: 'Phone number already registered with an existing account'
      });

      // Try duplicate with 0 leading prefix
      await expect(
        authService.registerUser({
          firstName: 'Duplicate',
          lastName: 'RohitZero',
          email: 'rohit.zero@cricket.in',
          phone: '09833333333',
          password: 'Password123!',
          role: USER_ROLES.DONOR
        })
      ).rejects.toMatchObject({
        statusCode: 409,
        message: 'Phone number already registered with an existing account'
      });
    });

    it('2.3 Concurrent registration race condition triggers unique index (11000) and maps cleanly to HTTP 409', async () => {
      const raceEmail = 'race.condition@speed.org';
      const racePhone = '9844444444';

      // Fire parallel registrations concurrently with Promise.allSettled
      const results = await Promise.allSettled([
        authService.registerUser({
          firstName: 'Racer1',
          lastName: 'One',
          email: raceEmail,
          phone: racePhone,
          password: 'Password123!',
          role: USER_ROLES.DONOR
        }),
        authService.registerUser({
          firstName: 'Racer2',
          lastName: 'Two',
          email: raceEmail,
          phone: racePhone,
          password: 'Password123!',
          role: USER_ROLES.DONOR
        })
      ]);

      const fulfilled = results.filter(r => r.status === 'fulfilled');
      const rejected = results.filter(r => r.status === 'rejected');

      // Exactly one succeeds, the other fails with HTTP 409
      expect(fulfilled.length).toBe(1);
      expect(rejected.length).toBe(1);
      expect(rejected[0].reason.statusCode).toBe(409);
      expect(['Email already in use', 'Phone number already registered with an existing account']).toContain(rejected[0].reason.message);
    });
  });

  // =========================================================================
  // SECTION 3: PLATELET RhD EXCEPTION AUTHORIZATION
  // =========================================================================
  describe('3. Platelet RhD Exception Authorization', () => {
    it('3.1 Rejects simple boolean-only bypass flag (allowRhIncompatibleWithRhIG: true)', () => {
      const res = checkComponentCompatibility('PLATELETS', 'A_POSITIVE', 'POSITIVE', 'A_NEGATIVE', 'NEGATIVE', {
        allowRhIncompatibleWithRhIG: true
      });
      expect(res.compatible).toBe(false);
      expect(res.requiresSpecialAuthorization).toBe(true);
      expect(res.reason).toMatch(/boolean flag bypass is disallowed/i);
    });

    it('3.2 Rejects incomplete exception authorization object (missing clinicalRationale or medicalDirectorApproval)', () => {
      // Incomplete: missing rationale
      const resNoRationale = checkComponentCompatibility('PLATELETS', 'A_POSITIVE', 'POSITIVE', 'A_NEGATIVE', 'NEGATIVE', {
        plateletRhDAuthorization: {
          authorizedBy: staffUserBranchA._id,
          clinicalRationale: '',
          rhIgConsideration: 'RhIG 300mcg',
          medicalDirectorApproval: true
        }
      });
      expect(resNoRationale.compatible).toBe(false);
      expect(resNoRationale.reason).toMatch(/Requires structured medical director authorization/i);

      // Incomplete: medicalDirectorApproval is false
      const resNoApproval = checkComponentCompatibility('PLATELETS', 'A_POSITIVE', 'POSITIVE', 'A_NEGATIVE', 'NEGATIVE', {
        plateletRhDAuthorization: {
          authorizedBy: staffUserBranchA._id,
          clinicalRationale: 'Patient has refractory microvascular bleeding and no Rh- platelets available',
          rhIgConsideration: 'RhIG 300mcg IV within 72h',
          medicalDirectorApproval: false
        }
      });
      expect(resNoApproval.compatible).toBe(false);
      expect(resNoApproval.reason).toMatch(/Requires structured medical director authorization/i);
    });

    it('3.3 Accepts fully structured exception authorization object', () => {
      const resValid = checkComponentCompatibility('PLATELETS', 'A_POSITIVE', 'POSITIVE', 'A_NEGATIVE', 'NEGATIVE', {
        plateletRhDAuthorization: {
          authorizedBy: bankAdminUserA._id,
          clinicalRationale: 'Critical platelet count < 10k with severe active intracranial hemorrhage; inventory Rh- exhausted',
          rhIgConsideration: 'RhIG 300 mcg administered intramuscularly post-infusion to prevent alloimmunization',
          medicalDirectorApproval: true
        }
      });

      expect(resValid.compatible).toBe(true);
      expect(resValid.isPreferred).toBe(false);
    });

    it('3.4 BloodReservationService records immutable PLATELET_RHD_EXCEPTION_AUTHORIZED audit log', async () => {
      // Create Platelet component (A+) and Request (A-)
      const plateletUnit = await BloodComponent.create({
        componentCode: `PLT-${Date.now()}`,
        parentUnitId: new mongoose.Types.ObjectId(),
        donationId: new mongoose.Types.ObjectId(),
        donorId: donorRecordA._id,
        bloodBankId: bankA._id,
        branchId: branchA._id,
        componentType: 'PLATELETS',
        bloodGroup: 'A_POSITIVE',
        rhFactor: 'POSITIVE',
        volume: 250,
        preparationDate: new Date(),
        expiryDate: new Date(Date.now() + 5 * 24 * 60 * 60 * 1000),
        status: BLOOD_UNIT_STATUS.AVAILABLE
      });

      const plateletRequest = await BloodRequest.create({
        requestCode: `REQ-${Date.now()}`,
        hospitalId: new mongoose.Types.ObjectId(),
        patientId: new mongoose.Types.ObjectId(),
        requestedBy: superAdminUser._id,
        bloodBankId: bankA._id,
        branchId: branchA._id,
        componentType: 'PLATELETS',
        bloodGroup: 'A_NEGATIVE',
        rhFactor: 'NEGATIVE',
        unitsRequested: 1,
        requiredBy: new Date(Date.now() + 24 * 60 * 60 * 1000),
        status: REQUEST_STATUS.PENDING
      });

      // Ordinary staff is rejected from authorizing platelet Rh(D) exception
      await expect(
        bloodReservationService.reserveInventory(
          plateletRequest._id,
          {
            componentId: plateletUnit._id,
            clinicalRationale: 'Severe massive trauma with acute consumption coagulopathy; no Rh- apheresis available'
          },
          staffUserBranchA._id,
          null,
          staffUserBranchA
        )
      ).rejects.toMatchObject({
        statusCode: 403,
        message: expect.stringMatching(/Ordinary STAFF cannot authorize platelet Rh\(D\) exceptions/i)
      });

      // Authorized Medical Director / Blood Bank Admin succeeds
      const reservation = await bloodReservationService.reserveInventory(
        plateletRequest._id,
        {
          componentId: plateletUnit._id,
          clinicalRationale: 'Severe massive trauma with acute consumption coagulopathy; no Rh- apheresis available',
          clinicalProtocolReference: 'Institutional RhIG Immunoprophylaxis Protocol (BSH 2017)'
        },
        bankAdminUserA._id,
        null,
        bankAdminUserA
      );

      expect(reservation).toBeDefined();

      // Verify Audit Log entry
      const auditLog = await AuditLog.findOne({
        action: 'PLATELET_RHD_EXCEPTION_AUTHORIZED',
        entityId: reservation._id
      });
      expect(auditLog).toBeDefined();
      expect(auditLog.details.clinicalRationale).toMatch(/Severe massive trauma/i);
      expect(auditLog.details.authorizedBy.toString()).toBe(bankAdminUserA._id.toString());
      expect(auditLog.details.decisionTimestamp).toBeDefined();
      expect(auditLog.details.medicalDirectorApproval).toBe(true);
    });
  });

  // =========================================================================
  // SECTION 4: CLINICAL COMPATIBILITY REGRESSION VERIFICATION
  // =========================================================================
  describe('4. Complete Transfusion Matrix Regression Verification', () => {
    it('4.1 PRBC: O- is universal donor, AB+ is universal recipient, Rh- cannot receive Rh+ RBCs', () => {
      // O- into AB+ is compatible
      expect(checkComponentCompatibility('PRBC', 'O_NEGATIVE', 'NEGATIVE', 'AB_POSITIVE', 'POSITIVE').compatible).toBe(true);
      // Rh+ into Rh- is strictly forbidden
      const rhMismatch = checkComponentCompatibility('PRBC', 'O_POSITIVE', 'POSITIVE', 'O_NEGATIVE', 'NEGATIVE');
      expect(rhMismatch.compatible).toBe(false);
      expect(rhMismatch.reason).toMatch(/Rh\(D\) incompatibility/i);
    });

    it('4.2 Plasma/FFP: AB is universal plasma donor (both AB+ and AB-), plasma Rh is non-restricting', () => {
      // AB+ plasma to O- recipient is compatible
      const plasmaCheck = checkComponentCompatibility('PLASMA', 'AB_POSITIVE', 'POSITIVE', 'O_NEGATIVE', 'NEGATIVE');
      expect(plasmaCheck.compatible).toBe(true);

      // AB recipient can ONLY receive AB plasma (cannot receive O, A, or B plasma containing anti-A/anti-B)
      const abRecipOPlasma = checkComponentCompatibility('PLASMA', 'O_POSITIVE', 'POSITIVE', 'AB_POSITIVE', 'POSITIVE');
      expect(abRecipOPlasma.compatible).toBe(false);
      expect(abRecipOPlasma.reason).toMatch(/Plasma ABO incompatibility/i);
    });

    it('4.3 Cryoprecipitate: RhD status does not restrict transfusion, out-of-group acceptable', () => {
      const cryoRh = checkComponentCompatibility('CRYOPRECIPITATE', 'A_POSITIVE', 'POSITIVE', 'A_NEGATIVE', 'NEGATIVE');
      expect(cryoRh.compatible).toBe(true);
      const cryoOutOfGroup = checkComponentCompatibility('CRYOPRECIPITATE', 'O_POSITIVE', 'POSITIVE', 'A_POSITIVE', 'POSITIVE');
      expect(cryoOutOfGroup.compatible).toBe(true);
      expect(cryoOutOfGroup.isPreferred).toBe(false);
    });

    it('4.4 Whole Blood: Exact ABO and Rh identity required; unsupported LTOWB without titration is rejected', () => {
      // Exact identity passes
      expect(checkComponentCompatibility('WHOLE_BLOOD', 'A_POSITIVE', 'POSITIVE', 'A_POSITIVE', 'POSITIVE').compatible).toBe(true);
      // LTOWB rejected
      const ltowb = checkComponentCompatibility('WHOLE_BLOOD', 'O_NEGATIVE', 'NEGATIVE', 'A_POSITIVE', 'POSITIVE');
      expect(ltowb.compatible).toBe(false);
      expect(ltowb.reason).toMatch(/Unsupported allocation policy: Low-titre Group O whole blood \(LTOWB\)/i);
    });
  });
});
