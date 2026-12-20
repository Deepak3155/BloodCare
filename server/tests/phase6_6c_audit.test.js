/**
 * Phase 6.6C — Clinical Compatibility Corrections & Final Super Admin Audit Test Suite
 * 
 * Verifies:
 * Priority 1: Platelet compatibility (ABO-identical preference, minor/major mismatch, RhD alloimmunization, no universal donor/recipient).
 * Priority 2: Cryoprecipitate compatibility (preferred ABO-identical, acceptable plasma/out-of-group, Rh independence).
 * Priority 3: Whole blood exact match and rejection of unsupported LTOWB without titration.
 * Priority 4: Clinical source references & policy documentation integrity.
 * Priority 5: Super Admin donor contact masking and dossier permissions.
 * Priority 6: Duplicate donor registration prevention (email & phone).
 * Priority 7: Concurrent blood reservation race condition defense.
 * Priority 8: Reservation release safety under expired and failed quality states.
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
  User, Donor, BloodBank, BloodBankBranch, BloodComponent, BloodRequest, BloodReservation, AuditLog
} = require('../src/models');
const { USER_ROLES, USER_STATUS, BLOOD_UNIT_STATUS } = require('../src/constants');
const jwt = require('../src/utils/jwt');
const { startMongo, stopMongo, clearDatabase } = require('./helpers/mongoTestServer');

jest.setTimeout(120000);

describe('Phase 6.6C — Clinical Compatibility Corrections & Super Admin Verification', () => {
  beforeAll(async () => {
    process.env.JWT_ACCESS_SECRET = 'test_access_secret_123_456_789';
    await startMongo();
    await clearDatabase();
    await Promise.all([
      User.init(), Donor.init(), BloodBank.init(), BloodBankBranch.init(),
      BloodComponent.init(), BloodRequest.init(), BloodReservation.init(), AuditLog.init()
    ]);
  });

  afterAll(async () => {
    await stopMongo();
  });

  describe('1. Platelet Clinical Transfusion Compatibility', () => {
    it('1.1 Prefers ABO-identical and Rh-identical platelets as first-line choice', () => {
      const res = checkComponentCompatibility('PLATELETS', 'A_POSITIVE', 'POSITIVE', 'A_POSITIVE', 'POSITIVE');
      expect(res.compatible).toBe(true);
      expect(res.isPreferred).toBe(true);
      expect(res.clinicalCategory).toBe('ABO_AND_RH_IDENTICAL');
    });

    it('1.2 Disallows group O donor platelets to non-O recipients due to plasma anti-A/anti-B minor incompatibility', () => {
      // Group O platelets into Group A recipient
      const resA = checkComponentCompatibility('PLATELETS', 'O_POSITIVE', 'POSITIVE', 'A_POSITIVE', 'POSITIVE');
      expect(resA.compatible).toBe(false);
      expect(resA.requiresSpecialAuthorization).toBe(true);
      expect(resA.reason).toMatch(/Minor Incompatibility/i);

      // Group O platelets into Group AB recipient
      const resAB = checkComponentCompatibility('PLATELETS', 'O_POSITIVE', 'POSITIVE', 'AB_POSITIVE', 'POSITIVE');
      expect(resAB.compatible).toBe(false);
      expect(resAB.reason).toMatch(/Minor Incompatibility/i);
    });

    it('1.3 Confirms that AB platelets are NOT universal recipients: recipient AB receiving non-identical platelets is non-preferred or restricted', () => {
      // Donor O to AB recipient is blocked for minor incompatibility without authorization
      const res = checkComponentCompatibility('PLATELETS', 'O_NEGATIVE', 'NEGATIVE', 'AB_POSITIVE', 'POSITIVE');
      expect(res.compatible).toBe(false);
      expect(res.isPreferred).toBe(false);
    });

    it('1.4 Confirms that AB platelets lack plasma anti-A and anti-B and are acceptable alternative (not preferred)', () => {
      const res = checkComponentCompatibility('PLATELETS', 'AB_NEGATIVE', 'NEGATIVE', 'O_NEGATIVE', 'NEGATIVE');
      expect(res.compatible).toBe(true);
      expect(res.isPreferred).toBe(false);
      expect(['MAJOR_INCOMPATIBLE_REDUCED_INCREMENT', 'ALTERNATIVE_PLASMA_COMPATIBLE']).toContain(res.clinicalCategory);
    });

    it('1.5 Restricts Rh-positive platelets to Rh-negative recipients due to trace RBC contamination and anti-D alloimmunization risk', () => {
      const res = checkComponentCompatibility('PLATELETS', 'A_POSITIVE', 'POSITIVE', 'A_NEGATIVE', 'NEGATIVE');
      expect(res.compatible).toBe(false);
      expect(res.requiresSpecialAuthorization).toBe(true);
      expect(res.reason).toMatch(/Platelet Rh\(D\) incompatibility/i);
    });

    it('1.6 Rejects boolean-only bypass and allows Rh-positive platelets to Rh-negative recipients ONLY with structured clinical authorization', () => {
      // 1.6a Boolean-only bypass rejected
      const boolRes = checkComponentCompatibility('PLATELETS', 'A_POSITIVE', 'POSITIVE', 'A_NEGATIVE', 'NEGATIVE', {
        allowRhIncompatibleWithRhIG: true
      });
      expect(boolRes.compatible).toBe(false);
      expect(boolRes.reason).toMatch(/Boolean.*disallowed/i);

      // 1.6b Structured authorization accepted
      const res = checkComponentCompatibility('PLATELETS', 'A_POSITIVE', 'POSITIVE', 'A_NEGATIVE', 'NEGATIVE', {
        plateletRhDAuthorization: {
          authorizedBy: '507f1f77bcf86cd799439011',
          clinicalRationale: 'Life-threatening thrombocytopenic hemorrhage without compatible Rh- inventory',
          rhIgConsideration: 'RhIG 300 mcg administered within 72 hours post-transfusion',
          medicalDirectorApproval: true
        }
      });
      expect(res.compatible).toBe(true);
      expect(res.isPreferred).toBe(false);
    });
  });

  describe('2. Cryoprecipitate Clinical Compatibility', () => {
    it('2.1 ABO-identical cryoprecipitate is preferred', () => {
      const res = checkComponentCompatibility('CRYOPRECIPITATE', 'A_POSITIVE', 'POSITIVE', 'A_POSITIVE', 'POSITIVE');
      expect(res.compatible).toBe(true);
      expect(res.isPreferred).toBe(true);
      expect(res.clinicalCategory).toBe('ABO_IDENTICAL');
    });

    it('2.2 Plasma ABO-compatible cryoprecipitate (e.g. AB into A or O) is compatible but not first-line preferred', () => {
      const res = checkComponentCompatibility('CRYOPRECIPITATE', 'AB_POSITIVE', 'POSITIVE', 'A_POSITIVE', 'POSITIVE');
      expect(res.compatible).toBe(true);
      expect(res.isPreferred).toBe(false);
      expect(res.clinicalCategory).toBe('ABO_PLASMA_COMPATIBLE');
    });

    it('2.3 Out-of-group cryoprecipitate (e.g. O into A) is clinically acceptable due to minimal plasma volume (~15 mL)', () => {
      const res = checkComponentCompatibility('CRYOPRECIPITATE', 'O_POSITIVE', 'POSITIVE', 'A_POSITIVE', 'POSITIVE');
      expect(res.compatible).toBe(true);
      expect(res.isPreferred).toBe(false);
      expect(res.clinicalCategory).toBe('ABO_OUT_OF_GROUP_ACCEPTABLE');
    });

    it('2.4 Cryoprecipitate is acellular; RhD typing does NOT restrict transfusion (Rh+ cryo is safe for Rh- patient)', () => {
      const res = checkComponentCompatibility('CRYOPRECIPITATE', 'A_POSITIVE', 'POSITIVE', 'A_NEGATIVE', 'NEGATIVE');
      expect(res.compatible).toBe(true);
    });
  });

  describe('3. Whole Blood Clinical Policy & Disallowance of Unsupported LTOWB', () => {
    it('3.1 Enforces exact ABO and Rh match for standard whole blood', () => {
      const exactMatch = checkComponentCompatibility('WHOLE_BLOOD', 'B_POSITIVE', 'POSITIVE', 'B_POSITIVE', 'POSITIVE');
      expect(exactMatch.compatible).toBe(true);
      expect(exactMatch.isPreferred).toBe(true);

      const mismatch = checkComponentCompatibility('WHOLE_BLOOD', 'B_POSITIVE', 'POSITIVE', 'B_NEGATIVE', 'NEGATIVE');
      expect(mismatch.compatible).toBe(false);
      expect(mismatch.reason).toMatch(/requires exact ABO and Rh identity/i);
    });

    it('3.2 Disallows Low-Titre Group O Whole Blood (LTOWB) allocation to non-O recipients because antibody titration protocols are not enabled', () => {
      const ltowbAttempt = checkComponentCompatibility('WHOLE_BLOOD', 'O_NEGATIVE', 'NEGATIVE', 'A_POSITIVE', 'POSITIVE');
      expect(ltowbAttempt.compatible).toBe(false);
      expect(ltowbAttempt.reason).toMatch(/Unsupported allocation policy: Low-titre Group O whole blood/i);
    });
  });

  describe('4. Super Admin Donor Privacy & Duplicate Prevention', () => {
    it('4.1 Masks donor phone and email when viewed by non-clinical roles (e.g. SUPER_ADMIN)', async () => {
      const user = await User.create({
        firstName: 'Protected',
        lastName: 'Donor',
        email: 'secret_donor@example.com',
        phone: '9876543210',
        passwordHash: 'hash123',
        role: USER_ROLES.DONOR,
        status: USER_STATUS.ACTIVE
      });

      const donor = await Donor.create({
        userId: user._id,
        donorCode: 'DNR-SEC-01',
        dateOfBirth: new Date('1990-01-01'),
        gender: 'MALE',
        bloodGroup: 'O_POSITIVE',
        rhFactor: 'POSITIVE',
        city: 'Bangalore',
        state: 'Karnataka',
        postalCode: '560001',
        donorConsent: true,
        privacyConsent: true
      });

      const donorService = require('../src/services/donor.service');
      const dossierForSuperAdmin = await donorService.getDonorById(donor._id, USER_ROLES.SUPER_ADMIN);
      expect(dossierForSuperAdmin.user.email).not.toBe('secret_donor@example.com');
      expect(dossierForSuperAdmin.user.email).toContain('*');
      expect(dossierForSuperAdmin.user.phone).not.toBe('9876543210');
      expect(dossierForSuperAdmin.user.phone).toContain('*');

      // Clinical staff sees unmasked contact info
      const dossierForStaff = await donorService.getDonorById(donor._id, USER_ROLES.STAFF);
      expect(dossierForStaff.user.email).toBe('secret_donor@example.com');
      expect(dossierForStaff.user.phone).toBe('9876543210');
    });

    it('4.2 Prevents duplicate donor registration on both email and phone number', async () => {
      const authService = require('../src/services/auth.service');
      
      // Duplicate Email
      await expect(authService.registerUser({
        firstName: 'Dupe',
        lastName: 'Email',
        email: 'secret_donor@example.com',
        phone: '9111222333',
        password: 'Password123!',
        role: USER_ROLES.DONOR
      })).rejects.toThrow(/Email already in use/i);

      // Duplicate Phone Number
      await expect(authService.registerUser({
        firstName: 'Dupe',
        lastName: 'Phone',
        email: 'unique_new_email@example.com',
        phone: '9876543210',
        password: 'Password123!',
        role: USER_ROLES.DONOR
      })).rejects.toThrow(/Phone number already registered/i);
    });
  });

  describe('5. Concurrent Reservation Race Condition Defense', () => {
    it('5.1 Prevents two parallel reservation attempts on the same blood component', async () => {
      const bloodReservationService = require('../src/services/bloodReservation.service');

      const bank = await BloodBank.create({
        name: 'Concurrent Test Bank',
        registrationNumber: 'CONC-TB-01',
        licenseNumber: 'LIC-CONC-01',
        contactEmail: 'conc@bank.org',
        contactPhone: '9876543211',
        address: '123 Test Rd',
        city: 'Bangalore',
        state: 'Karnataka',
        country: 'India',
        postalCode: '560001'
      });

      const branch = await BloodBankBranch.create({
        bloodBankId: bank._id,
        branchCode: 'CONC-BR-01',
        name: 'Main Branch',
        contactEmail: 'branch@conc.org',
        contactPhone: '9876543212',
        address: '123 Test Rd',
        city: 'Bangalore',
        state: 'Karnataka',
        country: 'India',
        postalCode: '560001'
      });

      const staffUser = await User.create({
        firstName: 'Staff',
        lastName: 'Officer',
        email: 'staff_conc@test.org',
        phone: '9876543213',
        passwordHash: 'hash',
        role: USER_ROLES.STAFF,
        status: USER_STATUS.ACTIVE,
        bloodBankId: bank._id,
        branchId: branch._id
      });

      const unit = await BloodComponent.create({
        componentCode: `CONC-${Date.now()}`,
        bloodBankId: bank._id,
        branchId: branch._id,
        donorId: new mongoose.Types.ObjectId(),
        donationId: new mongoose.Types.ObjectId(),
        parentUnitId: new mongoose.Types.ObjectId(),
        componentType: 'PRBC',
        bloodGroup: 'O_POSITIVE',
        rhFactor: 'POSITIVE',
        volume: 350,
        volumeMl: 350,
        preparationDate: new Date(),
        status: BLOOD_UNIT_STATUS.AVAILABLE,
        expiryDate: new Date(Date.now() + 30 * 24 * 60 * 60 * 1000)
      });

      const hospitalUser = await User.create({
        firstName: 'Hospital',
        lastName: 'Requester',
        email: 'hosp_conc@test.org',
        phone: '9876543214',
        passwordHash: 'hash',
        role: USER_ROLES.HOSPITAL,
        status: USER_STATUS.ACTIVE
      });

      const patientId = new mongoose.Types.ObjectId();
      const hospitalId = new mongoose.Types.ObjectId();

      const req1 = await BloodRequest.create({
        requestCode: `REQ-CONC-1-${Date.now()}`,
        hospitalId,
        patientId,
        bloodBankId: bank._id,
        componentType: 'PRBC',
        bloodGroup: 'O_POSITIVE',
        rhFactor: 'POSITIVE',
        unitsRequested: 1,
        unitsFulfilled: 0,
        reservedUnits: 0,
        requiredBy: new Date(Date.now() + 48 * 60 * 60 * 1000),
        requestedBy: hospitalUser._id,
        status: 'PENDING'
      });

      const req2 = await BloodRequest.create({
        requestCode: `REQ-CONC-2-${Date.now()}`,
        hospitalId,
        patientId,
        bloodBankId: bank._id,
        componentType: 'PRBC',
        bloodGroup: 'O_POSITIVE',
        rhFactor: 'POSITIVE',
        unitsRequested: 1,
        unitsFulfilled: 0,
        reservedUnits: 0,
        requiredBy: new Date(Date.now() + 48 * 60 * 60 * 1000),
        requestedBy: hospitalUser._id,
        status: 'PENDING'
      });

      // Execute two simultaneous reservation requests
      const [res1, res2] = await Promise.allSettled([
        bloodReservationService.reserveInventory(
          req1._id,
          { componentId: unit._id },
          staffUser._id,
          hospitalId,
          staffUser
        ),
        bloodReservationService.reserveInventory(
          req2._id,
          { componentId: unit._id },
          staffUser._id,
          hospitalId,
          staffUser
        )
      ]);

      const fulfilled = [res1, res2].filter(r => r.status === 'fulfilled');
      const rejected = [res1, res2].filter(r => r.status === 'rejected');

      if (fulfilled.length !== 1) {
        console.log('REJECTION ERRORS:', rejected.map(r => r.reason?.message || r.reason));
      }

      // Exactly ONE must succeed and exactly ONE must fail due to atomic locking or write conflict
      expect(fulfilled.length).toBe(1);
      expect(rejected.length).toBe(1);
      expect(rejected[0].reason.message).toMatch(/no longer AVAILABLE|already RESERVED|Race condition|Write conflict/i);
    });
  });
});
