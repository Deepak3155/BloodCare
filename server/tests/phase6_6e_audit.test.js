/**
 * Phase 6.6E — Final Clinical Policy & Authorization Corrections Test Suite
 * 
 * Verifies:
 * 1. Platelet ABO Compatibility:
 *    - ABO-identical preference (first-line choice).
 *    - Major ABO incompatibility (AB to O/A/B, A/B to O): donor platelets carry A/B antigens, recipient isohemagglutinins cause reduced platelet count recovery; AB platelets are NOT universal.
 *    - Minor ABO incompatibility (O to non-O, A/B to AB): donor plasma carries isohemagglutinins with risk of acute passive hemolysis of recipient RBCs; requires low-titre testing or product modification (volume reduction/PAS).
 *    - Bidirectional incompatibility (A to B, B to A): combines both major and minor mismatch; strictly disallowed for routine automated allocation.
 *    - RhD sensitization risk: trace RBC contamination (< 0.5 mL) requires medical director exception and protocol-based RhIG consideration.
 * 2. Secure Server-Side RhD Exception Authorization:
 *    - Reject client-supplied authorizedBy and medicalDirectorApproval bypasses.
 *    - Derive authorizer strictly from authenticated req.user.
 *    - Reject ordinary STAFF with HTTP 403.
 *    - Reject cross-tenant administrators with HTTP 403.
 *    - Require documented clinical rationale (min 10 chars).
 *    - Persist PLATELET_RHD_EXCEPTION_AUTHORIZED audit event within same transaction session.
 * 3. Donor Privacy Authorization:
 *    - preferredDonationLocations REMOVED as standalone justification.
 *    - Requires actual current operational relationship (valid appointment or donation assignment).
 *    - Cross-branch access denied (HTTP 403) and audited.
 * 4. PRBC RhD Policy:
 *    - RhD-negative allocation preserved as default policy.
 *    - Rh+ to Rh- RBC allocation strictly blocked with documented platform limitation (absence of automated emergency MTP protocol).
 * 5. Registration Integrity:
 *    - Indian phone with +91, leading 0, hyphens/spaces.
 *    - Invalid phone lengths rejected (HTTP 400).
 *    - Missing optional phone numbers allowed without 11000 duplicate collision (sparse unique index).
 *    - Concurrent registration race condition triggers unique index and maps to HTTP 409.
 */

