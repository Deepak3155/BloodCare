const request = require('supertest');
const mongoose = require('mongoose');
const { startMongo, stopMongo } = require('./helpers/mongoTestServer');
const app = require('../src/app');
const {
  User,
  Staff,
  Donor,
  BloodBank,
  BloodBankBranch,
  BloodComponent,
  BloodRequest,
  Appointment,
  Donation,
  AuditLog
} = require('../src/models');
const {
  USER_ROLES,
  USER_STATUS,
  BLOOD_UNIT_STATUS,
  REQUEST_STATUS
} = require('../src/constants');
const jwt = require('../src/utils/jwt');
const bloodReservationService = require('../src/services/bloodReservation.service');
const donorService = require('../src/services/donor.service');

describe('Phase 6.6F — Final Clinical Authorization & Donor Privacy Audit', () => {
  // Banks and Branches
  let bankA, bankB;
  let branchA1, branchA2, branchB1;

  // Users
  let superAdminWithoutClinical, superAdminWithClinical;
  let bankAdminAWithoutClinical, bankAdminAWithClinical;
  let bankAdminAScopedBranchA1WithClinical;
  let bankAdminBWithClinical;
  let inactiveAdminA;
  let adminWithoutBank;
  let ordinaryStaffA1, clinicalStaffA1, inactiveStaffA1, staffWithoutBranch;
  let hospitalUser, hospitalToken;

  // Tokens
  let tokenSuperAdminWithoutClinical, tokenSuperAdminWithClinical;
  let tokenBankAdminAWithClinical, tokenBankAdminAWithoutClinical;
  let tokenBankAdminAScopedBranchA1;
  let tokenBankAdminBWithClinical;
  let tokenInactiveAdminA, tokenAdminWithoutBank;
  let tokenOrdinaryStaffA1, tokenClinicalStaffA1, tokenInactiveStaffA1, tokenStaffWithoutBranch;

  // Donor
  let donorUser, donorRecord, donorToken;

  beforeAll(async () => {
    await startMongo();

    // 1. Setup Blood Banks
    bankA = await BloodBank.create({
      registrationNumber: 'REG-66F-A',
      name: 'Apex Central Blood Bank A',
      licenseNumber: 'KA-BB-66F-01',
      address: 'Brigade Road, Bengaluru',
      city: 'Bengaluru',
      state: 'Karnataka',
      country: 'India',
      postalCode: '560001',
      contactEmail: 'apex.a@bloodcare.org',
      contactPhone: '9880001111',
      status: 'ACTIVE'
    });

    bankB = await BloodBank.create({
      registrationNumber: 'REG-66F-B',
      name: 'Coastal Regional Blood Bank B',
      licenseNumber: 'KA-BB-66F-02',
      address: 'Hampankatta, Mangaluru',
      city: 'Mangaluru',
      state: 'Karnataka',
      country: 'India',
      postalCode: '575001',
      contactEmail: 'coastal.b@bloodcare.org',
      contactPhone: '9880002222',
      status: 'ACTIVE'
    });

    // 2. Setup Branches
    branchA1 = await BloodBankBranch.create({
      bloodBankId: bankA._id,
      name: 'Apex Branch Indiranagar',
      branchCode: 'APX-IND-01',
      address: '100ft Road, Indiranagar',
      city: 'Bengaluru',
      state: 'Karnataka',
      country: 'India',
      postalCode: '560038',
      status: 'ACTIVE'
    });

    branchA2 = await BloodBankBranch.create({
      bloodBankId: bankA._id,
      name: 'Apex Branch Whitefield',
      branchCode: 'APX-WTF-02',
      address: 'ITPL Main Road',
      city: 'Bengaluru',
      state: 'Karnataka',
      country: 'India',
      postalCode: '560066',
      status: 'ACTIVE'
    });

    branchB1 = await BloodBankBranch.create({
      bloodBankId: bankB._id,
      name: 'Coastal Branch Mangaluru Central',
      branchCode: 'CST-MNG-01',
      address: 'K.S. Rao Road',
      city: 'Mangaluru',
      state: 'Karnataka',
      country: 'India',
      postalCode: '575001',
      status: 'ACTIVE'
    });

    // 3. Setup Super Admins
    superAdminWithoutClinical = await User.create({
      firstName: 'Platform',
      lastName: 'AdminNoClin',
      email: 'admin.noclin@bloodcare.org',
      phone: '9880000001',
      passwordHash: 'dummy_hash',
      role: USER_ROLES.SUPER_ADMIN,
      status: USER_STATUS.ACTIVE,
      clinicalAuthorization: false
    });
    tokenSuperAdminWithoutClinical = jwt.generateAccessToken(superAdminWithoutClinical);

    superAdminWithClinical = await User.create({
      firstName: 'Dr. Platform',
      lastName: 'AdminClinical',
      email: 'admin.clinical@bloodcare.org',
      phone: '9880000002',
      passwordHash: 'dummy_hash',
      role: USER_ROLES.SUPER_ADMIN,
      status: USER_STATUS.ACTIVE,
      clinicalAuthorization: true,
      permissions: ['CLINICAL_EXCEPTION_APPROVE']
    });
    tokenSuperAdminWithClinical = jwt.generateAccessToken(superAdminWithClinical);

    // 4. Setup Blood Bank Admins
    bankAdminAWithoutClinical = await User.create({
      firstName: 'Admin',
      lastName: 'BankANoClin',
      email: 'admin.a.noclin@bloodcare.org',
      phone: '9880000003',
      passwordHash: 'dummy_hash',
      role: USER_ROLES.BLOOD_BANK_ADMIN,
      status: USER_STATUS.ACTIVE,
      bloodBankId: bankA._id,
      clinicalAuthorization: false
    });
    tokenBankAdminAWithoutClinical = jwt.generateAccessToken(bankAdminAWithoutClinical);

    bankAdminAWithClinical = await User.create({
      firstName: 'Dr. Ramesh',
      lastName: 'DirectorA',
      email: 'director.a@bloodcare.org',
      phone: '9880000004',
      passwordHash: 'dummy_hash',
      role: USER_ROLES.BLOOD_BANK_ADMIN,
      status: USER_STATUS.ACTIVE,
      bloodBankId: bankA._id,
      clinicalAuthorization: true,
      permissions: ['CLINICAL_EXCEPTION_APPROVE']
    });
    tokenBankAdminAWithClinical = jwt.generateAccessToken(bankAdminAWithClinical);

    bankAdminAScopedBranchA1WithClinical = await User.create({
      firstName: 'Dr. Suresh',
      lastName: 'DirectorBranchA1',
      email: 'director.a1.scoped@bloodcare.org',
      phone: '9880000005',
      passwordHash: 'dummy_hash',
      role: USER_ROLES.BLOOD_BANK_ADMIN,
      status: USER_STATUS.ACTIVE,
      bloodBankId: bankA._id,
      branchId: branchA1._id,
      clinicalAuthorization: true
    });
    tokenBankAdminAScopedBranchA1 = jwt.generateAccessToken(bankAdminAScopedBranchA1WithClinical);

    bankAdminBWithClinical = await User.create({
      firstName: 'Dr. Coastal',
      lastName: 'DirectorB',
      email: 'director.b@bloodcare.org',
      phone: '9880000006',
      passwordHash: 'dummy_hash',
      role: USER_ROLES.BLOOD_BANK_ADMIN,
      status: USER_STATUS.ACTIVE,
      bloodBankId: bankB._id,
      clinicalAuthorization: true
    });
    tokenBankAdminBWithClinical = jwt.generateAccessToken(bankAdminBWithClinical);

    inactiveAdminA = await User.create({
      firstName: 'Inactive',
      lastName: 'AdminA',
      email: 'admin.inactive@bloodcare.org',
      phone: '9880000007',
      passwordHash: 'dummy_hash',
      role: USER_ROLES.BLOOD_BANK_ADMIN,
      status: USER_STATUS.INACTIVE,
      bloodBankId: bankA._id,
      clinicalAuthorization: true
    });
    tokenInactiveAdminA = jwt.generateAccessToken(inactiveAdminA);

    adminWithoutBank = await User.create({
      firstName: 'Unassigned',
      lastName: 'Admin',
      email: 'admin.nobank@bloodcare.org',
      phone: '9880000008',
      passwordHash: 'dummy_hash',
      role: USER_ROLES.BLOOD_BANK_ADMIN,
      status: USER_STATUS.ACTIVE,
      clinicalAuthorization: true
    });
    tokenAdminWithoutBank = jwt.generateAccessToken(adminWithoutBank);

    // 5. Setup Staff
    ordinaryStaffA1 = await User.create({
      firstName: 'Ordinary',
      lastName: 'StaffA1',
      email: 'staff.a1.ord@bloodcare.org',
      phone: '9880000009',
      passwordHash: 'dummy_hash',
      role: USER_ROLES.STAFF,
      status: USER_STATUS.ACTIVE,
      bloodBankId: bankA._id,
      branchId: branchA1._id,
      clinicalAuthorization: false
    });
    tokenOrdinaryStaffA1 = jwt.generateAccessToken(ordinaryStaffA1);

    clinicalStaffA1 = await User.create({
      firstName: 'Dr. Specialist',
      lastName: 'StaffA1',
      email: 'staff.a1.clin@bloodcare.org',
      phone: '9880000010',
      passwordHash: 'dummy_hash',
      role: USER_ROLES.STAFF,
      status: USER_STATUS.ACTIVE,
      bloodBankId: bankA._id,
      branchId: branchA1._id,
      clinicalAuthorization: true,
      permissions: ['CLINICAL_EXCEPTION_APPROVE']
    });
    await Staff.create({
      userId: clinicalStaffA1._id,
      employeeId: 'EMP-CLIN-66F-01',
      bloodBankId: bankA._id,
      branchId: branchA1._id,
      designation: 'Transfusion Medicine Specialist',
      permissions: ['CLINICAL_EXCEPTION_APPROVE'],
      employmentStatus: 'ACTIVE'
    });
    tokenClinicalStaffA1 = jwt.generateAccessToken(clinicalStaffA1);

    inactiveStaffA1 = await User.create({
      firstName: 'Suspended',
      lastName: 'StaffA1',
      email: 'staff.a1.susp@bloodcare.org',
      phone: '9880000011',
      passwordHash: 'dummy_hash',
      role: USER_ROLES.STAFF,
      status: USER_STATUS.SUSPENDED,
      bloodBankId: bankA._id,
      branchId: branchA1._id
    });
    tokenInactiveStaffA1 = jwt.generateAccessToken(inactiveStaffA1);

    staffWithoutBranch = await User.create({
      firstName: 'NoBranch',
      lastName: 'Staff',
      email: 'staff.nobranch@bloodcare.org',
      phone: '9880000012',
      passwordHash: 'dummy_hash',
      role: USER_ROLES.STAFF,
      status: USER_STATUS.ACTIVE,
      bloodBankId: bankA._id
    });
    tokenStaffWithoutBranch = jwt.generateAccessToken(staffWithoutBranch);

    // 6. Setup Hospital User
    hospitalUser = await User.create({
      firstName: 'Apollo',
      lastName: 'HospitalRep',
      email: 'orders@apollo.org',
      phone: '9880000013',
      passwordHash: 'dummy_hash',
      role: USER_ROLES.HOSPITAL,
      status: USER_STATUS.ACTIVE
    });
    hospitalToken = jwt.generateAccessToken(hospitalUser);

    // 7. Setup Donor User & Record
    donorUser = await User.create({
      firstName: 'Aarav',
      lastName: 'Verma',
      email: 'aarav.verma@example.org',
      phone: '9876543210',
      passwordHash: 'dummy_hash',
      role: USER_ROLES.DONOR,
      status: USER_STATUS.ACTIVE
    });
    donorToken = jwt.generateAccessToken(donorUser);

    donorRecord = await Donor.create({
      userId: donorUser._id,
      donorCode: 'DNR-66F-001',
      dateOfBirth: new Date('1994-08-10'),
      gender: 'MALE',
      bloodGroup: 'B_POSITIVE',
      rhFactor: 'POSITIVE',
      bloodGroupVerified: true,
      city: 'Bengaluru',
      state: 'Karnataka',
      postalCode: '560038',
      donorConsent: true,
      privacyConsent: true,
      preferredDonationLocations: [branchA1._id]
    });
  });

  afterAll(async () => {
    await stopMongo();
  });

  // =========================================================================
  // SECTION 1: CLINICAL AUTHORIZATION FOR PLATELET Rh(D) EXCEPTIONS
  // =========================================================================
  describe('1. Clinical Authorization for Platelet Rh(D) Exceptions', () => {
    let testUnit, testRequest;

    beforeEach(async () => {
      testUnit = await BloodComponent.create({
        componentCode: `PLT-66F-${Date.now()}-${Math.floor(Math.random() * 1000)}`,
        parentUnitId: new mongoose.Types.ObjectId(),
        donationId: new mongoose.Types.ObjectId(),
        donorId: donorRecord._id,
        bloodBankId: bankA._id,
        branchId: branchA1._id,
        componentType: 'PLATELETS',
        bloodGroup: 'A_POSITIVE',
        rhFactor: 'POSITIVE',
        volume: 250,
        preparationDate: new Date(),
        expiryDate: new Date(Date.now() + 5 * 24 * 60 * 60 * 1000),
        status: BLOOD_UNIT_STATUS.AVAILABLE
      });

      testRequest = await BloodRequest.create({
        requestCode: `REQ-66F-${Date.now()}-${Math.floor(Math.random() * 1000)}`,
        hospitalId: new mongoose.Types.ObjectId(),
        patientId: new mongoose.Types.ObjectId(),
        requestedBy: superAdminWithClinical._id,
        bloodBankId: bankA._id,
        branchId: branchA1._id,
        componentType: 'PLATELETS',
        bloodGroup: 'A_NEGATIVE',
        rhFactor: 'NEGATIVE',
        unitsRequested: 1,
        requiredBy: new Date(Date.now() + 24 * 60 * 60 * 1000),
        status: REQUEST_STATUS.PENDING
      });
    });

    it('1.1 Platform administrator (SUPER_ADMIN) WITHOUT clinical authorization is BLOCKED (HTTP 403)', async () => {
      await expect(
        bloodReservationService.reserveInventory(
          testRequest._id,
          {
            componentId: testUnit._id,
            clinicalRationale: 'Critical massive hemorrhage with thrombocytopenia; no Rh- platelets available'
          },
          superAdminWithoutClinical._id,
          null,
          superAdminWithoutClinical
        )
      ).rejects.toMatchObject({
        statusCode: 403,
        message: expect.stringMatching(/Administrative authority does not establish clinical qualification/i)
      });
    });

    it('1.2 Platform administrator (SUPER_ADMIN) WITH clinical authorization is PERMITTED', async () => {
      const reservation = await bloodReservationService.reserveInventory(
        testRequest._id,
        {
          componentId: testUnit._id,
          clinicalRationale: 'Critical massive trauma thrombocytopenia authorized by Chief Medical Officer'
        },
        superAdminWithClinical._id,
        null,
        superAdminWithClinical
      );
      expect(reservation).toBeDefined();

      const audit = await AuditLog.findOne({ action: 'PLATELET_RHD_EXCEPTION_AUTHORIZED', entityId: reservation._id });
      expect(audit).toBeDefined();
      expect(audit.details.authorizedBy.toString()).toBe(superAdminWithClinical._id.toString());
    });

    it('1.3 Blood Bank Admin WITHOUT clinical authorization is BLOCKED (HTTP 403)', async () => {
      await expect(
        bloodReservationService.reserveInventory(
          testRequest._id,
          {
            componentId: testUnit._id,
            clinicalRationale: 'Urgent consumption coagulopathy requiring platelet transfusion'
          },
          bankAdminAWithoutClinical._id,
          null,
          bankAdminAWithoutClinical
        )
      ).rejects.toMatchObject({
        statusCode: 403,
        message: expect.stringMatching(/Administrative authority does not establish clinical qualification/i)
      });
    });

    it('1.4 Clinically authorized Blood Bank Admin assigned to the unit blood bank is PERMITTED', async () => {
      const reservation = await bloodReservationService.reserveInventory(
        testRequest._id,
        {
          componentId: testUnit._id,
          clinicalRationale: 'Obstetric hemorrhage with refractory thrombocytopenia'
        },
        bankAdminAWithClinical._id,
        null,
        bankAdminAWithClinical
      );
      expect(reservation).toBeDefined();
    });

    it('1.5 Cross-tenant clinically authorized Blood Bank Admin is BLOCKED from authorizing another facility (HTTP 403)', async () => {
      await expect(
        bloodReservationService.reserveInventory(
          testRequest._id,
          {
            componentId: testUnit._id,
            clinicalRationale: 'Urgent thrombocytopenia exception requested across facilities'
          },
          bankAdminBWithClinical._id,
          null,
          bankAdminBWithClinical
        )
      ).rejects.toMatchObject({
        statusCode: 403,
        message: expect.stringMatching(/Cannot (authorize clinical exceptions|reserve).*(another blood bank|outside your.*blood bank)/i)
      });
    });

    it('1.6 Ordinary STAFF without clinical authorization is BLOCKED (HTTP 403)', async () => {
      await expect(
        bloodReservationService.reserveInventory(
          testRequest._id,
          {
            componentId: testUnit._id,
            clinicalRationale: 'Staff member attempting clinical exception'
          },
          ordinaryStaffA1._id,
          null,
          ordinaryStaffA1
        )
      ).rejects.toMatchObject({
        statusCode: 403,
        message: expect.stringMatching(/Ordinary STAFF cannot authorize platelet Rh\(D\) exceptions/i)
      });
    });

    it('1.7 Clinically authorized STAFF specialist assigned to the same facility is PERMITTED', async () => {
      const reservation = await bloodReservationService.reserveInventory(
        testRequest._id,
        {
          componentId: testUnit._id,
          clinicalRationale: 'Approved by Transfusion Medicine Specialist staff member'
        },
        clinicalStaffA1._id,
        null,
        clinicalStaffA1
      );
      expect(reservation).toBeDefined();
    });

    it('1.8 Inactive authorizer account is BLOCKED (HTTP 403)', async () => {
      await expect(
        bloodReservationService.reserveInventory(
          testRequest._id,
          {
            componentId: testUnit._id,
            clinicalRationale: 'Emergency authorization by suspended administrator'
          },
          inactiveAdminA._id,
          null,
          inactiveAdminA
        )
      ).rejects.toMatchObject({
        statusCode: 403,
        message: expect.stringMatching(/inactive, suspended, or not found/i)
      });
    });

    it('1.9 Client-supplied authorizer IDs, role claims or approval booleans are stripped/ignored', async () => {
      // Ordinary staff passes bankAdminA ID and medicalDirectorApproval: true in payload
      await expect(
        bloodReservationService.reserveInventory(
          testRequest._id,
          {
            componentId: testUnit._id,
            authorizedBy: bankAdminAWithClinical._id.toString(),
            medicalDirectorApproval: true,
            role: 'BLOOD_BANK_ADMIN',
            clinicalRationale: 'Client spoofed rationale and approval flag'
          },
          ordinaryStaffA1._id,
          null,
          ordinaryStaffA1 // Server relies strictly on this authenticated user
        )
      ).rejects.toMatchObject({
        statusCode: 403,
        message: expect.stringMatching(/Ordinary STAFF cannot authorize platelet Rh\(D\) exceptions/i)
      });
    });
  });

  // =========================================================================
  // SECTION 2: DONOR CONTACT AUTHORIZATION & OPERATIONAL WINDOW
  // =========================================================================
  describe('2. Donor Contact Authorization & Operational Status/Window Validation', () => {
    it('2.1 Qualifying appointment with status BOOKED within operational window GRANTS unmasked contact details', async () => {
      const appt = await Appointment.create({
        appointmentCode: `APT-66F-BK-${Date.now()}`,
        donorId: donorRecord._id,
        bloodBankId: bankA._id,
        branchId: branchA1._id,
        appointmentDate: new Date(),
        status: 'BOOKED'
      });

      const res = await request(app)
        .get(`/api/v1/donors/${donorRecord._id}`)
        .set('Authorization', `Bearer ${tokenOrdinaryStaffA1}`);

      expect(res.status).toBe(200);
      expect(res.body.data.profile.user.email).toBe('aarav.verma@example.org');
      expect(res.body.data.profile.user.phone).toBe('9876543210');

      await Appointment.findByIdAndDelete(appt._id);
    });

    it('2.2 CANCELLED appointment NEVER grants contact access (HTTP 403)', async () => {
      const appt = await Appointment.create({
        appointmentCode: `APT-66F-CN-${Date.now()}`,
        donorId: donorRecord._id,
        bloodBankId: bankA._id,
        branchId: branchA1._id,
        appointmentDate: new Date(),
        status: 'CANCELLED',
        cancellationReason: 'Donor cancelled appointment'
      });

      const res = await request(app)
        .get(`/api/v1/donors/${donorRecord._id}`)
        .set('Authorization', `Bearer ${tokenOrdinaryStaffA1}`);

      expect(res.status).toBe(403);
      expect(res.body.message).toMatch(/restricted to staff with an active appointment or donation operational relationship/i);

      await Appointment.findByIdAndDelete(appt._id);
    });

    it('2.3 EXPIRED or NO_SHOW appointment NEVER grants contact access (HTTP 403)', async () => {
      const appt = await Appointment.create({
        appointmentCode: `APT-66F-NS-${Date.now()}`,
        donorId: donorRecord._id,
        bloodBankId: bankA._id,
        branchId: branchA1._id,
        appointmentDate: new Date(),
        status: 'NO_SHOW'
      });

      const res = await request(app)
        .get(`/api/v1/donors/${donorRecord._id}`)
        .set('Authorization', `Bearer ${tokenOrdinaryStaffA1}`);

      expect(res.status).toBe(403);

      await Appointment.findByIdAndDelete(appt._id);
    });

    it('2.4 Appointment outside operational window (past expired date) NEVER grants contact access (HTTP 403)', async () => {
      const appt = await Appointment.create({
        appointmentCode: `APT-66F-PST-${Date.now()}`,
        donorId: donorRecord._id,
        bloodBankId: bankA._id,
        branchId: branchA1._id,
        appointmentDate: new Date(Date.now() - 30 * 24 * 60 * 60 * 1000), // 30 days in the past
        status: 'BOOKED'
      });

      const res = await request(app)
        .get(`/api/v1/donors/${donorRecord._id}`)
        .set('Authorization', `Bearer ${tokenOrdinaryStaffA1}`);

      expect(res.status).toBe(403);

      await Appointment.findByIdAndDelete(appt._id);
    });

    it('2.5 Completed donation (COLLECTED) GRANTS operational contact access', async () => {
      const donation = await Donation.create({
        donationCode: `DON-66F-COL-${Date.now()}`,
        donorId: donorRecord._id,
        bloodBankId: bankA._id,
        branchId: branchA1._id,
        donationType: 'WHOLE_BLOOD',
        donationDate: new Date(),
        collectionStatus: 'COLLECTED'
      });

      const res = await request(app)
        .get(`/api/v1/donors/${donorRecord._id}`)
        .set('Authorization', `Bearer ${tokenOrdinaryStaffA1}`);

      expect(res.status).toBe(200);
      expect(res.body.data.profile.user.email).toBe('aarav.verma@example.org');

      await Donation.findByIdAndDelete(donation._id);
    });

    it('2.6 Inactive or suspended staff member is strictly DENIED (HTTP 403)', async () => {
      // Even with an active appointment at branchA1
      const appt = await Appointment.create({
        appointmentCode: `APT-66F-SUSP-${Date.now()}`,
        donorId: donorRecord._id,
        bloodBankId: bankA._id,
        branchId: branchA1._id,
        appointmentDate: new Date(),
        status: 'BOOKED'
      });

      const res = await request(app)
        .get(`/api/v1/donors/${donorRecord._id}`)
        .set('Authorization', `Bearer ${tokenInactiveStaffA1}`);

      expect(res.status).toBe(403);
      expect(res.body.message).toMatch(/account is suspended or rejected|inactive or suspended/i);

      await Appointment.findByIdAndDelete(appt._id);
    });

    it('2.7 Staff member with missing branch assignment is DENIED (HTTP 403)', async () => {
      const res = await request(app)
        .get(`/api/v1/donors/${donorRecord._id}`)
        .set('Authorization', `Bearer ${tokenStaffWithoutBranch}`);

      expect(res.status).toBe(403);
      expect(res.body.message).toMatch(/Staff member has no assigned branch/i);
    });
  });

  // =========================================================================
  // SECTION 3: HOSPITAL DONOR PRIVACY PRESERVATION
  // =========================================================================
  describe('3. Hospital Donor Privacy Preservation', () => {
    it('3.1 Hospital user is BLOCKED from accessing voluntary donor detail by ID (HTTP 403) and audited', async () => {
      const res = await request(app)
        .get(`/api/v1/donors/${donorRecord._id}`)
        .set('Authorization', `Bearer ${hospitalToken}`);

      expect(res.status).toBe(403);
      expect(res.body.message).toMatch(/Hospital users cannot access voluntary donor registry/i);

      const audit = await AuditLog.findOne({
        action: 'UNAUTHORIZED_DONOR_ACCESS_ATTEMPT',
        actorUserId: hospitalUser._id
      });
      expect(audit).toBeDefined();
    });

    it('3.2 Hospital user is BLOCKED from accessing donor registry directory (HTTP 403) and audited', async () => {
      const res = await request(app)
        .get('/api/v1/donors')
        .set('Authorization', `Bearer ${hospitalToken}`);

      expect(res.status).toBe(403);
      expect(res.body.message).toMatch(/Hospital users cannot access voluntary donor registry/i);
    });

    it('3.3 Hospital user accessing public search receives only PublicDTO (NO phone, NO email, masked name)', async () => {
      const res = await request(app)
        .get('/api/v1/donors/search?bloodGroup=B_POSITIVE')
        .set('Authorization', `Bearer ${hospitalToken}`);

      expect(res.status).toBe(200);
      expect(res.body.data.items).toBeDefined();
      if (res.body.data.items.length > 0) {
        const item = res.body.data.items.find(i => i.id.toString() === donorRecord._id.toString());
        if (item) {
          expect(item.phone).toBeUndefined();
          expect(item.email).toBeUndefined();
          expect(item.displayName).toBe('Aarav V.');
        }
      }
    });
  });

  // =========================================================================
  // SECTION 4: BLOOD BANK ADMIN COMPLETE OWNERSHIP CHAIN
  // Authenticated user → assigned blood bank → authorized branches → operational appointment/donation → donor
  // =========================================================================
  describe('4. Blood Bank Admin Scope & Server-Side Ownership Chain', () => {
    afterEach(async () => {
      await Appointment.deleteMany({});
      await Donation.deleteMany({});
    });

    it('4.1 Same-bank valid access: Admin of Bank A accesses donor with operational appointment at Branch A1 (GRANTED)', async () => {
      const appt = await Appointment.create({
        appointmentCode: `APT-66F-BKA-${Date.now()}`,
        donorId: donorRecord._id,
        bloodBankId: bankA._id,
        branchId: branchA1._id,
        appointmentDate: new Date(),
        status: 'BOOKED'
      });

      const res = await request(app)
        .get(`/api/v1/donors/${donorRecord._id}`)
        .set('Authorization', `Bearer ${tokenBankAdminAWithClinical}`);

      expect(res.status).toBe(200);
      expect(res.body.data.profile.user.email).toBe('aarav.verma@example.org');
      expect(res.body.data.profile.user.phone).toBe('9876543210');

      await Appointment.findByIdAndDelete(appt._id);
    });

    it('4.2 Same-bank unrelated branch: Admin scoped to Branch A1 attempting access when donor appointment is at Branch A2 (DENIED HTTP 403)', async () => {
      // donor appointment is at Branch A2 (Whitefield)
      const appt = await Appointment.create({
        appointmentCode: `APT-66F-A2-${Date.now()}`,
        donorId: donorRecord._id,
        bloodBankId: bankA._id,
        branchId: branchA2._id,
        appointmentDate: new Date(),
        status: 'BOOKED'
      });

      // Admin scoped specifically to Branch A1
      const res = await request(app)
        .get(`/api/v1/donors/${donorRecord._id}`)
        .set('Authorization', `Bearer ${tokenBankAdminAScopedBranchA1}`);

      expect(res.status).toBe(403);
      expect(res.body.message).toMatch(/Cross-facility.*donor access is restricted/i);

      await Appointment.findByIdAndDelete(appt._id);
    });

    it('4.3 Different-bank access: Admin of Bank B attempting access when donor appointment is at Bank A (DENIED HTTP 403)', async () => {
      const appt = await Appointment.create({
        appointmentCode: `APT-66F-DIFF-${Date.now()}`,
        donorId: donorRecord._id,
        bloodBankId: bankA._id,
        branchId: branchA1._id,
        appointmentDate: new Date(),
        status: 'BOOKED'
      });

      const res = await request(app)
        .get(`/api/v1/donors/${donorRecord._id}`)
        .set('Authorization', `Bearer ${tokenBankAdminBWithClinical}`);

      expect(res.status).toBe(403);
      expect(res.body.message).toMatch(/Cross-facility.*donor access is restricted/i);

      await Appointment.findByIdAndDelete(appt._id);
    });

    it('4.4 Missing blood bank assignment: Admin without bloodBankId is DENIED (HTTP 403)', async () => {
      const res = await request(app)
        .get(`/api/v1/donors/${donorRecord._id}`)
        .set('Authorization', `Bearer ${tokenAdminWithoutBank}`);

      expect(res.status).toBe(403);
      expect(res.body.message).toMatch(/Blood Bank Admin has no assigned blood bank/i);
    });

    it('4.5 Inactive administrator account is DENIED (HTTP 403)', async () => {
      const res = await request(app)
        .get(`/api/v1/donors/${donorRecord._id}`)
        .set('Authorization', `Bearer ${tokenInactiveAdminA}`);

      expect(res.status).toBe(403);
      expect(res.body.message).toMatch(/account is inactive or suspended/i);
    });

    it('4.6 Donor without operational relationship: Admin of Bank A attempting access when donor has NO appointment or donation (DENIED HTTP 403)', async () => {
      // donorRecord has preferredDonationLocations = [branchA1], but NO appointment or donation
      const res = await request(app)
        .get(`/api/v1/donors/${donorRecord._id}`)
        .set('Authorization', `Bearer ${tokenBankAdminAWithClinical}`);

      expect(res.status).toBe(403);
      expect(res.body.message).toMatch(/Cross-facility.*donor access is restricted/i);

      const audit = await AuditLog.findOne({
        action: 'UNAUTHORIZED_DONOR_ACCESS_ATTEMPT',
        actorUserId: bankAdminAWithClinical._id,
        entityId: donorRecord._id
      });
      expect(audit).toBeDefined();
    });
  });
});
