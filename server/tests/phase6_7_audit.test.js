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
  VERIFICATION_STATUS
} = require('../src/constants');
const jwt = require('../src/utils/jwt');

describe('Phase 6.7 — Production Readiness & Cross-Module Security Audit', () => {
  let bankA, bankB;
  let branchA, branchB;
  let hospitalA, hospitalB;
  let patientA, patientB;

  let superAdminUser, superAdminToken;
  let bankAdminA, bankAdminAToken;
  let bankAdminB, bankAdminBToken;
  let staffA, staffAToken;
  let staffB, staffBToken;
  let donorUserA, donorRecordA, donorTokenA;
  let donorUserB, donorRecordB, donorTokenB;
  let hospitalUserA, hospitalTokenA;
  let hospitalUserB, hospitalTokenB;

  beforeAll(async () => {
    await startMongo();

    // 1. Create Blood Banks
    bankA = await BloodBank.create({
      registrationNumber: 'REG-67-A',
      name: 'City Central Blood Bank A',
      licenseNumber: 'LIC-67-A',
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
      registrationNumber: 'REG-67-B',
      name: 'Metro Regional Blood Bank B',
      licenseNumber: 'LIC-67-B',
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

    // 2. Create Branches
    branchA = await BloodBankBranch.create({
      bloodBankId: bankA._id,
      branchCode: 'BRA-67-01',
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
      branchCode: 'BRB-67-01',
      name: 'Regional Branch B',
      phone: '9876543221',
      address: 'Branch St B, Gotham',
      city: 'Gotham',
      state: 'Maharashtra',
      country: 'India',
      postalCode: '400001',
      isActive: true
    });

    // 3. Hospital Users & Hospitals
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
      hospitalCode: 'HSP-67-001',
      legalName: 'Memorial Hospital A',
      registrationNumber: 'HOSP-REG-67-A',
      licenseNumber: 'HOSP-LIC-67-A',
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

    hospitalUserB = await User.create({
      email: 'hospital.userB@example.com',
      passwordHash: 'dummy_hash',
      firstName: 'Hospital',
      lastName: 'BUser',
      role: USER_ROLES.HOSPITAL,
      status: USER_STATUS.ACTIVE
    });

    hospitalB = await Hospital.create({
      userId: hospitalUserB._id,
      hospitalCode: 'HSP-67-002',
      legalName: 'General Hospital B',
      registrationNumber: 'HOSP-REG-67-B',
      licenseNumber: 'HOSP-LIC-67-B',
      address: 'Hospital St B',
      city: 'Gotham',
      state: 'Maharashtra',
      country: 'India',
      postalCode: '400001',
      phone: '9876543222',
      email: 'hospB@example.com',
      verificationStatus: VERIFICATION_STATUS.VERIFIED,
      status: 'ACTIVE'
    });
    hospitalUserB.hospitalId = hospitalB._id;
    await hospitalUserB.save();
    hospitalTokenB = jwt.generateAccessToken(hospitalUserB);

    patientA = await Patient.create({
      patientCode: 'PAT-67-001',
      hospitalId: hospitalA._id,
      firstName: 'Alice',
      lastName: 'A',
      dateOfBirth: new Date('1990-01-01'),
      gender: 'FEMALE',
      bloodGroup: 'O_POSITIVE',
      rhFactor: 'POSITIVE',
      contactPhone: '9988776655'
    });

    patientB = await Patient.create({
      patientCode: 'PAT-67-002',
      hospitalId: hospitalB._id,
      firstName: 'Bob',
      lastName: 'B',
      dateOfBirth: new Date('1985-05-15'),
      gender: 'MALE',
      bloodGroup: 'A_POSITIVE',
      rhFactor: 'POSITIVE',
      contactPhone: '9988776644'
    });

    // 4. Create Users & Staff
    superAdminUser = await User.create({
      email: 'superadmin.p67@bloodbank.org',
      passwordHash: 'dummy_hash',
      firstName: 'Super',
      lastName: 'Admin67',
      role: USER_ROLES.SUPER_ADMIN,
      status: USER_STATUS.ACTIVE,
      isOperationallyAuthorized: false
    });
    superAdminToken = jwt.generateAccessToken(superAdminUser);

    bankAdminA = await User.create({
      email: 'admin.banka@bloodbank.org',
      passwordHash: 'dummy_hash',
      firstName: 'Admin',
      lastName: 'BankA',
      role: USER_ROLES.BLOOD_BANK_ADMIN,
      bloodBankId: bankA._id,
      status: USER_STATUS.ACTIVE
    });
    bankAdminAToken = jwt.generateAccessToken(bankAdminA);

    bankAdminB = await User.create({
      email: 'admin.bankb@bloodbank.org',
      passwordHash: 'dummy_hash',
      firstName: 'Admin',
      lastName: 'BankB',
      role: USER_ROLES.BLOOD_BANK_ADMIN,
      bloodBankId: bankB._id,
      status: USER_STATUS.ACTIVE
    });
    bankAdminBToken = jwt.generateAccessToken(bankAdminB);

    staffA = await User.create({
      email: 'staff.a@bloodbank.org',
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
      email: 'staff.b@bloodbank.org',
      passwordHash: 'dummy_hash',
      firstName: 'Staff',
      lastName: 'Beta',
      role: USER_ROLES.STAFF,
      bloodBankId: bankB._id,
      branchId: branchB._id,
      status: USER_STATUS.ACTIVE
    });
    staffBToken = jwt.generateAccessToken(staffB);

    // Donors
    donorUserA = await User.create({
      email: 'donor.alice@example.com',
      passwordHash: 'dummy_hash',
      firstName: 'Alice',
      lastName: 'Donor',
      role: USER_ROLES.DONOR,
      status: USER_STATUS.ACTIVE
    });
    donorRecordA = await Donor.create({
      userId: donorUserA._id,
      donorCode: 'DNR-67-001',
      dateOfBirth: new Date('1995-01-01'),
      gender: 'FEMALE',
      bloodGroup: 'O_POSITIVE',
      rhFactor: 'POSITIVE',
      city: 'Metropolis',
      state: 'Karnataka',
      postalCode: '560001',
      donorConsent: true,
      privacyConsent: true
    });
    donorTokenA = jwt.generateAccessToken(donorUserA);

    donorUserB = await User.create({
      email: 'donor.bob@example.com',
      passwordHash: 'dummy_hash',
      firstName: 'Bob',
      lastName: 'Donor',
      role: USER_ROLES.DONOR,
      status: USER_STATUS.ACTIVE
    });
    donorRecordB = await Donor.create({
      userId: donorUserB._id,
      donorCode: 'DNR-67-002',
      dateOfBirth: new Date('1992-06-15'),
      gender: 'MALE',
      bloodGroup: 'A_POSITIVE',
      rhFactor: 'POSITIVE',
      city: 'Gotham',
      state: 'Maharashtra',
      postalCode: '400001',
      donorConsent: true,
      privacyConsent: true
    });
    donorTokenB = jwt.generateAccessToken(donorUserB);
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

  // ==========================================
  // 1. Cross-Tenant Blood Request Inspection & Cancellation
  // ==========================================
  describe('1. Cross-Tenant Blood Request Scoping', () => {
    let requestA;

    beforeEach(async () => {
      requestA = await BloodRequest.create({
        requestCode: 'REQ-67-001',
        hospitalId: hospitalA._id,
        patientId: patientA._id,
        requestedBy: hospitalUserA._id,
        bloodBankId: bankA._id,
        branchId: branchA._id,
        bloodGroup: 'O_POSITIVE',
        rhFactor: 'POSITIVE',
        componentType: 'PRBC',
        unitsRequested: 1,
        status: REQUEST_STATUS.PENDING,
        urgency: 'ROUTINE',
        requiredBy: new Date(Date.now() + 86400000)
      });
    });

    it('1.1 should allow Bank Admin A and Staff A to view request for Bank A', async () => {
      const resAdmin = await request(app)
        .get(`/api/v1/blood-requests/${requestA._id}`)
        .set('Authorization', `Bearer ${bankAdminAToken}`);
      expect(resAdmin.status).toBe(200);

      const resStaff = await request(app)
        .get(`/api/v1/blood-requests/${requestA._id}`)
        .set('Authorization', `Bearer ${staffAToken}`);
      expect(resStaff.status).toBe(200);
    });

    it('1.2 should block Bank Admin B and Staff B from viewing request for Bank A (IDOR rejection)', async () => {
      const resAdminB = await request(app)
        .get(`/api/v1/blood-requests/${requestA._id}`)
        .set('Authorization', `Bearer ${bankAdminBToken}`);
      expect(resAdminB.status).toBe(403);
      expect(resAdminB.body.message).toMatch(/Blood bank admin restricted to assigned blood bank/i);

      const resStaffB = await request(app)
        .get(`/api/v1/blood-requests/${requestA._id}`)
        .set('Authorization', `Bearer ${staffBToken}`);
      expect(resStaffB.status).toBe(403);
      expect(resStaffB.body.message).toMatch(/Staff restricted/i);
    });

    it('1.3 should block Hospital B from viewing request for Hospital A', async () => {
      const res = await request(app)
        .get(`/api/v1/blood-requests/${requestA._id}`)
        .set('Authorization', `Bearer ${hospitalTokenB}`);
      expect(res.status).toBe(403);
      expect(res.body.message).toMatch(/Cannot access blood requests of another hospital/i);
    });

    it('1.4 should block Bank Admin B and Hospital B from cancelling Bank A / Hospital A request', async () => {
      const resAdminB = await request(app)
        .post(`/api/v1/blood-requests/${requestA._id}/cancel`)
        .set('Authorization', `Bearer ${bankAdminBToken}`);
      expect(resAdminB.status).toBe(403);

      const resHospB = await request(app)
        .post(`/api/v1/blood-requests/${requestA._id}/cancel`)
        .set('Authorization', `Bearer ${hospitalTokenB}`);
      expect(resHospB.status).toBe(403);
    });

    it('1.5 should allow Hospital A or Bank Admin A to cancel request successfully', async () => {
      const res = await request(app)
        .post(`/api/v1/blood-requests/${requestA._id}/cancel`)
        .set('Authorization', `Bearer ${hospitalTokenA}`);
      expect(res.status).toBe(200);
      const updated = await BloodRequest.findById(requestA._id);
      expect(updated.status).toBe(REQUEST_STATUS.CANCELLED);
    });
  });

  // ==========================================
  // 2. Cross-Tenant Reservation Release Protection
  // ==========================================
  describe('2. Cross-Tenant Reservation Release', () => {
    let reqA, compA, resA;

    beforeEach(async () => {
      reqA = await BloodRequest.create({
        requestCode: 'REQ-67-002',
        hospitalId: hospitalA._id,
        patientId: patientA._id,
        requestedBy: hospitalUserA._id,
        bloodBankId: bankA._id,
        branchId: branchA._id,
        bloodGroup: 'O_POSITIVE',
        rhFactor: 'POSITIVE',
        componentType: 'PRBC',
        unitsRequested: 1,
        status: REQUEST_STATUS.RESERVED,
        requiredBy: new Date(Date.now() + 86400000)
      });

      compA = await BloodComponent.create({
        componentCode: 'CMP-67-001',
        parentUnitId: new mongoose.Types.ObjectId(),
        donationId: new mongoose.Types.ObjectId(),
        donorId: donorRecordA._id,
        bloodBankId: bankA._id,
        branchId: branchA._id,
        bloodGroup: 'O_POSITIVE',
        rhFactor: 'POSITIVE',
        componentType: 'PRBC',
        status: BLOOD_UNIT_STATUS.RESERVED,
        volume: 300,
        preparationDate: new Date(),
        expiryDate: new Date(Date.now() + 30 * 86400000)
      });

      resA = await BloodReservation.create({
        reservationCode: 'RSV-67-001',
        bloodRequestId: reqA._id,
        hospitalId: hospitalA._id,
        patientId: patientA._id,
        componentId: compA._id,
        reservedBy: staffA._id,
        expiresAt: new Date(Date.now() + 86400000),
        status: RESERVATION_STATUS.ACTIVE
      });
    });

    it('2.1 should reject cross-tenant reservation release by Staff B or Bank Admin B', async () => {
      const resStaffB = await request(app)
        .post(`/api/v1/inventory/reservations/${resA._id}/release`)
        .set('Authorization', `Bearer ${staffBToken}`)
        .send({ reason: 'Attempted release by competitor' });
      expect(resStaffB.status).toBe(403);
      expect(resStaffB.body.message).toMatch(/Staff restricted/i);

      const resAdminB = await request(app)
        .post(`/api/v1/inventory/reservations/${resA._id}/release`)
        .set('Authorization', `Bearer ${bankAdminBToken}`)
        .send({ reason: 'Attempted release by other bank' });
      expect(resAdminB.status).toBe(403);
      expect(resAdminB.body.message).toMatch(/Blood bank admin restricted to assigned blood bank/i);
    });

    it('2.2 should permit reservation release by legitimate Staff A and return component to AVAILABLE', async () => {
      const resStaffA = await request(app)
        .post(`/api/v1/inventory/reservations/${resA._id}/release`)
        .set('Authorization', `Bearer ${staffAToken}`)
        .send({ reason: 'Legitimate clinical release' });
      expect(resStaffA.status).toBe(200);

      const updatedComp = await BloodComponent.findById(compA._id);
      expect(updatedComp.status).toBe(BLOOD_UNIT_STATUS.AVAILABLE);

      const updatedRes = await BloodReservation.findById(resA._id);
      expect(updatedRes.status).toBe(RESERVATION_STATUS.RELEASED);
    });
  });

  // ==========================================
  // 3. Cross-Tenant Blood Issue IDOR & Expiry Protection
  // ==========================================
  describe('3. Blood Issue Authorization and Expiry Enforcement', () => {
    let reqA, compA, resA;

    beforeEach(async () => {
      reqA = await BloodRequest.create({
        requestCode: 'REQ-67-003',
        hospitalId: hospitalA._id,
        patientId: patientA._id,
        requestedBy: hospitalUserA._id,
        bloodBankId: bankA._id,
        branchId: branchA._id,
        bloodGroup: 'O_POSITIVE',
        rhFactor: 'POSITIVE',
        componentType: 'PRBC',
        unitsRequested: 1,
        status: REQUEST_STATUS.RESERVED,
        requiredBy: new Date(Date.now() + 86400000)
      });

      compA = await BloodComponent.create({
        componentCode: 'CMP-67-002',
        parentUnitId: new mongoose.Types.ObjectId(),
        donationId: new mongoose.Types.ObjectId(),
        donorId: donorRecordA._id,
        bloodBankId: bankA._id,
        branchId: branchA._id,
        bloodGroup: 'O_POSITIVE',
        rhFactor: 'POSITIVE',
        componentType: 'PRBC',
        status: BLOOD_UNIT_STATUS.RESERVED,
        volume: 300,
        preparationDate: new Date(),
        expiryDate: new Date(Date.now() + 10 * 86400000)
      });

      resA = await BloodReservation.create({
        reservationCode: 'RSV-67-002',
        bloodRequestId: reqA._id,
        hospitalId: hospitalA._id,
        patientId: patientA._id,
        componentId: compA._id,
        reservedBy: staffA._id,
        expiresAt: new Date(Date.now() + 86400000),
        status: RESERVATION_STATUS.ACTIVE
      });
    });

    it('3.1 should reject blood issue attempt by cross-tenant Staff B or Bank Admin B', async () => {
      const resStaffB = await request(app)
        .post('/api/v1/inventory/issues')
        .set('Authorization', `Bearer ${staffBToken}`)
        .send({ reservationId: resA._id, componentId: compA._id });
      expect(resStaffB.status).toBe(403);
      expect(resStaffB.body.message).toMatch(/Staff restricted/i);

      const resAdminB = await request(app)
        .post('/api/v1/inventory/issues')
        .set('Authorization', `Bearer ${bankAdminBToken}`)
        .send({ reservationId: resA._id, componentId: compA._id });
      expect(resAdminB.status).toBe(403);
      expect(resAdminB.body.message).toMatch(/Blood bank admin restricted to assigned blood bank/i);
    });

    it('3.2 should reject issue of an expired blood component', async () => {
      // Set component expiry to yesterday
      compA.expiryDate = new Date(Date.now() - 86400000);
      await compA.save();

      const res = await request(app)
        .post('/api/v1/inventory/issues')
        .set('Authorization', `Bearer ${staffAToken}`)
        .send({ reservationId: resA._id, componentId: compA._id });
      expect(res.status).toBe(400);
      expect(res.body.message).toMatch(/Cannot issue expired blood component/i);
    });

    it('3.3 should allow Staff A to issue valid non-expired component', async () => {
      const res = await request(app)
        .post('/api/v1/inventory/issues')
        .set('Authorization', `Bearer ${staffAToken}`)
        .send({ reservationId: resA._id, componentId: compA._id });
      expect(res.status).toBe(201);

      const updatedComp = await BloodComponent.findById(compA._id);
      expect(updatedComp.status).toBe(BLOOD_UNIT_STATUS.ISSUED);

      const updatedReq = await BloodRequest.findById(reqA._id);
      expect(updatedReq.status).toBe(REQUEST_STATUS.FULFILLED);
    });
  });

  // ==========================================
  // 4. Appointment Tenant Isolation & Donor Privacy Leak Prevention
  // ==========================================
  describe('4. Appointment Tenant Isolation and Donor Privacy', () => {
    let aptA, aptB;

    beforeEach(async () => {
      aptA = await Appointment.create({
        appointmentCode: 'APT-67-001',
        donorId: donorRecordA._id,
        bloodBankId: bankA._id,
        branchId: branchA._id,
        appointmentType: 'WHOLE_BLOOD',
        appointmentDate: new Date('2026-12-01'),
        startTime: '10:00',
        endTime: '10:30',
        status: APPOINTMENT_STATUS.BOOKED
      });

      aptB = await Appointment.create({
        appointmentCode: 'APT-67-002',
        donorId: donorRecordB._id,
        bloodBankId: bankB._id,
        branchId: branchB._id,
        appointmentType: 'WHOLE_BLOOD',
        appointmentDate: new Date('2026-12-01'),
        startTime: '11:00',
        endTime: '11:30',
        status: APPOINTMENT_STATUS.BOOKED
      });
    });

    it('4.1 should restrict Staff A to Branch A appointments even if branchId filter points to Branch B', async () => {
      const res = await request(app)
        .get(`/api/v1/appointments?branchId=${branchB._id}`)
        .set('Authorization', `Bearer ${staffAToken}`);
      expect(res.status).toBe(200);
      expect(res.body.data.items).toHaveLength(1);
      expect(res.body.data.items[0]._id.toString()).toBe(aptA._id.toString());
    });

    it('4.2 should restrict Bank Admin A to Bank A appointments', async () => {
      const res = await request(app)
        .get('/api/v1/appointments')
        .set('Authorization', `Bearer ${bankAdminAToken}`);
      expect(res.status).toBe(200);
      expect(res.body.data.items).toHaveLength(1);
      expect(res.body.data.items[0]._id.toString()).toBe(aptA._id.toString());
    });

    it('4.3 should mask donor email in appointment listing for Super Admin without operational authorization', async () => {
      const res = await request(app)
        .get('/api/v1/appointments')
        .set('Authorization', `Bearer ${superAdminToken}`);
      expect(res.status).toBe(200);
      expect(res.body.data.items.length).toBeGreaterThan(0);
      const email = res.body.data.items[0].donorId?.userId?.email;
      expect(email).toBeDefined();
      expect(email).toContain('***');
    });

    it('4.4 should block donor A from modifying donor B appointment status', async () => {
      const res = await request(app)
        .patch(`/api/v1/appointments/${aptB._id}/status`)
        .set('Authorization', `Bearer ${donorTokenA}`)
        .send({ status: APPOINTMENT_STATUS.CANCELLED });
      expect(res.status).toBe(403);
      expect(res.body.message).toMatch(/Cannot modify another donor's appointment/i);
    });

    it('4.5 should block donor from updating appointment status to CHECKED_IN (donor self-checkin bypass)', async () => {
      const res = await request(app)
        .patch(`/api/v1/appointments/${aptA._id}/status`)
        .set('Authorization', `Bearer ${donorTokenA}`)
        .send({ status: APPOINTMENT_STATUS.CHECKED_IN });
      expect(res.status).toBe(403);
      expect(res.body.message).toMatch(/Donors can only cancel appointments/i);
    });

    it('4.6 should allow donor to cancel their own appointment', async () => {
      const res = await request(app)
        .patch(`/api/v1/appointments/${aptA._id}/status`)
        .set('Authorization', `Bearer ${donorTokenA}`)
        .send({ status: APPOINTMENT_STATUS.CANCELLED, reason: 'Personal conflict' });
      expect(res.status).toBe(200);
      const updated = await Appointment.findById(aptA._id);
      expect(updated.status).toBe(APPOINTMENT_STATUS.CANCELLED);
    });
  });

  // ==========================================
  // 5. Donation Queue Tenant Scoping & Cross-Tenant Collection Prevention
  // ==========================================
  describe('5. Donation Queue Scoping and Cross-Facility Collection', () => {
    let donA, donB;

    beforeEach(async () => {
      donA = await Donation.create({
        donationCode: 'DON-67-001',
        donorId: donorRecordA._id,
        bloodBankId: bankA._id,
        branchId: branchA._id,
        donationType: 'WHOLE_BLOOD',
        donationDate: new Date(),
        eligibilityStatus: 'ELIGIBLE',
        collectionStatus: COLLECTION_STATUS.PENDING
      });

      donB = await Donation.create({
        donationCode: 'DON-67-002',
        donorId: donorRecordB._id,
        bloodBankId: bankB._id,
        branchId: branchB._id,
        donationType: 'WHOLE_BLOOD',
        donationDate: new Date(),
        eligibilityStatus: 'ELIGIBLE',
        collectionStatus: COLLECTION_STATUS.PENDING
      });
    });

    it('5.1 should restrict Staff A to Branch A donations in getDonations', async () => {
      const res = await request(app)
        .get('/api/v1/donations')
        .set('Authorization', `Bearer ${staffAToken}`);
      expect(res.status).toBe(200);
      expect(res.body.data.items).toHaveLength(1);
      expect(res.body.data.items[0]._id.toString()).toBe(donA._id.toString());
    });

    it('5.2 should block Staff B from completing collection for Branch A donation', async () => {
      const res = await request(app)
        .patch(`/api/v1/donations/${donA._id}/complete-collection`)
        .set('Authorization', `Bearer ${staffBToken}`)
        .send({
          collectionVolume: 350,
          collectionStartTime: new Date(Date.now() - 15 * 60000),
          collectionEndTime: new Date(),
          donorWeight: 50
        });
      expect(res.status).toBe(403);
      expect(res.body.message).toMatch(/Staff restricted/i);
    });

    it('5.3 should allow Staff A to complete collection for Branch A donation', async () => {
      const res = await request(app)
        .patch(`/api/v1/donations/${donA._id}/complete-collection`)
        .set('Authorization', `Bearer ${staffAToken}`)
        .send({
          collectionVolume: 350,
          collectionStartTime: new Date(Date.now() - 15 * 60000),
          collectionEndTime: new Date(),
          donorWeight: 50
        });
      expect(res.status).toBe(200);
      expect(res.body.data.bloodUnit).toBeDefined();
    });
  });

  // ==========================================
  // 6. Screening Cross-Facility Scoping
  // ==========================================
  describe('6. Screening Cross-Facility Scoping', () => {
    let apptCheckedInA, screeningA;

    beforeEach(async () => {
      apptCheckedInA = await Appointment.create({
        appointmentCode: 'APT-67-003',
        donorId: donorRecordA._id,
        bloodBankId: bankA._id,
        branchId: branchA._id,
        appointmentType: 'WHOLE_BLOOD',
        appointmentDate: new Date(),
        startTime: '09:00',
        endTime: '09:30',
        status: APPOINTMENT_STATUS.CHECKED_IN
      });

      screeningA = await DonorScreening.create({
        screeningCode: 'SCR-67-001',
        donorId: donorRecordA._id,
        appointmentId: apptCheckedInA._id,
        conductedBy: staffA._id,
        vitals: { weight: 55, bloodPressure: '120/80', hemoglobin: 13.5 },
        screeningOutcome: 'PENDING'
      });
    });

    it('6.1 should block Staff B from creating screening for Branch A appointment', async () => {
      const appt2 = await Appointment.create({
        appointmentCode: 'APT-67-004',
        donorId: donorRecordA._id,
        bloodBankId: bankA._id,
        branchId: branchA._id,
        appointmentType: 'WHOLE_BLOOD',
        appointmentDate: new Date(),
        startTime: '10:00',
        endTime: '10:30',
        status: APPOINTMENT_STATUS.CHECKED_IN
      });

      const res = await request(app)
        .post('/api/v1/screenings')
        .set('Authorization', `Bearer ${staffBToken}`)
        .send({
          appointmentId: appt2._id,
          vitals: { weight: 55, bloodPressure: '120/80', hemoglobin: 13.5 }
        });
      expect(res.status).toBe(403);
      expect(res.body.message).toMatch(/Staff restricted/i);
    });

    it('6.2 should block Staff B from recording decision for Branch A screening', async () => {
      const res = await request(app)
        .patch(`/api/v1/screenings/${screeningA._id}/decision`)
        .set('Authorization', `Bearer ${staffBToken}`)
        .send({ screeningOutcome: 'ELIGIBLE', notes: 'Unauthorized decision' });
      expect(res.status).toBe(403);
      expect(res.body.message).toMatch(/Staff restricted/i);
    });

    it('6.3 should allow Staff A to record decision for Branch A screening', async () => {
      const res = await request(app)
        .patch(`/api/v1/screenings/${screeningA._id}/decision`)
        .set('Authorization', `Bearer ${staffAToken}`)
        .send({ screeningOutcome: 'ELIGIBLE', notes: 'Medically eligible' });
      expect(res.status).toBe(200);
      expect(res.body.data.screening.screeningOutcome).toBe('ELIGIBLE');
    });
  });

  // ==========================================
  // 7. Laboratory Queue Isolation & Cross-Facility Testing/Separation
  // ==========================================
  describe('7. Laboratory Queue and Testing Isolation', () => {
    let unitA, unitB;

    beforeEach(async () => {
      unitA = await BloodUnit.create({
        unitCode: 'BCU-67-001',
        donationId: new mongoose.Types.ObjectId(),
        donorId: donorRecordA._id,
        bloodBankId: bankA._id,
        branchId: branchA._id,
        currentOwnerType: 'BLOOD_BANK',
        currentOwnerId: bankA._id,
        collectionDate: new Date(),
        expiryDate: new Date(Date.now() + 35 * 86400000),
        status: BLOOD_UNIT_STATUS.QUARANTINED,
        volume: 350
      });

      unitB = await BloodUnit.create({
        unitCode: 'BCU-67-002',
        donationId: new mongoose.Types.ObjectId(),
        donorId: donorRecordB._id,
        bloodBankId: bankB._id,
        branchId: branchB._id,
        currentOwnerType: 'BLOOD_BANK',
        currentOwnerId: bankB._id,
        collectionDate: new Date(),
        expiryDate: new Date(Date.now() + 35 * 86400000),
        status: BLOOD_UNIT_STATUS.QUARANTINED,
        volume: 350
      });
    });

    it('7.1 should restrict Staff A to Branch A quarantined units in getQueue', async () => {
      const res = await request(app)
        .get('/api/v1/laboratory/queue')
        .set('Authorization', `Bearer ${staffAToken}`);
      expect(res.status).toBe(200);
      expect(res.body.data.items).toHaveLength(1);
      expect(res.body.data.items[0]._id.toString()).toBe(unitA._id.toString());
    });

    it('7.2 should block Staff B from starting laboratory testing for Bank A unit', async () => {
      const res = await request(app)
        .post(`/api/v1/laboratory/units/${unitA._id}/start`)
        .set('Authorization', `Bearer ${staffBToken}`)
        .send({ sampleCode: 'SMP-67-001' });
      expect(res.status).toBe(403);
      expect(res.body.message).toMatch(/Staff restricted/i);
    });

    it('7.3 should allow Staff A to start testing for Bank A unit', async () => {
      const res = await request(app)
        .post(`/api/v1/laboratory/units/${unitA._id}/start`)
        .set('Authorization', `Bearer ${staffAToken}`)
        .send({ sampleCode: 'SMP-67-001' });
      expect(res.status).toBe(200);
      expect(res.body.data.unit.status).toBe(BLOOD_UNIT_STATUS.TESTING);
    });

    it('7.4 should block Staff B from recording test results for Bank A unit', async () => {
      // First start testing by Staff A
      await request(app)
        .post(`/api/v1/laboratory/units/${unitA._id}/start`)
        .set('Authorization', `Bearer ${staffAToken}`)
        .send({ sampleCode: 'SMP-67-001' });

      const resStaffB = await request(app)
        .patch(`/api/v1/laboratory/units/${unitA._id}/results`)
        .set('Authorization', `Bearer ${staffBToken}`)
        .send({
          bloodGroupResult: 'O_POSITIVE',
          rhResult: 'POSITIVE',
          overallResult: 'PASSED'
        });
      expect(resStaffB.status).toBe(403);
      expect(resStaffB.body.message).toMatch(/Staff restricted/i);
    });

    it('7.5 should block Staff B from verifying and releasing Bank A unit', async () => {
      // Start testing and record results
      await request(app)
        .post(`/api/v1/laboratory/units/${unitA._id}/start`)
        .set('Authorization', `Bearer ${staffAToken}`)
        .send({ sampleCode: 'SMP-67-001' });

      await request(app)
        .patch(`/api/v1/laboratory/units/${unitA._id}/results`)
        .set('Authorization', `Bearer ${staffAToken}`)
        .send({
          bloodGroupResult: 'O_POSITIVE',
          rhResult: 'POSITIVE',
          overallResult: 'PASSED'
        });

      // Staff B tries to verify
      const resVerifyB = await request(app)
        .post(`/api/v1/laboratory/units/${unitA._id}/verify`)
        .set('Authorization', `Bearer ${staffBToken}`)
        .send({
          verificationStatus: 'VERIFIED',
          remarks: 'Cross-tenant verification attempt'
        });
      expect(resVerifyB.status).toBe(403);
      expect(resVerifyB.body.message).toMatch(/Staff restricted/i);
    });

    it('7.6 should block Staff B from separating components of Bank A available unit', async () => {
      // Set unitA to AVAILABLE
      unitA.status = BLOOD_UNIT_STATUS.AVAILABLE;
      unitA.bloodGroup = 'O_POSITIVE';
      unitA.rhFactor = 'POSITIVE';
      unitA.qualityStatus = 'PASSED';
      await unitA.save();

      const res = await request(app)
        .post(`/api/v1/laboratory/units/${unitA._id}/separate-components`)
        .set('Authorization', `Bearer ${staffBToken}`)
        .send({
          components: [
            { componentType: 'PRBC', volume: 200 },
            { componentType: 'PLASMA', volume: 100 }
          ]
        });
      expect(res.status).toBe(403);
      expect(res.body.message).toMatch(/Staff restricted/i);
    });
  });
});