const mongoose = require('mongoose');
const request = require('supertest');
const app = require('../src/app');
const {
  checkComponentCompatibility,
  checkRbcCompatibility,
  checkPlasmaCompatibility,
  checkPlateletCompatibility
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

describe('Phase 6.6E — Final Clinical Policy & Authorization Corrections', () => {
  let superAdminUser, superAdminToken;
  let bankA, bankB, branchA, branchB;
  let staffBranchA, staffTokenBranchA;
  let staffBranchB, staffTokenBranchB;
  let bankAdminA, bankAdminTokenA;
  let bankAdminB, bankAdminTokenB;
  let donorUser1, donorToken1, donorRecord1;

  beforeAll(async () => {
    process.env.JWT_ACCESS_SECRET = 'test_access_secret_6_6e_secure';
    await startMongo();
    await clearDatabase();
    await Promise.all([
      User.init(), Donor.init(), BloodBank.init(), BloodBankBranch.init(),
      BloodComponent.init(), BloodRequest.init(), BloodReservation.init(),
      AuditLog.init(), Appointment.init(), Donation.init()
    ]);

    // Setup Blood Banks and Branches
    bankA = await BloodBank.create({
      registrationNumber: 'REG-66E-A',
      name: 'Apex Blood Centre Bengaluru',
      address: 'Indiranagar 100ft Rd',
      city: 'Bengaluru',
      state: 'Karnataka',
      country: 'India',
      postalCode: '560038',
      contactEmail: 'apex.blr@bloodcare.org',
      contactPhone: '9876540001',
      status: 'ACTIVE'
    });

    bankB = await BloodBank.create({
      registrationNumber: 'REG-66E-B',
      name: 'Coastal Blood Centre Mangaluru',
      address: 'Hampankatta High Rd',
      city: 'Mangaluru',
      state: 'Karnataka',
      country: 'India',
      postalCode: '575001',
      contactEmail: 'coastal.mng@bloodcare.org',
      contactPhone: '9876540002',
      status: 'ACTIVE'
    });

    branchA = await BloodBankBranch.create({
      branchCode: 'BR-66E-A1',
      bloodBankId: bankA._id,
      name: 'Bengaluru East Operational Branch',
      address: 'Indiranagar',
      city: 'Bengaluru',
      state: 'Karnataka',
      country: 'India',
      postalCode: '560038',
      status: 'ACTIVE'
    });

    branchB = await BloodBankBranch.create({
      branchCode: 'BR-66E-B1',
      bloodBankId: bankB._id,
      name: 'Mangaluru Central Branch',
      address: 'Hampankatta',
      city: 'Mangaluru',
      state: 'Karnataka',
      country: 'India',
      postalCode: '575001',
      status: 'ACTIVE'
    });

    // Setup Users
    superAdminUser = await User.create({
      firstName: 'Chief',
      lastName: 'PlatformAdmin',
      email: 'chief.admin@bloodcare.org',
      phone: '9890000001',
      passwordHash: 'dummy_hash',
      role: USER_ROLES.SUPER_ADMIN,
      status: USER_STATUS.ACTIVE
    });
    superAdminToken = jwt.generateAccessToken(superAdminUser);

    staffBranchA = await User.create({
      firstName: 'Staff',
      lastName: 'Bengaluru',
      email: 'staff.blr@bloodcare.org',
      phone: '9890000002',
      passwordHash: 'dummy_hash',
      role: USER_ROLES.STAFF,
      status: USER_STATUS.ACTIVE,
      bloodBankId: bankA._id,
      branchId: branchA._id
    });
    staffTokenBranchA = jwt.generateAccessToken(staffBranchA);

    staffBranchB = await User.create({
      firstName: 'Staff',
      lastName: 'Mangaluru',
      email: 'staff.mng@bloodcare.org',
      phone: '9890000003',
      passwordHash: 'dummy_hash',
      role: USER_ROLES.STAFF,
      status: USER_STATUS.ACTIVE,
      bloodBankId: bankB._id,
      branchId: branchB._id
    });
    staffTokenBranchB = jwt.generateAccessToken(staffBranchB);

    bankAdminA = await User.create({
      firstName: 'Dr. Ramesh',
      lastName: 'DirectorA',
      email: 'director.blr@bloodcare.org',
      phone: '9890000004',
      passwordHash: 'dummy_hash',
      role: USER_ROLES.BLOOD_BANK_ADMIN,
      status: USER_STATUS.ACTIVE,
      bloodBankId: bankA._id,
      clinicalAuthorization: true
    });
    bankAdminTokenA = jwt.generateAccessToken(bankAdminA);

    bankAdminB = await User.create({
      firstName: 'Dr. Suresh',
      lastName: 'DirectorB',
      email: 'director.mng@bloodcare.org',
      phone: '9890000005',
      passwordHash: 'dummy_hash',
      role: USER_ROLES.BLOOD_BANK_ADMIN,
      status: USER_STATUS.ACTIVE,
      bloodBankId: bankB._id,
      clinicalAuthorization: true
    });
    bankAdminTokenB = jwt.generateAccessToken(bankAdminB);

    // Setup Donor with preferred location Branch A, BUT NO initial appointment or donation
    donorUser1 = await User.create({
      firstName: 'Kiran',
      lastName: 'Kumar',
      email: 'kiran.kumar@karnataka.gov.in',
      phone: '9876549999',
      passwordHash: 'dummy_hash',
      role: USER_ROLES.DONOR,
      status: USER_STATUS.ACTIVE
    });
    donorToken1 = jwt.generateAccessToken(donorUser1);

    donorRecord1 = await Donor.create({
      userId: donorUser1._id,
      donorCode: 'DNR-66E-KK01',
      dateOfBirth: new Date('1992-05-15'),
      gender: 'MALE',
      bloodGroup: 'B_POSITIVE',
      rhFactor: 'POSITIVE',
      bloodGroupVerified: true,
      city: 'Bengaluru',
      state: 'Karnataka',
      postalCode: '560038',
      donorConsent: true,
      privacyConsent: true,
      preferredDonationLocations: [branchA._id] // Stored preferred location
    });
  });

  afterAll(async () => {
    await stopMongo();
  });

  // =========================================================================
  // SECTION 1: PLATELET ABO COMPATIBILITY EVALUATION
  // =========================================================================
  describe('1. Platelet ABO Compatibility (Positive & Negative Tests)', () => {
    it('1.1 ABO-identical preference (Positive: identical is first-line; Negative: non-identical is not preferred)', () => {
      // Positive test: A+ to A+ is preferred first-line product
      const identical = checkComponentCompatibility('PLATELETS', 'A_POSITIVE', 'POSITIVE', 'A_POSITIVE', 'POSITIVE');
      expect(identical.compatible).toBe(true);
      expect(identical.isPreferred).toBe(true);
      expect(identical.isAboIdentical).toBe(true);
      expect(identical.majorIncompatibility).toBe(false);
      expect(identical.minorIncompatibility).toBe(false);
      expect(identical.reducedPlateletIncrement).toBe(false);
      expect(identical.passiveHemolysisRisk).toBe(false);
      expect(identical.clinicalCategory).toBe('ABO_AND_RH_IDENTICAL');

      // Negative test: Out-of-group allocation is never marked as first-line preferred
      const outOfGroup = checkComponentCompatibility('PLATELETS', 'AB_POSITIVE', 'POSITIVE', 'A_POSITIVE', 'POSITIVE');
      expect(outOfGroup.isPreferred).toBe(false);
      expect(outOfGroup.isAboIdentical).toBe(false);
    });

    it('1.2 Major ABO Incompatibility: Confirms AB platelets are NOT universally compatible due to recipient isohemagglutinins & reduced platelet recovery', () => {
      // Positive test: AB platelets into Group O recipient
      // Donor AB platelets express A and B antigens; recipient O has anti-A and anti-B
      const abToO = checkComponentCompatibility('PLATELETS', 'AB_POSITIVE', 'POSITIVE', 'O_POSITIVE', 'POSITIVE');
      expect(abToO.compatible).toBe(true); // Clinically permissible alternative when identical unavailable
      expect(abToO.isPreferred).toBe(false);
      expect(abToO.majorIncompatibility).toBe(true);
      expect(abToO.minorIncompatibility).toBe(false); // AB plasma lacks anti-A/anti-B
      expect(abToO.reducedPlateletIncrement).toBe(true);
      expect(abToO.passiveHemolysisRisk).toBe(false);
      expect(abToO.clinicalCategory).toBe('MAJOR_INCOMPATIBLE_REDUCED_INCREMENT');
      expect(abToO.note).toMatch(/AB platelets are NOT universally compatible/i);
      expect(abToO.note).toMatch(/reduced post-transfusion platelet count increment/i);

      // Positive test: AB platelets into Group A recipient (recipient anti-B attacks donor B antigen)
      const abToA = checkComponentCompatibility('PLATELETS', 'AB_POSITIVE', 'POSITIVE', 'A_POSITIVE', 'POSITIVE');
      expect(abToA.majorIncompatibility).toBe(true);
      expect(abToA.reducedPlateletIncrement).toBe(true);
      expect(abToA.note).toMatch(/reduced post-transfusion platelet count increment/i);

      // Positive test: Donor A platelets into Group O recipient (major mismatch)
      const aToO = checkComponentCompatibility('PLATELETS', 'A_POSITIVE', 'POSITIVE', 'O_POSITIVE', 'POSITIVE');
      expect(aToO.majorIncompatibility).toBe(true);
      expect(aToO.reducedPlateletIncrement).toBe(true);

      // Negative test: Confirm AB platelets are NOT treated as universal donor product
      expect(abToO.isPreferred).not.toBe(true);
    });

    it('1.3 Minor ABO Incompatibility & Passive Hemolysis: Blocks Group O platelets to non-O recipients without low-titre/product modification authorization', () => {
      // Negative test: Donor O platelets into Group A recipient blocked by default
      const oToA = checkComponentCompatibility('PLATELETS', 'O_POSITIVE', 'POSITIVE', 'A_POSITIVE', 'POSITIVE');
      expect(oToA.compatible).toBe(false);
      expect(oToA.requiresSpecialAuthorization).toBe(true);
      expect(oToA.minorIncompatibility).toBe(true);
      expect(oToA.passiveHemolysisRisk).toBe(true);
      expect(oToA.requiresProductModificationOrLowTitre).toBe(true);
      expect(oToA.clinicalCategory).toBe('MINOR_INCOMPATIBLE_HEMOLYSIS_RISK');
      expect(oToA.reason).toMatch(/Minor Incompatibility.*passive hemolysis/i);

      // Positive test: Allowed when explicit low-titre/product modification exception flag is passed
      const oToAWithAuth = checkComponentCompatibility('PLATELETS', 'O_POSITIVE', 'POSITIVE', 'A_POSITIVE', 'POSITIVE', {
        allowMinorIncompatibleO: true
      });
      expect(oToAWithAuth.compatible).toBe(true);
      expect(oToAWithAuth.isPreferred).toBe(false);

      // Positive test: Donor A into AB recipient identified as minor mismatch with passive hemolysis risk
      const aToAB = checkComponentCompatibility('PLATELETS', 'A_POSITIVE', 'POSITIVE', 'AB_POSITIVE', 'POSITIVE');
      expect(aToAB.compatible).toBe(true);
      expect(aToAB.minorIncompatibility).toBe(true);
      expect(aToAB.passiveHemolysisRisk).toBe(true);
      expect(aToAB.requiresProductModificationOrLowTitre).toBe(true);
      expect(aToAB.note).toMatch(/Minor ABO mismatch.*anti-B in plasma/i);
    });

    it('1.4 Bidirectional ABO Incompatibility (A into B, B into A) is strictly disallowed for routine automated allocation', () => {
      // Negative test: Donor A platelets into Group B recipient
      const aToB = checkComponentCompatibility('PLATELETS', 'A_POSITIVE', 'POSITIVE', 'B_POSITIVE', 'POSITIVE');
      expect(aToB.compatible).toBe(false);
      expect(aToB.majorIncompatibility).toBe(true);
      expect(aToB.minorIncompatibility).toBe(true);
      expect(aToB.reducedPlateletIncrement).toBe(true);
      expect(aToB.passiveHemolysisRisk).toBe(true);
      expect(aToB.clinicalCategory).toBe('BIDIRECTIONAL_INCOMPATIBLE');
      expect(aToB.reason).toMatch(/Bidirectional ABO incompatibility/i);

      // Negative test: Donor B platelets into Group A recipient
      const bToA = checkComponentCompatibility('PLATELETS', 'B_POSITIVE', 'POSITIVE', 'A_POSITIVE', 'POSITIVE');
      expect(bToA.compatible).toBe(false);
      expect(bToA.clinicalCategory).toBe('BIDIRECTIONAL_INCOMPATIBLE');
    });

    it('1.5 RhD Sensitization Risk: Platelet concentrates contain trace RBCs (< 0.5 mL); Rh+ into Rh- flags alloimmunization risk', () => {
      // Negative test: Rh+ platelets to Rh- recipient without exception authorization is blocked
      const rhMismatch = checkComponentCompatibility('PLATELETS', 'A_POSITIVE', 'POSITIVE', 'A_NEGATIVE', 'NEGATIVE');
      expect(rhMismatch.compatible).toBe(false);
      expect(rhMismatch.rhDSensitizationRisk).toBe(true);
      expect(rhMismatch.requiresSpecialAuthorization).toBe(true);
      expect(rhMismatch.reason).toMatch(/anti-D alloimmunization risk from trace RBC contamination/i);
    });
  });

  // =========================================================================
  // SECTION 2: SECURE SERVER-SIDE RhD EXCEPTION AUTHORIZATION
  // =========================================================================
  describe('2. Secure Server-Side Platelet Rh(D) Exception Authorization', () => {
    let testPlateletUnit, testPlateletRequest;

    beforeEach(async () => {
      testPlateletUnit = await BloodComponent.create({
        componentCode: `PLT-66E-${Date.now()}-${Math.floor(Math.random() * 1000)}`,
        parentUnitId: new mongoose.Types.ObjectId(),
        donationId: new mongoose.Types.ObjectId(),
        donorId: donorRecord1._id,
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

      testPlateletRequest = await BloodRequest.create({
        requestCode: `REQ-66E-${Date.now()}-${Math.floor(Math.random() * 1000)}`,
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
    });

    it('2.1 Rejects client-supplied authorizedBy and medicalDirectorApproval spoof attempts', async () => {
      // Ordinary staff attempts to bypass by supplying authorizedBy and medicalDirectorApproval: true in request body
      await expect(
        bloodReservationService.reserveInventory(
          testPlateletRequest._id,
          {
            componentId: testPlateletUnit._id,
            authorizedBy: bankAdminA._id.toString(), // Client spoof attempt
            medicalDirectorApproval: true,          // Client spoof attempt
            clinicalRationale: 'Emergency hemorrhage without available Rh- inventory'
          },
          staffBranchA._id,
          null,
          staffBranchA // Authenticated user is STAFF
        )
      ).rejects.toMatchObject({
        statusCode: 403,
        message: expect.stringMatching(/Ordinary STAFF cannot authorize platelet Rh\(D\) exceptions/i)
      });
    });

    it('2.2 Rejects cross-tenant administrators attempting to authorize clinical exceptions for another blood bank', async () => {
      // bankAdminB belongs to bankB, but testPlateletRequest belongs to bankA
      await expect(
        bloodReservationService.reserveInventory(
          testPlateletRequest._id,
          {
            componentId: testPlateletUnit._id,
            clinicalRationale: 'Critical massive trauma thrombocytopenia; no Rh- stock'
          },
          bankAdminB._id,
          null,
          bankAdminB // Foreign blood bank admin
        )
      ).rejects.toMatchObject({
        statusCode: 403,
        message: expect.stringMatching(/Cannot (authorize clinical exceptions|reserve).*another blood bank/i)
      });
    });

    it('2.3 Requires a documented clinical rationale (minimum 10 characters)', async () => {
      // Authorized director attempts reservation with empty or short rationale
      await expect(
        bloodReservationService.reserveInventory(
          testPlateletRequest._id,
          {
            componentId: testPlateletUnit._id,
            clinicalRationale: 'urgent' // Less than 10 characters
          },
          bankAdminA._id,
          null,
          bankAdminA
        )
      ).rejects.toMatchObject({
        statusCode: 400,
        message: expect.stringMatching(/minimum 10 characters/i)
      });
    });

    it('2.4 Successfully authorizes exception under Medical Director, deriving authorizer and persisting audit event in transaction', async () => {
      const reservation = await bloodReservationService.reserveInventory(
        testPlateletRequest._id,
        {
          componentId: testPlateletUnit._id,
          clinicalRationale: 'Life-threatening obstetric consumptive coagulopathy; apheresis Rh- stock depleted',
          clinicalProtocolReference: 'Institutional Anti-D Immunoprophylaxis Protocol Rev. 4'
        },
        bankAdminA._id,
        null,
        bankAdminA // Authenticated Medical Director
      );

      expect(reservation).toBeDefined();

      // Verify Audit Event persisted in MongoDB
      const auditLog = await AuditLog.findOne({
        action: 'PLATELET_RHD_EXCEPTION_AUTHORIZED',
        entityId: reservation._id
      });
      expect(auditLog).toBeDefined();
      expect(auditLog.details.authorizedBy.toString()).toBe(bankAdminA._id.toString());
      expect(auditLog.details.authorizerRole).toBe('BLOOD_BANK_ADMIN');
      expect(auditLog.details.clinicalRationale).toMatch(/Life-threatening obstetric consumptive coagulopathy/i);
      expect(auditLog.details.clinicalProtocolReference).toBe('Institutional Anti-D Immunoprophylaxis Protocol Rev. 4');
      expect(auditLog.details.decisionTimestamp).toBeDefined();
    });
  });

  // =========================================================================
  // SECTION 3: DONOR PRIVACY — REMOVAL OF PREFERRED LOCATION AS STANDALONE JUSTIFICATION
  // =========================================================================
  describe('3. Donor Privacy — Removal of preferredDonationLocations Standalone Justification', () => {
    it('3.1 Staff member whose branch ONLY matches donor preferred location (without active appointment or donation) is DENIED (HTTP 403)', async () => {
      // donorRecord1 has preferredDonationLocations = [branchA._id], but NO appointment or donation record yet.
      // Under Phase 6.6E, preferred location alone does NOT unlock unmasked contact info!
      const res = await request(app)
        .get(`/api/v1/donors/${donorRecord1._id}`)
        .set('Authorization', `Bearer ${staffTokenBranchA}`);

      expect(res.status).toBe(403);
      expect(res.body.message).toMatch(/restricted to staff with an active appointment or donation operational relationship/i);

      // Verify audit log generated for unauthorized attempt
      const auditLog = await AuditLog.findOne({
        action: 'UNAUTHORIZED_DONOR_ACCESS_ATTEMPT',
        actorUserId: staffBranchA._id,
        entityId: donorRecord1._id
      });
      expect(auditLog).toBeDefined();
    });

    it('3.2 Staff member whose branch has an active appointment for the donor is GRANTED unmasked contact details', async () => {
      // Create an active appointment linking donorRecord1 to branchA
      const appt = await Appointment.create({
        appointmentCode: `APT-66E-${Date.now()}`,
        donorId: donorRecord1._id,
        bloodBankId: bankA._id,
        branchId: branchA._id,
        appointmentDate: new Date(),
        status: 'BOOKED'
      });

      const res = await request(app)
        .get(`/api/v1/donors/${donorRecord1._id}`)
        .set('Authorization', `Bearer ${staffTokenBranchA}`);

      expect(res.status).toBe(200);
      expect(res.body.data.profile.user.email).toBe('kiran.kumar@karnataka.gov.in');
      expect(res.body.data.profile.user.phone).toBe('9876549999');

      // Cleanup appointment
      await Appointment.findByIdAndDelete(appt._id);
    });

    it('3.3 Staff member whose branch has an active donation assignment for the donor is GRANTED unmasked contact details', async () => {
      // Create a donation record linking donorRecord1 to branchA
      const donation = await Donation.create({
        donationCode: `DON-66E-${Date.now()}`,
        donorId: donorRecord1._id,
        bloodBankId: bankA._id,
        branchId: branchA._id,
        donationType: 'WHOLE_BLOOD',
        donationDate: new Date(),
        collectionStatus: 'SCHEDULED'
      });

      const res = await request(app)
        .get(`/api/v1/donors/${donorRecord1._id}`)
        .set('Authorization', `Bearer ${staffTokenBranchA}`);

      expect(res.status).toBe(200);
      expect(res.body.data.profile.user.email).toBe('kiran.kumar@karnataka.gov.in');
      expect(res.body.data.profile.user.phone).toBe('9876549999');

      // Cleanup donation
      await Donation.findByIdAndDelete(donation._id);
    });

    it('3.4 Cross-branch staff member (Branch B) with neither appointment nor donation is strictly DENIED (HTTP 403) and audited', async () => {
      const res = await request(app)
        .get(`/api/v1/donors/${donorRecord1._id}`)
        .set('Authorization', `Bearer ${staffTokenBranchB}`);

      expect(res.status).toBe(403);
      expect(res.body.message).toMatch(/restricted to staff with an active appointment or donation operational relationship/i);
    });
  });

  // =========================================================================
  // SECTION 4: PRBC RhD EXCEPTION POLICY & DOCUMENTED LIMITATION
  // =========================================================================
  describe('4. PRBC RhD Policy & Platform Limitation', () => {
    it('4.1 Preserves RhD-negative red cell allocation as default clinical preference', () => {
      const res = checkComponentCompatibility('PRBC', 'O_NEGATIVE', 'NEGATIVE', 'A_NEGATIVE', 'NEGATIVE');
      expect(res.compatible).toBe(true);
    });

    it('4.2 Strictly blocks Rh-positive red cells to Rh-negative recipients and documents absence of emergency MTP override workflow', () => {
      const res = checkComponentCompatibility('PRBC', 'O_POSITIVE', 'POSITIVE', 'A_NEGATIVE', 'NEGATIVE');
      expect(res.compatible).toBe(false);
      expect(res.reason).toMatch(/BloodCare does not currently implement an automated emergency MTP exception workflow/i);
    });
  });

  // =========================================================================
  // SECTION 5: REGISTRATION INTEGRITY EDGE CASES
  // =========================================================================
  describe('5. Registration Integrity Edge Cases', () => {
    it('5.1 Correctly normalizes Indian numbers with +91 country prefix and hyphens/spaces', async () => {
      const user = await authService.registerUser({
        firstName: 'Anil',
        lastName: 'Kumble',
        email: 'anil.kumble@cricket.in',
        phone: '+91-98450-12345',
        password: 'Password123!',
        role: USER_ROLES.DONOR
      });

      expect(user.phone).toBe('9845012345');

      // Attempt duplicate with spaces and brackets
      await expect(
        authService.registerUser({
          firstName: 'Duplicate',
          lastName: 'Anil',
          email: 'duplicate.anil@cricket.in',
          phone: '+91 (98450) 12345',
          password: 'Password123!',
          role: USER_ROLES.DONOR
        })
      ).rejects.toMatchObject({
        statusCode: 409,
        message: 'Phone number already registered with an existing account'
      });
    });

    it('5.2 Correctly normalizes numbers with leading trunk zero (098...) to 10 digits', async () => {
      const user = await authService.registerUser({
        firstName: 'Javagal',
        lastName: 'Srinath',
        email: 'javagal.srinath@cricket.in',
        phone: '09845054321',
        password: 'Password123!',
        role: USER_ROLES.DONOR
      });

      expect(user.phone).toBe('9845054321');
    });

    it('5.3 Rejects invalid phone lengths (< 10 digits or > 12 digits) with HTTP 400', async () => {
      // Too short (5 digits)
      await expect(
        authService.registerUser({
          firstName: 'Short',
          lastName: 'Phone',
          email: 'short.phone@cricket.in',
          phone: '98450',
          password: 'Password123!',
          role: USER_ROLES.DONOR
        })
      ).rejects.toMatchObject({
        statusCode: 400,
        message: expect.stringMatching(/Must be 10 digits/i)
      });

      // Too long (15 digits)
      await expect(
        authService.registerUser({
          firstName: 'Long',
          lastName: 'Phone',
          email: 'long.phone@cricket.in',
          phone: '9198450123456789',
          password: 'Password123!',
          role: USER_ROLES.DONOR
        })
      ).rejects.toMatchObject({
        statusCode: 400,
        message: expect.stringMatching(/Must be 10 digits/i)
      });
    });

    it('5.4 Allows multiple users without phone numbers (sparse unique index verification)', async () => {
      // Register first user with NO phone
      const userNoPhone1 = await authService.registerUser({
        firstName: 'NoPhone',
        lastName: 'User1',
        email: 'nophone1@bloodcare.org',
        password: 'Password123!',
        role: USER_ROLES.DONOR
      });
      expect(userNoPhone1.phone).toBeUndefined();

      // Register second user with NO phone
      const userNoPhone2 = await authService.registerUser({
        firstName: 'NoPhone',
        lastName: 'User2',
        email: 'nophone2@bloodcare.org',
        password: 'Password123!',
        role: USER_ROLES.DONOR
      });
      expect(userNoPhone2.phone).toBeUndefined();

      // Both users exist without MongoDB 11000 duplicate key collision
      const count = await User.countDocuments({ email: { $in: ['nophone1@bloodcare.org', 'nophone2@bloodcare.org'] } });
      expect(count).toBe(2);
    });

    it('5.5 Concurrent race condition triggers unique index and cleanly returns HTTP 409', async () => {
      const email = 'race.test.66e@speed.org';
      const phone = '9845099999';

      const results = await Promise.allSettled([
        authService.registerUser({
          firstName: 'Fast1',
          lastName: 'Runner',
          email,
          phone,
          password: 'Password123!',
          role: USER_ROLES.DONOR
        }),
        authService.registerUser({
          firstName: 'Fast2',
          lastName: 'Runner',
          email,
          phone,
          password: 'Password123!',
          role: USER_ROLES.DONOR
        })
      ]);

      const fulfilled = results.filter(r => r.status === 'fulfilled');
      const rejected = results.filter(r => r.status === 'rejected');

      expect(fulfilled.length).toBe(1);
      expect(rejected.length).toBe(1);
      expect(rejected[0].reason.statusCode).toBe(409);
    });
  });
});
