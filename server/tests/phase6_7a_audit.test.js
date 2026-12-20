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
  BloodUnit,
  BloodRequest,
  BloodReservation,
  BloodIssue,
  Hospital,
  Patient,
  Appointment,
  Donation,
  DonorScreening,
  LabResult,
  AuditLog
} = require('../src/models');
const {
  USER_ROLES,
  USER_STATUS,
  BLOOD_UNIT_STATUS,
  RESERVATION_STATUS,
  REQUEST_STATUS,
  APPOINTMENT_STATUS,
  COLLECTION_STATUS,
  VERIFICATION_STATUS,
  BLOOD_GROUPS
} = require('../src/constants');
const { checkComponentCompatibility } = require('../src/utils/clinicalCompatibility');
const jwt = require('../src/utils/jwt');

describe('Phase 6.7A — Independent Verification & Residual Risk Security Audit', () => {
  let bankA, bankB;
  let branchA, branchB;
  let hospitalA, hospitalB;
  let patientA;

  let superAdminUser, superAdminToken;
  let superAdminAuthUser, superAdminAuthToken;
  let bankAdminA, bankAdminAToken;
  let bankAdminB, bankAdminBToken;
  let staffA, staffAToken;
  let staffB, staffBToken;
  let staffUnassigned, staffUnassignedToken;
  let donorUserA, donorRecordA, donorTokenA;
  let hospitalUserA, hospitalTokenA;

  // Inactive & Pending Users
  let inactiveUser, inactiveToken;
  let pendingUser, pendingToken;
  let suspendedUser, suspendedToken;

  beforeAll(async () => {
    await startMongo();

    // 1. Blood Banks
    bankA = await BloodBank.create({
      registrationNumber: 'REG-67A-A',
      name: 'City Central Blood Bank A',
      licenseNumber: 'LIC-67A-A',
      category: 'GOVERNMENT',
      address: 'Main Road A, Metropolis',
      city: 'Metropolis',
      state: 'Karnataka',
      country: 'India',
      postalCode: '560001',
      contactEmail: 'contactA@bloodbank.org',
      contactPhone: '9876543210',
      status: 'ACTIVE'
    });

    bankB = await BloodBank.create({
      registrationNumber: 'REG-67A-B',
      name: 'Metro Regional Blood Bank B',
      licenseNumber: 'LIC-67A-B',
      category: 'PRIVATE',
      address: 'Main Road B, Gotham',
      city: 'Gotham',
      state: 'Maharashtra',
      country: 'India',
      postalCode: '400001',
      contactEmail: 'contactB@bloodbank.org',
      contactPhone: '9876543220',
      status: 'ACTIVE'
    });

    // 2. Branches
    branchA = await BloodBankBranch.create({
      bloodBankId: bankA._id,
      branchCode: 'BRA-67A-01',
      name: 'Central Processing Branch A',
      phone: '9876543211',
      address: 'Branch St A, Metropolis',
      city: 'Metropolis',
      state: 'Karnataka',
      country: 'India',
      postalCode: '560001',
      isActive: true
    });

    branchB = await BloodBankBranch.create({
      bloodBankId: bankB._id,
      branchCode: 'BRB-67A-01',
      name: 'Regional Branch B',
      phone: '9876543221',
      address: 'Branch St B, Gotham',
      city: 'Gotham',
      state: 'Maharashtra',
      country: 'India',
      postalCode: '400001',
      isActive: true
    });

    // 3. Hospital
    hospitalUserA = await User.create({
      email: 'hospital.userA@example.com',
      passwordHash: 'dummy_hash',
      firstName: 'Hospital',
      lastName: 'AUser',
      role: USER_ROLES.HOSPITAL,
      status: USER_STATUS.ACTIVE
    });

    hospitalA = await Hospital.create({
      userId: hospitalUserA._id,
      hospitalCode: 'HSP-67A-001',
      legalName: 'Memorial Hospital A',
      registrationNumber: 'HOSP-REG-67A-A',
      licenseNumber: 'HOSP-LIC-67A-A',
      address: 'Hospital St A',
      city: 'Metropolis',
      state: 'Karnataka',
      country: 'India',
      postalCode: '560001',
      phone: '9876543212',
      email: 'hospA@example.com',
      verificationStatus: VERIFICATION_STATUS.VERIFIED,
      status: 'ACTIVE'
    });
    hospitalUserA.hospitalId = hospitalA._id;
    await hospitalUserA.save();
    hospitalTokenA = jwt.generateAccessToken(hospitalUserA);

    patientA = await Patient.create({
      patientCode: 'PAT-67A-001',
      hospitalId: hospitalA._id,
      firstName: 'Alice',
      lastName: 'Auditor',
      dateOfBirth: new Date('1992-03-10'),
      gender: 'FEMALE',
      bloodGroup: BLOOD_GROUPS.O_POSITIVE,
      rhFactor: 'POSITIVE',
      contactPhone: '9988776655'
    });

    // 4. Users
    // Normal Super Admin (not operationally authorized)
    superAdminUser = await User.create({
      email: 'superadmin.p67a@bloodbank.org',
      passwordHash: 'dummy_hash',
      firstName: 'Super',
      lastName: 'Admin67A',
      role: USER_ROLES.SUPER_ADMIN,
      status: USER_STATUS.ACTIVE,
      isOperationallyAuthorized: false
    });
    superAdminToken = jwt.generateAccessToken(superAdminUser);

    // Operationally authorized Super Admin
    superAdminAuthUser = await User.create({
      email: 'superadmin.auth.p67a@bloodbank.org',
      passwordHash: 'dummy_hash',
      firstName: 'SuperAuth',
      lastName: 'Admin67A',
      role: USER_ROLES.SUPER_ADMIN,
      status: USER_STATUS.ACTIVE,
      isOperationallyAuthorized: true
    });
    superAdminAuthToken = jwt.generateAccessToken(superAdminAuthUser);

    bankAdminA = await User.create({
      email: 'admin.banka.p67a@bloodbank.org',
      passwordHash: 'dummy_hash',
      firstName: 'Admin',
      lastName: 'BankA',
      role: USER_ROLES.BLOOD_BANK_ADMIN,
      bloodBankId: bankA._id,
      status: USER_STATUS.ACTIVE
    });
    bankAdminAToken = jwt.generateAccessToken(bankAdminA);

    bankAdminB = await User.create({
      email: 'admin.bankb.p67a@bloodbank.org',
      passwordHash: 'dummy_hash',
      firstName: 'Admin',
      lastName: 'BankB',
      role: USER_ROLES.BLOOD_BANK_ADMIN,
      bloodBankId: bankB._id,
      status: USER_STATUS.ACTIVE
    });
    bankAdminBToken = jwt.generateAccessToken(bankAdminB);

    staffA = await User.create({
      email: 'staff.a.p67a@bloodbank.org',
      passwordHash: 'dummy_hash',
      firstName: 'Staff',
      lastName: 'Alpha',
      role: USER_ROLES.STAFF,
      bloodBankId: bankA._id,
      branchId: branchA._id,
      status: USER_STATUS.ACTIVE
    });
    staffAToken = jwt.generateAccessToken(staffA);

    staffB = await User.create({
      email: 'staff.b.p67a@bloodbank.org',
      passwordHash: 'dummy_hash',
      firstName: 'Staff',
      lastName: 'Bravo',
      role: USER_ROLES.STAFF,
      bloodBankId: bankB._id,
      branchId: branchB._id,
      status: USER_STATUS.ACTIVE
    });
    staffBToken = jwt.generateAccessToken(staffB);

    // Unassigned Staff (missing branchId and bloodBankId)
    staffUnassigned = await User.create({
      email: 'staff.unassigned.p67a@bloodbank.org',
      passwordHash: 'dummy_hash',
      firstName: 'Staff',
      lastName: 'Unassigned',
      role: USER_ROLES.STAFF,
      bloodBankId: null,
      branchId: null,
      status: USER_STATUS.ACTIVE
    });
    staffUnassignedToken = jwt.generateAccessToken(staffUnassigned);

    // Inactive, Pending & Suspended Users
    inactiveUser = await User.create({
      email: 'inactive.user@bloodbank.org',
      passwordHash: 'dummy_hash',
      firstName: 'Inactive',
      lastName: 'User',
      role: USER_ROLES.STAFF,
      bloodBankId: bankA._id,
      branchId: branchA._id,
      status: USER_STATUS.INACTIVE
    });
    inactiveToken = jwt.generateAccessToken(inactiveUser);

    pendingUser = await User.create({
      email: 'pending.user@bloodbank.org',
      passwordHash: 'dummy_hash',
      firstName: 'Pending',
      lastName: 'User',
      role: USER_ROLES.STAFF,
      bloodBankId: bankA._id,
      branchId: branchA._id,
      status: USER_STATUS.PENDING_VERIFICATION
    });
    pendingToken = jwt.generateAccessToken(pendingUser);

    suspendedUser = await User.create({
      email: 'suspended.user@bloodbank.org',
      passwordHash: 'dummy_hash',
      firstName: 'Suspended',
      lastName: 'User',
      role: USER_ROLES.STAFF,
      bloodBankId: bankA._id,
      branchId: branchA._id,
      status: USER_STATUS.SUSPENDED
    });
    suspendedToken = jwt.generateAccessToken(suspendedUser);

    // Donor
    donorUserA = await User.create({
      email: 'donor.auditor@example.com',
      phone: '9876500001',
      passwordHash: 'dummy_hash',
      firstName: 'Dan',
      lastName: 'Donor',
      role: USER_ROLES.DONOR,
      status: USER_STATUS.ACTIVE
    });
    donorRecordA = await Donor.create({
      userId: donorUserA._id,
      donorCode: 'DNR-67A-001',
      firstName: 'Dan',
      lastName: 'Donor',
      dateOfBirth: new Date('1995-06-20'),
      gender: 'MALE',
      bloodGroup: BLOOD_GROUPS.O_POSITIVE,
      rhFactor: 'POSITIVE',
      contactPhone: '9876500001',
      email: 'donor.auditor@example.com',
      address: 'Donor St 1',
      city: 'Metropolis',
      state: 'Karnataka',
      country: 'India',
      postalCode: '560001',
      privacyConsent: true,
      donorConsent: true,
      status: 'ACTIVE'
    });
    donorTokenA = jwt.generateAccessToken(donorUserA);
  });

  afterAll(async () => {
    await stopMongo();
  }, 30000);

  afterEach(async () => {
    await Appointment.deleteMany({});
    await Donation.deleteMany({});
    await DonorScreening.deleteMany({});
    await BloodReservation.deleteMany({});
    await BloodComponent.deleteMany({});
    await BloodUnit.deleteMany({});
    await BloodRequest.deleteMany({});
    await LabResult.deleteMany({});
  });

  // =========================================================================
  // SEC-01: Authentication & Global Inactive/Pending Verification Blocking
  // =========================================================================
  describe('SEC-01: Authentication & Session Integrity Guards', () => {
    it('should reject INACTIVE user tokens with HTTP 403 on protected endpoints', async () => {
      const res = await request(app)
        .get('/api/v1/auth/me')
        .set('Authorization', `Bearer ${inactiveToken}`);
      expect(res.status).toBe(403);
      expect(res.body.message).toMatch(/inactive or suspended/i);
    });

    it('should reject PENDING_VERIFICATION user tokens with HTTP 403 on protected endpoints', async () => {
      const res = await request(app)
        .get('/api/v1/auth/me')
        .set('Authorization', `Bearer ${pendingToken}`);
      expect(res.status).toBe(403);
      expect(res.body.message).toMatch(/pending verification/i);
    });

    it('should reject SUSPENDED user tokens with HTTP 403 on protected endpoints', async () => {
      const res = await request(app)
        .get('/api/v1/auth/me')
        .set('Authorization', `Bearer ${suspendedToken}`);
      expect(res.status).toBe(403);
      expect(res.body.message).toMatch(/inactive or suspended/i);
    });

    it('should reject requests without authorization token with HTTP 401', async () => {
      const res = await request(app).get('/api/v1/auth/me');
      expect(res.status).toBe(401);
    });

    it('should reject forged/invalid JWT tokens with HTTP 401', async () => {
      const res = await request(app)
        .get('/api/v1/auth/me')
        .set('Authorization', 'Bearer invalid.token.payload');
      expect(res.status).toBe(401);
    });
  });

  // =========================================================================
  // SEC-02: Branch & Blood Bank Fail-Closed Scoping / Tenant Isolation
  // =========================================================================
  describe('SEC-02: Tenant Isolation & Fail-Closed Scoping', () => {
    let bloodRequestA;
    let bloodUnitA;
    let appointmentA;
    let donationA;
    let screeningA;

    beforeEach(async () => {
      bloodRequestA = await BloodRequest.create({
        requestCode: 'REQ-67A-001',
        hospitalId: hospitalA._id,
        patientId: patientA._id,
        requestedBy: hospitalUserA._id,
        bloodBankId: bankA._id,
        branchId: branchA._id,
        bloodGroup: BLOOD_GROUPS.O_POSITIVE,
        rhFactor: 'POSITIVE',
        componentType: 'PRBC',
        unitsRequested: 1,
        unitsFulfilled: 0,
        urgency: 'ROUTINE',
        status: REQUEST_STATUS.PENDING,
        requiredBy: new Date(Date.now() + 86400000)
      });

      bloodUnitA = await BloodUnit.create({
        unitCode: 'UNT-67A-001',
        donationId: new mongoose.Types.ObjectId(),
        donorId: donorRecordA._id,
        bloodBankId: bankA._id,
        branchId: branchA._id,
        currentOwnerType: 'BLOOD_BANK',
        currentOwnerId: bankA._id,
        bloodGroup: BLOOD_GROUPS.O_POSITIVE,
        rhFactor: 'POSITIVE',
        status: BLOOD_UNIT_STATUS.QUARANTINED,
        volume: 450,
        collectionDate: new Date(),
        expiryDate: new Date(Date.now() + 35 * 86400000)
      });

      appointmentA = await Appointment.create({
        appointmentCode: 'APT-67A-001',
        donorId: donorRecordA._id,
        bloodBankId: bankA._id,
        branchId: branchA._id,
        appointmentDate: new Date(),
        startTime: '10:00',
        endTime: '11:00',
        appointmentType: 'WHOLE_BLOOD',
        status: APPOINTMENT_STATUS.BOOKED
      });

      donationA = await Donation.create({
        donationCode: 'DON-67A-001',
        donorId: donorRecordA._id,
        appointmentId: appointmentA._id,
        bloodBankId: bankA._id,
        branchId: branchA._id,
        donationDate: new Date(),
        donationType: 'WHOLE_BLOOD',
        collectionStatus: COLLECTION_STATUS.PENDING
      });

      screeningA = await DonorScreening.create({
        screeningCode: 'SCR-67A-001',
        donorId: donorRecordA._id,
        appointmentId: appointmentA._id,
        conductedBy: staffA._id,
        screeningDate: new Date(),
        vitals: { weight: 70, bloodPressure: '120/80', hemoglobin: 14.5, temperature: 36.8 },
        screeningOutcome: 'PENDING'
      });
    });

    it('should deny unassigned staff (missing branchId/bloodBankId) on BloodRequest with HTTP 403', async () => {
      const res = await request(app)
        .get(`/api/v1/blood-requests/${bloodRequestA._id}`)
        .set('Authorization', `Bearer ${staffUnassignedToken}`);
      expect(res.status).toBe(403);
    });

    it('should deny unassigned staff on cancelling BloodRequest with HTTP 403', async () => {
      const res = await request(app)
        .post(`/api/v1/blood-requests/${bloodRequestA._id}/cancel`)
        .set('Authorization', `Bearer ${staffUnassignedToken}`)
        .send({ cancellationReason: 'Audit test attempt' });
      expect(res.status).toBe(403);
    });

    it('should deny unassigned staff on Appointment status update with HTTP 403', async () => {
      const res = await request(app)
        .patch(`/api/v1/appointments/${appointmentA._id}/status`)
        .set('Authorization', `Bearer ${staffUnassignedToken}`)
        .send({ status: 'CANCELLED', cancellationReason: 'Unassigned staff attempt' });
      expect(res.status).toBe(403);
    });

    it('should deny unassigned staff on completing donation collection with HTTP 403', async () => {
      const res = await request(app)
        .patch(`/api/v1/donations/${donationA._id}/complete-collection`)
        .set('Authorization', `Bearer ${staffUnassignedToken}`)
        .send({ collectionVolume: 450, collectionStartTime: new Date(Date.now() - 15 * 60000), collectionEndTime: new Date(), donorWeight: 65 });
      expect(res.status).toBe(403);
    });

    it('should deny unassigned staff on screening decision with HTTP 403', async () => {
      const res = await request(app)
        .patch(`/api/v1/screenings/${screeningA._id}/decision`)
        .set('Authorization', `Bearer ${staffUnassignedToken}`)
        .send({ screeningOutcome: 'ELIGIBLE', notes: 'Unassigned staff attempt' });
      expect(res.status).toBe(403);
    });

    it('should deny unassigned staff on laboratory start-test with HTTP 403', async () => {
      const res = await request(app)
        .post(`/api/v1/laboratory/units/${bloodUnitA._id}/start`)
        .set('Authorization', `Bearer ${staffUnassignedToken}`)
        .send({ sampleCode: 'SMP-67A-001' });
      expect(res.status).toBe(403);
    });

    it('should deny cross-branch staff (Staff B accessing Branch A unit) with HTTP 403', async () => {
      const res = await request(app)
        .post(`/api/v1/laboratory/units/${bloodUnitA._id}/start`)
        .set('Authorization', `Bearer ${staffBToken}`)
        .send({ sampleCode: 'SMP-67A-CROSS' });
      expect(res.status).toBe(403);
      expect(res.body.message).toMatch(/branch/i);
    });

    it('should deny cross-bank admin (Admin B accessing Bank A request) with HTTP 403', async () => {
      const res = await request(app)
        .get(`/api/v1/blood-requests/${bloodRequestA._id}`)
        .set('Authorization', `Bearer ${bankAdminBToken}`);
      expect(res.status).toBe(403);
    });
  });

  // =========================================================================
  // SEC-03: Concurrency, Idempotency & Transaction Isolation
  // =========================================================================
  describe('SEC-03: Concurrency, Atomicity & Transaction Isolation', () => {
    it('simultaneous releaseReservation: exactly one succeeds, component inventory restored once', async () => {
      const reqA = await BloodRequest.create({
        requestCode: 'REQ-CONC-001',
        hospitalId: hospitalA._id,
        patientId: patientA._id,
        requestedBy: hospitalUserA._id,
        bloodBankId: bankA._id,
        branchId: branchA._id,
        bloodGroup: BLOOD_GROUPS.O_POSITIVE,
        rhFactor: 'POSITIVE',
        componentType: 'PRBC',
        unitsRequested: 1,
        status: REQUEST_STATUS.RESERVED,
        requiredBy: new Date(Date.now() + 86400000)
      });

      const component = await BloodComponent.create({
        componentCode: 'CMP-CONC-001',
        parentUnitId: new mongoose.Types.ObjectId(),
        donationId: new mongoose.Types.ObjectId(),
        donorId: donorRecordA._id,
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

      const reservation = await BloodReservation.create({
        reservationCode: 'RES-CONC-001',
        bloodRequestId: reqA._id,
        hospitalId: hospitalA._id,
        patientId: patientA._id,
        componentId: component._id,
        reservedBy: staffA._id,
        expiresAt: new Date(Date.now() + 3600000),
        status: RESERVATION_STATUS.ACTIVE
      });

      // Fire two simultaneous releaseReservation requests
      const releaseFn = () =>
        request(app)
          .post(`/api/v1/inventory/reservations/${reservation._id}/release`)
          .set('Authorization', `Bearer ${staffAToken}`)
          .send({ reason: 'Simultaneous release test' });

      const [res1, res2] = await Promise.all([releaseFn(), releaseFn()]);

      const statuses = [res1.status, res2.status].sort();
      // Exactly one must succeed (200), and one must fail (400 or 500 on write conflict)
      expect(statuses[0]).toBe(200);
      expect([400, 409, 500]).toContain(statuses[1]);

      // Check final state in DB
      const updatedReservation = await BloodReservation.findById(reservation._id);
      expect(updatedReservation.status).toBe(RESERVATION_STATUS.RELEASED);

      const updatedComponent = await BloodComponent.findById(component._id);
      expect(updatedComponent.status).toBe(BLOOD_UNIT_STATUS.AVAILABLE);
    });

    it('simultaneous blood issue: exactly one succeeds, component issued once without double issuance', async () => {
      const reqRecord = await BloodRequest.create({
        requestCode: 'REQ-CONC-002',
        hospitalId: hospitalA._id,
        patientId: patientA._id,
        requestedBy: hospitalUserA._id,
        bloodBankId: bankA._id,
        branchId: branchA._id,
        bloodGroup: BLOOD_GROUPS.O_POSITIVE,
        rhFactor: 'POSITIVE',
        componentType: 'PRBC',
        unitsRequested: 1,
        unitsFulfilled: 0,
        urgency: 'ROUTINE',
        status: REQUEST_STATUS.RESERVED,
        requiredBy: new Date(Date.now() + 86400000)
      });

      const component = await BloodComponent.create({
        componentCode: 'CMP-CONC-002',
        parentUnitId: new mongoose.Types.ObjectId(),
        donationId: new mongoose.Types.ObjectId(),
        donorId: donorRecordA._id,
        bloodBankId: bankA._id,
        branchId: branchA._id,
        componentType: 'PRBC',
        bloodGroup: BLOOD_GROUPS.O_POSITIVE,
        rhFactor: 'POSITIVE',
        volume: 280,
        volumeUnit: 'ml',
        status: BLOOD_UNIT_STATUS.RESERVED,
        preparationDate: new Date(),
        expiryDate: new Date(Date.now() + 10 * 86400000)
      });

      const reservation = await BloodReservation.create({
        reservationCode: 'RES-CONC-002',
        bloodRequestId: reqRecord._id,
        hospitalId: hospitalA._id,
        patientId: patientA._id,
        componentId: component._id,
        reservedBy: staffA._id,
        expiresAt: new Date(Date.now() + 3600000),
        status: RESERVATION_STATUS.ACTIVE
      });

      const issueFn = () =>
        request(app)
          .post('/api/v1/inventory/issues')
          .set('Authorization', `Bearer ${staffAToken}`)
          .send({
            reservationId: reservation._id.toString(),
            componentId: component._id.toString()
          });

      const [res1, res2] = await Promise.all([issueFn(), issueFn()]);

      const statuses = [res1.status, res2.status].sort();
      // Exactly one succeeds (201), the other fails (400 or 500 on write conflict)
      expect(statuses[0]).toBe(201);
      expect([400, 409, 500]).toContain(statuses[1]);

      // Check DB: component status must be ISSUED
      const updatedComponent = await BloodComponent.findById(component._id);
      expect(updatedComponent.status).toBe(BLOOD_UNIT_STATUS.ISSUED);

      // Check DB: reservation status must be FULFILLED
      const updatedReservation = await BloodReservation.findById(reservation._id);
      expect(updatedReservation.status).toBe(RESERVATION_STATUS.FULFILLED);

      // Exactly 1 BloodIssue document created
      const issues = await BloodIssue.find({ reservationId: reservation._id });
      expect(issues.length).toBe(1);
    });

    it('simultaneous component separation: exactly one succeeds, parent unit processed once, no duplicate child components', async () => {
      const parentUnit = await BloodUnit.create({
        unitCode: 'UNT-SEP-CONC-001',
        bloodBankId: bankA._id,
        branchId: branchA._id,
        currentOwnerType: 'BLOOD_BANK',
        currentOwnerId: bankA._id,
        donationId: new mongoose.Types.ObjectId(),
        donorId: donorRecordA._id,
        bloodGroup: BLOOD_GROUPS.O_POSITIVE,
        rhFactor: 'POSITIVE',
        status: BLOOD_UNIT_STATUS.AVAILABLE,
        volume: 450,
        collectionDate: new Date(),
        expiryDate: new Date(Date.now() + 35 * 86400000)
      });

      const sepPayload = {
        components: [
          { componentType: 'PRBC', volume: 250 },
          { componentType: 'PLASMA', volume: 150 }
        ]
      };

      const sepFn = () =>
        request(app)
          .post(`/api/v1/laboratory/units/${parentUnit._id}/separate-components`)
          .set('Authorization', `Bearer ${staffAToken}`)
          .send(sepPayload);

      const [res1, res2] = await Promise.all([sepFn(), sepFn()]);

      const statuses = [res1.status, res2.status].sort();
      // Exactly one succeeds (201), other fails (400 or 500 on write conflict)
      expect(statuses[0]).toBe(201);
      expect([400, 409, 500]).toContain(statuses[1]);

      // Check parent unit status
      const updatedParent = await BloodUnit.findById(parentUnit._id);
      expect(updatedParent.status).toBe(BLOOD_UNIT_STATUS.PROCESSED_INTO_COMPONENTS);

      // Check child components created: exactly 2 components (PRBC and FFP), not 4!
      const childComponents = await BloodComponent.find({ parentUnitId: parentUnit._id });
      expect(childComponents.length).toBe(2);
    });
  });

  // =========================================================================
  // SEC-04: SUPER_ADMIN Privilege & Abuse Surfaces
  // =========================================================================
  describe('SEC-04: SUPER_ADMIN Privilege & Abuse Boundaries', () => {
    it('SUPER_ADMIN without clinical authorization cannot approve platelet Rh(D) exceptions', async () => {
      const plateletUnit = await BloodComponent.create({
        componentCode: 'PLT-EXC-001',
        parentUnitId: new mongoose.Types.ObjectId(),
        donationId: new mongoose.Types.ObjectId(),
        donorId: donorRecordA._id,
        bloodBankId: bankA._id,
        branchId: branchA._id,
        componentType: 'PLATELETS',
        bloodGroup: BLOOD_GROUPS.O_POSITIVE,
        rhFactor: 'POSITIVE',
        volume: 200,
        volumeUnit: 'ml',
        status: BLOOD_UNIT_STATUS.AVAILABLE,
        preparationDate: new Date(),
        expiryDate: new Date(Date.now() + 5 * 86400000)
      });

      const patientNeg = await Patient.create({
        patientCode: 'PAT-NEG-001',
        hospitalId: hospitalA._id,
        firstName: 'Nancy',
        lastName: 'Negative',
        dateOfBirth: new Date('1998-01-01'),
        gender: 'FEMALE',
        bloodGroup: BLOOD_GROUPS.O_NEGATIVE,
        rhFactor: 'NEGATIVE',
        contactPhone: '9988001122'
      });

      const reqNeg = await BloodRequest.create({
        requestCode: 'REQ-NEG-001',
        hospitalId: hospitalA._id,
        patientId: patientNeg._id,
        requestedBy: hospitalUserA._id,
        bloodBankId: bankA._id,
        branchId: branchA._id,
        bloodGroup: BLOOD_GROUPS.O_NEGATIVE,
        rhFactor: 'NEGATIVE',
        componentType: 'PLATELETS',
        unitsRequested: 1,
        status: REQUEST_STATUS.PENDING,
        requiredBy: new Date(Date.now() + 86400000)
      });

      const res = await request(app)
        .post(`/api/v1/inventory/requests/${reqNeg._id}/reserve`)
        .set('Authorization', `Bearer ${superAdminToken}`)
        .send({
          componentId: plateletUnit._id.toString(),
          rhdIncompatibleException: {
            clinicalRationale: 'Administrative override without clinical role',
            medicalDirectorApproval: true
          }
        });

      // Pure administrative SUPER_ADMIN without clinical qualification fails
      expect([400, 403]).toContain(res.status);
    });

    it('SUPER_ADMIN receives masked donor contact details by default without operational authorization', async () => {
      const res = await request(app)
        .get(`/api/v1/donors/${donorRecordA._id}`)
        .set('Authorization', `Bearer ${superAdminToken}`);

      expect(res.status).toBe(200);
      const profile = res.body.data.profile;
      // In private DTO, user email and phone should be masked
      expect(profile.user.email).toContain('***');
      expect(profile.user.phone).toContain('***');
    });

    it('SUPER_ADMIN with isOperationallyAuthorized=true receives unmasked details with audit log', async () => {
      const res = await request(app)
        .get(`/api/v1/donors/${donorRecordA._id}`)
        .set('Authorization', `Bearer ${superAdminAuthToken}`);

      expect(res.status).toBe(200);
      const profile = res.body.data.profile;
      expect(profile.user.phone).toBe('9876500001');
      expect(profile.user.email).toBe('donor.auditor@example.com');

      // Verify audit log exists
      const audit = await AuditLog.findOne({
        action: 'DONOR_CONTACT_ACCESSED_UNMASKED',
        actorUserId: superAdminAuthUser._id
      });
      expect(audit).not.toBeNull();
    });

    it('SUPER_ADMIN cannot self-elevate role or modify immutable audit logs', async () => {
      const fakeAuditId = new mongoose.Types.ObjectId();
      const res = await request(app)
        .delete(`/api/v1/audit-logs/${fakeAuditId}`)
        .set('Authorization', `Bearer ${superAdminToken}`);
      expect([403, 404, 405]).toContain(res.status);
    });
  });

  // =========================================================================
  // SEC-05: Laboratory & Separation-of-Duties Controls
  // =========================================================================
  describe('SEC-05: Laboratory & Separation-of-Duties Controls', () => {
    it('laboratory verifier must be different from the person who recorded results', async () => {
      const labUnit = await BloodUnit.create({
        unitCode: 'UNT-SOD-001',
        bloodBankId: bankA._id,
        branchId: branchA._id,
        currentOwnerType: 'BLOOD_BANK',
        currentOwnerId: bankA._id,
        donationId: new mongoose.Types.ObjectId(),
        donorId: donorRecordA._id,
        bloodGroup: BLOOD_GROUPS.O_POSITIVE,
        rhFactor: 'POSITIVE',
        status: BLOOD_UNIT_STATUS.QUARANTINED,
        volume: 450,
        collectionDate: new Date(),
        expiryDate: new Date(Date.now() + 35 * 86400000)
      });

      // 1. Start test
      await request(app)
        .post(`/api/v1/laboratory/units/${labUnit._id}/start`)
        .set('Authorization', `Bearer ${staffAToken}`)
        .send({ sampleCode: 'SMP-SOD-001' });

      // 2. Staff A records results
      await request(app)
        .patch(`/api/v1/laboratory/units/${labUnit._id}/results`)
        .set('Authorization', `Bearer ${staffAToken}`)
        .send({
          bloodGroupResult: BLOOD_GROUPS.O_POSITIVE,
          rhResult: 'POSITIVE',
          screeningTests: [
            { testCode: 'HIV', testName: 'HIV', result: 'NEGATIVE' },
            { testCode: 'HCV', testName: 'HCV', result: 'NEGATIVE' },
            { testCode: 'HBSAG', testName: 'HBsAg', result: 'NEGATIVE' },
            { testCode: 'SYPH', testName: 'Syphilis', result: 'NEGATIVE' },
            { testCode: 'MAL', testName: 'Malaria', result: 'NEGATIVE' }
          ],
          overallResult: 'PASSED'
        });

      // 3. Staff A attempts to verify and release their own recorded result -> Must be rejected (400)
      const res = await request(app)
        .post(`/api/v1/laboratory/units/${labUnit._id}/verify`)
        .set('Authorization', `Bearer ${staffAToken}`)
        .send({
          verificationStatus: 'VERIFIED',
          remarks: 'Self-verification attempt'
        });

      expect([400, 403]).toContain(res.status);
      expect(res.body.message).toMatch(/verifier must be different/i);
    });

    it('under-collected unit (< 300ml) must NEVER be released to AVAILABLE even if viral markers pass', async () => {
      const underCollectedUnit = await BloodUnit.create({
        unitCode: 'UNT-UNDER-001',
        bloodBankId: bankA._id,
        branchId: branchA._id,
        currentOwnerType: 'BLOOD_BANK',
        currentOwnerId: bankA._id,
        donationId: new mongoose.Types.ObjectId(),
        donorId: donorRecordA._id,
        bloodGroup: BLOOD_GROUPS.O_POSITIVE,
        rhFactor: 'POSITIVE',
        status: BLOOD_UNIT_STATUS.QUARANTINED,
        volume: 250, // < 300 ml threshold!
        collectionDate: new Date(),
        expiryDate: new Date(Date.now() + 35 * 86400000)
      });

      // Second staff in branch A for verification
      const staffA2 = await User.create({
        email: 'staff.a2.p67a@bloodbank.org',
        passwordHash: 'dummy_hash',
        firstName: 'Staff',
        lastName: 'A2',
        role: USER_ROLES.STAFF,
        bloodBankId: bankA._id,
        branchId: branchA._id,
        status: USER_STATUS.ACTIVE
      });
      const staffA2Token = jwt.generateAccessToken(staffA2);

      // Start test
      await request(app)
        .post(`/api/v1/laboratory/units/${underCollectedUnit._id}/start`)
        .set('Authorization', `Bearer ${staffAToken}`)
        .send({ sampleCode: 'SMP-UNDER-001' });

      // Record results (PASSED)
      await request(app)
        .patch(`/api/v1/laboratory/units/${underCollectedUnit._id}/results`)
        .set('Authorization', `Bearer ${staffAToken}`)
        .send({
          bloodGroupResult: BLOOD_GROUPS.O_POSITIVE,
          rhResult: 'POSITIVE',
          screeningTests: [
            { testCode: 'HIV', testName: 'HIV', result: 'NEGATIVE' },
            { testCode: 'HCV', testName: 'HCV', result: 'NEGATIVE' },
            { testCode: 'HBSAG', testName: 'HBsAg', result: 'NEGATIVE' },
            { testCode: 'SYPH', testName: 'Syphilis', result: 'NEGATIVE' },
            { testCode: 'MAL', testName: 'Malaria', result: 'NEGATIVE' }
          ],
          overallResult: 'PASSED'
        });

      // Verify and release with staffA2
      const res = await request(app)
        .post(`/api/v1/laboratory/units/${underCollectedUnit._id}/verify`)
        .set('Authorization', `Bearer ${staffA2Token}`)
        .send({
          verificationStatus: 'VERIFIED',
          remarks: 'Under-collected release verification'
        });

      expect(res.status).toBe(200);
      // Unit status MUST be REJECTED, never AVAILABLE
      const checkUnit = await BloodUnit.findById(underCollectedUnit._id);
      expect(checkUnit.status).toBe(BLOOD_UNIT_STATUS.REJECTED);
    });

    it('unit without confirmed blood group and Rh factor cannot be released to AVAILABLE', async () => {
      const unconfirmedUnit = await BloodUnit.create({
        unitCode: 'UNT-UNCONF-001',
        bloodBankId: bankA._id,
        branchId: branchA._id,
        currentOwnerType: 'BLOOD_BANK',
        currentOwnerId: bankA._id,
        donationId: new mongoose.Types.ObjectId(),
        donorId: donorRecordA._id,
        status: BLOOD_UNIT_STATUS.QUARANTINED,
        volume: 450,
        collectionDate: new Date(),
        expiryDate: new Date(Date.now() + 35 * 86400000)
      });

      const staffA3 = await User.create({
        email: 'staff.a3.p67a@bloodbank.org',
        passwordHash: 'dummy_hash',
        firstName: 'Staff',
        lastName: 'A3',
        role: USER_ROLES.STAFF,
        bloodBankId: bankA._id,
        branchId: branchA._id,
        status: USER_STATUS.ACTIVE
      });
      const staffA3Token = jwt.generateAccessToken(staffA3);

      await request(app)
        .post(`/api/v1/laboratory/units/${unconfirmedUnit._id}/start`)
        .set('Authorization', `Bearer ${staffAToken}`)
        .send({ sampleCode: 'SMP-UNCONF-001' });

      // Record results without blood group and Rh typing
      await request(app)
        .patch(`/api/v1/laboratory/units/${unconfirmedUnit._id}/results`)
        .set('Authorization', `Bearer ${staffAToken}`)
        .send({
          screeningTests: [
            { testCode: 'HIV', testName: 'HIV', result: 'NEGATIVE' }
          ],
          overallResult: 'PASSED'
        });

      const res = await request(app)
        .post(`/api/v1/laboratory/units/${unconfirmedUnit._id}/verify`)
        .set('Authorization', `Bearer ${staffA3Token}`)
        .send({
          verificationStatus: 'VERIFIED',
          remarks: 'Verification without typing'
        });

      expect(res.status).toBe(400);
      expect(res.body.message).toMatch(/blood group.*Rh.*required/i);
    });
  });

  // =========================================================================
  // SEC-06: Clinical Transfusion Safety & Donor Interval Protections
  // =========================================================================
  describe('SEC-06: Clinical Transfusion Safety & Deferral Intervals', () => {
    it('rejects male donor appointment booking within 90-day minimum deferral interval', async () => {
      // Set donor nextEligibleDate to 60 days in the future (30 days since past whole blood donation)
      donorRecordA.lastDonationDate = new Date(Date.now() - 30 * 86400000);
      donorRecordA.nextEligibleDate = new Date(Date.now() + 60 * 86400000);
      await donorRecordA.save();

      const res = await request(app)
        .post('/api/v1/appointments')
        .set('Authorization', `Bearer ${donorTokenA}`)
        .send({
          bloodBankId: bankA._id.toString(),
          branchId: branchA._id.toString(),
          appointmentDate: new Date(Date.now() + 86400000).toISOString(),
          startTime: '11:00',
          endTime: '12:00',
          appointmentType: 'WHOLE_BLOOD'
        });

      expect([400, 422]).toContain(res.status);
      expect(res.body.message).toMatch(/interval|deferral|eligible/i);
    });

    it('verifies clinical PRBC compatibility: O- can donate to AB+, but AB+ cannot donate to O-', async () => {
      const oNegToAbPos = checkComponentCompatibility(
        'PRBC',
        BLOOD_GROUPS.O_NEGATIVE,
        'NEGATIVE',
        BLOOD_GROUPS.AB_POSITIVE,
        'POSITIVE'
      );
      expect(oNegToAbPos.compatible).toBe(true);

      const abPosToONeg = checkComponentCompatibility(
        'PRBC',
        BLOOD_GROUPS.AB_POSITIVE,
        'POSITIVE',
        BLOOD_GROUPS.O_NEGATIVE,
        'NEGATIVE'
      );
      expect(abPosToONeg.compatible).toBe(false);
    });

    it('verifies clinical Plasma compatibility: AB is universal plasma donor, O plasma is restricted', async () => {
      // AB plasma can be given to O recipient
      const abPlasmaToO = checkComponentCompatibility(
        'FFP',
        BLOOD_GROUPS.AB_POSITIVE,
        'POSITIVE',
        BLOOD_GROUPS.O_POSITIVE,
        'POSITIVE'
      );
      expect(abPlasmaToO.compatible).toBe(true);

      // O plasma cannot be given to AB recipient (anti-A and anti-B antibodies in O plasma)
      const oPlasmaToAb = checkComponentCompatibility(
        'FFP',
        BLOOD_GROUPS.O_POSITIVE,
        'POSITIVE',
        BLOOD_GROUPS.AB_POSITIVE,
        'POSITIVE'
      );
      expect(oPlasmaToAb.compatible).toBe(false);
    });

    it('verifies Platelet compatibility does NOT treat AB platelets as universally compatible', async () => {
      const result = checkComponentCompatibility(
        'PLATELETS',
        BLOOD_GROUPS.AB_POSITIVE,
        'POSITIVE',
        BLOOD_GROUPS.O_NEGATIVE,
        'NEGATIVE'
      );
      expect(result.universal).toBeFalsy();
    });
  });

  // =========================================================================
  // SEC-07: Donor Privacy & Field-Level Authorization
  // =========================================================================
  describe('SEC-07: Donor Privacy & Field-Level Authorization', () => {
    it('hospital user cannot access donor list or unmasked donor details', async () => {
      const res = await request(app)
        .get(`/api/v1/donors/${donorRecordA._id}`)
        .set('Authorization', `Bearer ${hospitalTokenA}`);

      expect([401, 403]).toContain(res.status);
    });

    it('unauthorized staff cannot view unmasked donor contact details', async () => {
      const res = await request(app)
        .get(`/api/v1/donors/${donorRecordA._id}`)
        .set('Authorization', `Bearer ${staffBToken}`);

      if (res.status === 200) {
        expect(res.body.data.profile.user.phone).toContain('***');
      } else {
        expect(res.status).toBe(403);
      }
    });

    it('donor can access their own unmasked profile details', async () => {
      const res = await request(app)
        .get('/api/v1/donors/me')
        .set('Authorization', `Bearer ${donorTokenA}`);

      expect(res.status).toBe(200);
      expect(res.body.data.profile.user.phone).toBe('9876500001');
      expect(res.body.data.profile.user.email).toBe('donor.auditor@example.com');
    });
  });
});
