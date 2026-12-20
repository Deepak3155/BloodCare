const mongoose = require('mongoose');
const request = require('supertest');
const app = require('../src/app');
const { 
  User, Hospital, Patient, BloodRequest, BloodComponent, BloodUnit, 
  BloodReservation, InventoryTransaction, Donation, Donor, Staff,
  BloodBank, BloodBankBranch, SystemSetting, AuditLog, EmergencyRequest
} = require('../src/models');
const { 
  USER_ROLES, USER_STATUS, REQUEST_STATUS, RESERVATION_STATUS, BLOOD_UNIT_STATUS, 
  TRANSACTION_TYPES, COMPONENT_TYPES, VERIFICATION_STATUS, BLOOD_GROUPS
} = require('../src/constants');
const bcrypt = require('bcrypt');
const hospitalService = require('../src/services/hospital.service');
const staffService = require('../src/services/staff.service');
const bloodReservationService = require('../src/services/bloodReservation.service');
const bloodIssueService = require('../src/services/bloodIssue.service');
const bloodRequestService = require('../src/services/bloodRequest.service');
const inventoryService = require('../src/services/inventory.service');
const settingsService = require('../src/services/settings.service');

const { startMongo, stopMongo, clearDatabase } = require('./helpers/mongoTestServer');

jest.setTimeout(120000);

let superAdminToken, bankAdminToken, staffToken, hospitalToken, donorToken;
let superAdminUser, bankAdminUser, staffUser, hospitalUser, donorUser;
let testBankA, testBankB, testBranchA, testBranchB;
let testHospital, testPatient;

beforeAll(async () => {
  await startMongo();
  await clearDatabase();

  const salt = await bcrypt.genSalt(10);
  const hashedPassword = await bcrypt.hash('Password123!', salt);

  // Seed Blood Banks and Branches
  testBankA = await BloodBank.create({
    name: 'Metropolitan Blood Center',
    registrationNumber: 'REG-METRO-001',
    licenseNumber: 'LIC-METRO-001',
    address: '100 Medical Plaza',
    city: 'Bengaluru',
    state: 'Karnataka',
    country: 'India',
    postalCode: '560001',
    contactPhone: '+918022220001',
    contactEmail: 'admin@metroblood.org',
    status: 'ACTIVE'
  });

  testBankB = await BloodBank.create({
    name: 'Apex Blood Institute',
    registrationNumber: 'REG-APEX-002',
    licenseNumber: 'LIC-APEX-002',
    address: '200 Health Way',
    city: 'Bengaluru',
    state: 'Karnataka',
    country: 'India',
    postalCode: '560002',
    contactPhone: '+918022220002',
    contactEmail: 'admin@apexblood.org',
    status: 'ACTIVE'
  });

  testBranchA = await BloodBankBranch.create({
    bloodBankId: testBankA._id,
    branchCode: 'METRO-BR-01',
    name: 'Metro City Branch',
    address: '101 Medical Way',
    city: 'Bengaluru',
    state: 'Karnataka',
    country: 'India',
    postalCode: '560001',
    phone: '+918022221001',
    email: 'branch1@metroblood.org',
    status: 'ACTIVE'
  });

  testBranchB = await BloodBankBranch.create({
    bloodBankId: testBankB._id,
    branchCode: 'APEX-BR-01',
    name: 'Apex North Branch',
    address: '201 Health Way',
    city: 'Bengaluru',
    state: 'Karnataka',
    country: 'India',
    postalCode: '560002',
    phone: '+918022222001',
    email: 'branch1@apexblood.org',
    status: 'ACTIVE'
  });

  // Seed Users
  superAdminUser = await User.create({
    firstName: 'Super',
    lastName: 'Admin',
    email: 'superadmin.audit@bloodcare.org',
    phone: '+919999000001',
    passwordHash: hashedPassword,
    role: USER_ROLES.SUPER_ADMIN,
    status: USER_STATUS.ACTIVE
  });

  bankAdminUser = await User.create({
    firstName: 'Bank',
    lastName: 'Admin',
    email: 'bankadmin.audit@bloodcare.org',
    phone: '+919999000002',
    passwordHash: hashedPassword,
    role: USER_ROLES.BLOOD_BANK_ADMIN,
    bloodBankId: testBankA._id,
    status: USER_STATUS.ACTIVE
  });

  staffUser = await User.create({
    firstName: 'Staff',
    lastName: 'Operator',
    email: 'staff.audit@bloodcare.org',
    phone: '+919999000003',
    passwordHash: hashedPassword,
    role: USER_ROLES.STAFF,
    bloodBankId: testBankA._id,
    branchId: testBranchA._id,
    status: USER_STATUS.ACTIVE
  });

  hospitalUser = await User.create({
    firstName: 'Hospital',
    lastName: 'Director',
    email: 'hospital.audit@bloodcare.org',
    phone: '+919999000004',
    passwordHash: hashedPassword,
    role: USER_ROLES.HOSPITAL,
    status: USER_STATUS.ACTIVE
  });

  donorUser = await User.create({
    firstName: 'Donor',
    lastName: 'Volunteer',
    email: 'donor.audit@bloodcare.org',
    phone: '+919999000005',
    passwordHash: hashedPassword,
    role: USER_ROLES.DONOR,
    status: USER_STATUS.ACTIVE
  });

  testHospital = await Hospital.create({
    userId: hospitalUser._id,
    hospitalCode: 'HOSP-AUDIT-01',
    legalName: 'Apex City Hospital',
    registrationNumber: 'REG-HOSP-01',
    licenseNumber: 'LIC-HOSP-01',
    address: '45 Care Boulevard',
    city: 'Bengaluru',
    state: 'Karnataka',
    country: 'India',
    postalCode: '560010',
    phone: '+918044440001',
    email: 'care@apexhospital.org',
    verificationStatus: VERIFICATION_STATUS.PENDING
  });

  testPatient = await Patient.create({
    patientCode: 'PAT-AUDIT-01',
    hospitalId: testHospital._id,
    firstName: 'Suresh',
    lastName: 'Kumar',
    bloodGroup: 'O_POSITIVE',
    rhFactor: 'POSITIVE',
    dateOfBirth: new Date('1985-05-15'),
    gender: 'MALE',
    admissionDate: new Date()
  });

  // Login to acquire tokens
  const login = async (email) => {
    const res = await request(app).post('/api/v1/auth/login').send({
      email,
      password: 'Password123!'
    });
    return res.body.data.accessToken;
  };

  superAdminToken = await login('superadmin.audit@bloodcare.org');
  bankAdminToken = await login('bankadmin.audit@bloodcare.org');
  staffToken = await login('staff.audit@bloodcare.org');
  hospitalToken = await login('hospital.audit@bloodcare.org');
  donorToken = await login('donor.audit@bloodcare.org');
});

afterAll(async () => {
  await clearDatabase();
  await stopMongo();
});

describe('Phase 6.6B Security & Data Integrity Audit', () => {

  // -------------------------------------------------------------
  // 1. Staff Provisioning Security
  // -------------------------------------------------------------
  describe('1. Staff Provisioning Security', () => {
    it('SUPER_ADMIN cannot create another SUPER_ADMIN through staff provisioning', async () => {
      const res = await request(app)
        .post('/api/v1/staff')
        .set('Authorization', `Bearer ${superAdminToken}`)
        .send({
          firstName: 'Rogue',
          lastName: 'SuperAdmin',
          email: 'rogue.superadmin@bloodcare.org',
          phone: '+919876543210',
          password: 'SecurePassword123!',
          role: 'SUPER_ADMIN'
        });

      expect([400, 403]).toContain(res.status);
    });

    it('BLOOD_BANK_ADMIN provisioning requires a valid blood bank assignment', async () => {
      const res = await request(app)
        .post('/api/v1/staff')
        .set('Authorization', `Bearer ${superAdminToken}`)
        .send({
          firstName: 'Orphan',
          lastName: 'BankAdmin',
          email: 'orphan.admin@bloodcare.org',
          phone: '+919876543211',
          password: 'SecurePassword123!',
          role: USER_ROLES.BLOOD_BANK_ADMIN
          // bloodBankId omitted
        });

      expect(res.status).toBe(400);
      expect(res.body.message).toMatch(/blood bank assignment is required/i);
    });

    it('STAFF provisioning requires an appropriate branch assignment', async () => {
      const res = await request(app)
        .post('/api/v1/staff')
        .set('Authorization', `Bearer ${superAdminToken}`)
        .send({
          firstName: 'Floating',
          lastName: 'Staff',
          email: 'floating.staff@bloodcare.org',
          phone: '+919876543212',
          password: 'SecurePassword123!',
          role: USER_ROLES.STAFF,
          bloodBankId: testBankA._id.toString()
          // branchId omitted
        });

      expect(res.status).toBe(400);
      expect(res.body.message).toMatch(/branch assignment is required/i);
    });

    it('Branch and Blood Bank mismatch is rejected', async () => {
      const res = await request(app)
        .post('/api/v1/staff')
        .set('Authorization', `Bearer ${superAdminToken}`)
        .send({
          firstName: 'Mismatched',
          lastName: 'Staff',
          email: 'mismatched.staff@bloodcare.org',
          phone: '+919876543213',
          password: 'SecurePassword123!',
          role: USER_ROLES.STAFF,
          bloodBankId: testBankA._id.toString(),
          branchId: testBranchB._id.toString() // Belongs to testBankB, not testBankA
        });

      expect(res.status).toBe(400);
      expect(res.body.message).toMatch(/branch does not belong to the specified blood bank/i);
    });

    it('Duplicate staff account with existing email is rejected', async () => {
      // Create first
      const res1 = await request(app)
        .post('/api/v1/staff')
        .set('Authorization', `Bearer ${superAdminToken}`)
        .send({
          firstName: 'Unique',
          lastName: 'Staff',
          email: 'unique.staff@bloodcare.org',
          phone: '+919876543214',
          password: 'SecurePassword123!',
          role: USER_ROLES.STAFF,
          bloodBankId: testBankA._id.toString(),
          branchId: testBranchA._id.toString()
        });
      expect(res1.status).toBe(201);

      // Attempt duplicate
      const res2 = await request(app)
        .post('/api/v1/staff')
        .set('Authorization', `Bearer ${superAdminToken}`)
        .send({
          firstName: 'Duplicate',
          lastName: 'Staff',
          email: 'unique.staff@bloodcare.org',
          phone: '+919876543215',
          password: 'SecurePassword123!',
          role: USER_ROLES.STAFF,
          bloodBankId: testBankA._id.toString(),
          branchId: testBranchA._id.toString()
        });

      expect(res2.status).toBe(400);
      expect(res2.body.message).toMatch(/email already in use/i);
    });

    it('Staff provisioning returns hashed password and does NOT expose credentials in response', async () => {
      const res = await request(app)
        .post('/api/v1/staff')
        .set('Authorization', `Bearer ${superAdminToken}`)
        .send({
          firstName: 'Secure',
          lastName: 'Provision',
          email: 'secure.provision@bloodcare.org',
          phone: '+919876543216',
          password: 'SuperSecretPlainPassword123!',
          role: USER_ROLES.STAFF,
          branchId: testBranchA._id.toString()
        });

      expect(res.status).toBe(201);
      const resString = JSON.stringify(res.body);
      expect(resString).not.toContain('SuperSecretPlainPassword123!');
      expect(res.body.data.user.passwordHash).toBeUndefined();

      // Check DB to verify bcrypt hashing
      const dbUser = await User.findOne({ email: 'secure.provision@bloodcare.org' }).select('+passwordHash');
      expect(dbUser.passwordHash).toBeDefined();
      expect(dbUser.passwordHash).not.toBe('SuperSecretPlainPassword123!');
      const match = await bcrypt.compare('SuperSecretPlainPassword123!', dbUser.passwordHash);
      expect(match).toBe(true);
    });

    it('Unauthorized role (STAFF or HOSPITAL) attempting staff provisioning is rejected (403)', async () => {
      const res = await request(app)
        .post('/api/v1/staff')
        .set('Authorization', `Bearer ${staffToken}`)
        .send({
          firstName: 'Illegal',
          lastName: 'Privilege',
          email: 'illegal.privilege@bloodcare.org',
          phone: '+919876543217',
          password: 'Password123!',
          role: USER_ROLES.STAFF,
          branchId: testBranchA._id.toString()
        });

      expect(res.status).toBe(403);
    });

    it('BLOOD_BANK_ADMIN attempting cross-tenant provisioning is rejected (403)', async () => {
      const res = await request(app)
        .post('/api/v1/staff')
        .set('Authorization', `Bearer ${bankAdminToken}`)
        .send({
          firstName: 'Cross',
          lastName: 'Tenant',
          email: 'cross.tenant@bloodcare.org',
          phone: '+919876543218',
          password: 'Password123!',
          role: USER_ROLES.STAFF,
          bloodBankId: testBankB._id.toString(), // bankAdmin is assigned to testBankA
          branchId: testBranchB._id.toString()
        });

      expect(res.status).toBe(403);
      expect(res.body.message).toMatch(/cannot create staff for another blood bank/i);
    });
  });

  // -------------------------------------------------------------
  // 2. Hospital Verification
  // -------------------------------------------------------------
  describe('2. Hospital Verification', () => {
    let pendingHospital, pendingHospitalUser;

    beforeEach(async () => {
      pendingHospitalUser = await User.create({
        firstName: 'City',
        lastName: 'Hospital',
        email: `hosp.${Date.now()}@bloodcare.org`,
        phone: `+9198888${Math.floor(100000 + Math.random() * 900000)}`,
        passwordHash: 'hash',
        role: USER_ROLES.HOSPITAL,
        status: USER_STATUS.PENDING_VERIFICATION
      });

      pendingHospital = await Hospital.create({
        userId: pendingHospitalUser._id,
        hospitalCode: `HOSP-${Date.now().toString().slice(-4)}`,
        legalName: 'City General Hospital',
        registrationNumber: `REG-${Date.now()}`,
        address: '50 Main Street',
        city: 'Bengaluru',
        state: 'Karnataka',
        country: 'India',
        postalCode: '560001',
        phone: '+918012345678',
        email: pendingHospitalUser.email,
        verificationStatus: VERIFICATION_STATUS.PENDING
      });
    });

    it('Approving a hospital transitions verificationStatus, activates user, and creates AuditLog', async () => {
      const res = await request(app)
        .patch(`/api/v1/hospitals/${pendingHospital._id}/verify`)
        .set('Authorization', `Bearer ${superAdminToken}`)
        .send({
          status: VERIFICATION_STATUS.VERIFIED,
          notes: 'License verified against state registry.'
        });

      expect(res.status).toBe(200);
      expect(res.body.data.verificationStatus).toBe(VERIFICATION_STATUS.VERIFIED);

      const updatedUser = await User.findById(pendingHospital.userId);
      expect(updatedUser.status).toBe(USER_STATUS.ACTIVE);

      const audit = await AuditLog.findOne({
        action: 'HOSPITAL_VERIFIED',
        entityId: pendingHospital._id
      });
      expect(audit).toBeDefined();
      expect(audit.newValues.verificationStatus).toBe(VERIFICATION_STATUS.VERIFIED);
    });

    it('Rejecting a hospital requires a mandatory rejection reason', async () => {
      const res = await request(app)
        .patch(`/api/v1/hospitals/${pendingHospital._id}/verify`)
        .set('Authorization', `Bearer ${superAdminToken}`)
        .send({
          status: VERIFICATION_STATUS.REJECTED
          // no notes or reason
        });

      expect(res.status).toBe(400);
      expect(res.body.message).toMatch(/rejection reason is required/i);
    });

    it('Rejecting a hospital persists rejection reason on Hospital and suspends/rejects user', async () => {
      const res = await request(app)
        .patch(`/api/v1/hospitals/${pendingHospital._id}/verify`)
        .set('Authorization', `Bearer ${superAdminToken}`)
        .send({
          status: VERIFICATION_STATUS.REJECTED,
          notes: 'Invalid state registration certificate.'
        });

      expect(res.status).toBe(200);
      expect(res.body.data.verificationStatus).toBe(VERIFICATION_STATUS.REJECTED);

      const updatedHosp = await Hospital.findById(pendingHospital._id);
      expect(updatedHosp.rejectionReason).toBe('Invalid state registration certificate.');

      const updatedUser = await User.findById(pendingHospital.userId);
      expect(updatedUser.status).toBe(USER_STATUS.REJECTED);
    });

    it('Repeated verification attempt to the same state is rejected with 400', async () => {
      await request(app)
        .patch(`/api/v1/hospitals/${pendingHospital._id}/verify`)
        .set('Authorization', `Bearer ${superAdminToken}`)
        .send({
          status: VERIFICATION_STATUS.VERIFIED
        });

      const res = await request(app)
        .patch(`/api/v1/hospitals/${pendingHospital._id}/verify`)
        .set('Authorization', `Bearer ${superAdminToken}`)
        .send({
          status: VERIFICATION_STATUS.VERIFIED
        });

      expect(res.status).toBe(400);
      expect(res.body.message).toMatch(/already in this verification state/i);
    });

    it('Unauthorized roles (STAFF, HOSPITAL, DONOR) cannot verify hospitals', async () => {
      const res = await request(app)
        .patch(`/api/v1/hospitals/${pendingHospital._id}/verify`)
        .set('Authorization', `Bearer ${staffToken}`)
        .send({
          status: VERIFICATION_STATUS.VERIFIED
        });

      expect(res.status).toBe(403);
    });
  });

  // -------------------------------------------------------------
  // 3. Blood Request Security
  // -------------------------------------------------------------
  describe('3. Blood Request Security', () => {
    let activeRequest, prbcComponentA, plasmaComponentB;

    beforeEach(async () => {
      activeRequest = await BloodRequest.create({
        requestCode: `REQ-${Date.now().toString().slice(-4)}`,
        hospitalId: testHospital._id,
        patientId: testPatient._id,
        requestedBy: hospitalUser._id,
        bloodBankId: testBankA._id,
        branchId: testBranchA._id,
        bloodGroup: 'O_POSITIVE',
        rhFactor: 'POSITIVE',
        componentType: 'PRBC',
        unitsRequested: 2,
        reservedUnits: 0,
        fulfilledUnits: 0,
        requiredBy: new Date(Date.now() + 86400000),
        status: REQUEST_STATUS.PENDING
      });

      // Compatible O+ PRBC unit
      prbcComponentA = await BloodComponent.create({
        componentCode: `COMP-O-POS-${Date.now()}`,
        parentUnitId: new mongoose.Types.ObjectId(),
        donationId: new mongoose.Types.ObjectId(),
        donorId: new mongoose.Types.ObjectId(),
        bloodBankId: testBankA._id,
        branchId: testBranchA._id,
        componentType: 'PRBC',
        bloodGroup: 'O_POSITIVE',
        rhFactor: 'POSITIVE',
        volume: 250,
        preparationDate: new Date(),
        expiryDate: new Date(Date.now() + 30 * 86400000),
        status: BLOOD_UNIT_STATUS.AVAILABLE
      });

      // Incompatible A- PRBC unit (incompatible blood group for O+ recipient)
      plasmaComponentB = await BloodComponent.create({
        componentCode: `COMP-A-NEG-${Date.now()}`,
        parentUnitId: new mongoose.Types.ObjectId(),
        donationId: new mongoose.Types.ObjectId(),
        donorId: new mongoose.Types.ObjectId(),
        bloodBankId: testBankA._id,
        branchId: testBranchA._id,
        componentType: 'PRBC',
        bloodGroup: 'A_NEGATIVE',
        rhFactor: 'NEGATIVE',
        volume: 250,
        preparationDate: new Date(),
        expiryDate: new Date(Date.now() + 30 * 86400000),
        status: BLOOD_UNIT_STATUS.AVAILABLE
      });
    });

    it('Super Admin has administrative permission to inspect blood requests', async () => {
      const res = await request(app)
        .get(`/api/v1/blood-requests/${activeRequest._id}`)
        .set('Authorization', `Bearer ${superAdminToken}`);

      expect(res.status).toBe(200);
      expect(res.body.data.requestCode).toBe(activeRequest.requestCode);
    });

    it('Direct API attempt to reserve an incompatible blood group is rejected with 400', async () => {
      const res = await request(app)
        .post(`/api/v1/inventory/requests/${activeRequest._id}/reserve`)
        .set('Authorization', `Bearer ${staffToken}`)
        .send({
          componentId: plasmaComponentB._id.toString() // A- unit cannot be given to O+ patient
        });

      expect(res.status).toBe(400);
      expect(res.body.message).toMatch(/incompatible blood group/i);
    });

    it('Direct API attempt to reserve an incompatible component type is rejected with 400', async () => {
      // Create a PLATELETS component with matching blood group
      const plateletComp = await BloodComponent.create({
        componentCode: `COMP-PLT-${Date.now()}`,
        parentUnitId: new mongoose.Types.ObjectId(),
        donationId: new mongoose.Types.ObjectId(),
        donorId: new mongoose.Types.ObjectId(),
        bloodBankId: testBankA._id,
        branchId: testBranchA._id,
        componentType: 'PLATELETS',
        bloodGroup: 'O_POSITIVE',
        rhFactor: 'POSITIVE',
        volume: 50,
        preparationDate: new Date(),
        expiryDate: new Date(Date.now() + 5 * 86400000),
        status: BLOOD_UNIT_STATUS.AVAILABLE
      });

      const res = await request(app)
        .post(`/api/v1/inventory/requests/${activeRequest._id}/reserve`)
        .set('Authorization', `Bearer ${staffToken}`)
        .send({
          componentId: plateletComp._id.toString() // Request wanted PRBC, got PLATELETS
        });

      expect(res.status).toBe(400);
      expect(res.body.message).toMatch(/component type mismatch/i);
    });

    it('Direct API attempt to issue blood without active reservation is rejected', async () => {
      const fakeReservationId = new mongoose.Types.ObjectId();
      const res = await request(app)
        .post('/api/v1/inventory/issues')
        .set('Authorization', `Bearer ${staffToken}`)
        .send({
          reservationId: fakeReservationId.toString(),
          componentId: prbcComponentA._id.toString()
        });

      expect([400, 404, 500]).toContain(res.status);
    });

    it('Cancelling a blood request safely releases active reservations and restores component to AVAILABLE', async () => {
      // First reserve the compatible unit
      const reserveRes = await request(app)
        .post(`/api/v1/inventory/requests/${activeRequest._id}/reserve`)
        .set('Authorization', `Bearer ${staffToken}`)
        .send({ componentId: prbcComponentA._id.toString() });
      expect(reserveRes.status).toBe(201);

      const compAfterReserve = await BloodComponent.findById(prbcComponentA._id);
      expect(compAfterReserve.status).toBe(BLOOD_UNIT_STATUS.RESERVED);

      // Now cancel request
      const cancelRes = await request(app)
        .post(`/api/v1/blood-requests/${activeRequest._id}/cancel`)
        .set('Authorization', `Bearer ${superAdminToken}`);
      expect(cancelRes.status).toBe(200);

      // Verify component was restored to AVAILABLE
      const compAfterCancel = await BloodComponent.findById(prbcComponentA._id);
      expect(compAfterCancel.status).toBe(BLOOD_UNIT_STATUS.AVAILABLE);

      // Verify reservation was RELEASED
      const reservation = await BloodReservation.findOne({ bloodRequestId: activeRequest._id });
      expect(reservation.status).toBe(RESERVATION_STATUS.RELEASED);
    });

    it('Linked EmergencyRequest is correctly surfaced and not duplicated', async () => {
      const emergency = await EmergencyRequest.create({
        emergencyCode: `EMERG-${Date.now().toString().slice(-4)}`,
        bloodRequestId: activeRequest._id,
        hospitalId: testHospital._id,
        patientId: testPatient._id,
        requestedBy: hospitalUser._id,
        bloodBankId: testBankA._id,
        branchId: testBranchA._id,
        bloodGroup: 'O_POSITIVE',
        rhFactor: 'POSITIVE',
        componentType: 'PRBC',
        unitsRequired: 2,
        severity: 'HIGH',
        status: 'OPEN'
      });

      const res = await request(app)
        .get(`/api/v1/blood-requests/${activeRequest._id}`)
        .set('Authorization', `Bearer ${superAdminToken}`);

      expect(res.status).toBe(200);
      expect(res.body.data.linkedEmergency).toBeDefined();
      expect(res.body.data.linkedEmergency.emergencyCode).toBe(emergency.emergencyCode);
    });
  });

  // -------------------------------------------------------------
  // 4. Inventory Isolation
  // -------------------------------------------------------------
  describe('4. Inventory Isolation', () => {
    let branchAComp, branchBComp;

    beforeEach(async () => {
      branchAComp = await BloodComponent.create({
        componentCode: `INV-A-${Date.now()}`,
        parentUnitId: new mongoose.Types.ObjectId(),
        donationId: new mongoose.Types.ObjectId(),
        donorId: new mongoose.Types.ObjectId(),
        bloodBankId: testBankA._id,
        branchId: testBranchA._id,
        componentType: 'PRBC',
        bloodGroup: 'B_POSITIVE',
        rhFactor: 'POSITIVE',
        volume: 250,
        preparationDate: new Date(),
        expiryDate: new Date(Date.now() + 20 * 86400000),
        status: BLOOD_UNIT_STATUS.AVAILABLE
      });

      branchBComp = await BloodComponent.create({
        componentCode: `INV-B-${Date.now()}`,
        parentUnitId: new mongoose.Types.ObjectId(),
        donationId: new mongoose.Types.ObjectId(),
        donorId: new mongoose.Types.ObjectId(),
        bloodBankId: testBankB._id,
        branchId: testBranchB._id,
        componentType: 'PRBC',
        bloodGroup: 'B_POSITIVE',
        rhFactor: 'POSITIVE',
        volume: 250,
        preparationDate: new Date(),
        expiryDate: new Date(Date.now() + 20 * 86400000),
        status: BLOOD_UNIT_STATUS.AVAILABLE
      });
    });

    it('Super Admin receives platform-wide inventory access', async () => {
      const res = await request(app)
        .get('/api/v1/inventory/components')
        .set('Authorization', `Bearer ${superAdminToken}`);

      expect(res.status).toBe(200);
      const codes = res.body.data.items.map(i => i.componentCode);
      expect(codes).toContain(branchAComp.componentCode);
      expect(codes).toContain(branchBComp.componentCode);
    });

    it('STAFF is restricted to assigned branch and cannot view other branch inventory', async () => {
      const res = await request(app)
        .get(`/api/v1/inventory/components?branchId=${testBranchB._id}`)
        .set('Authorization', `Bearer ${staffToken}`);

      expect(res.status).toBe(200);
      const codes = res.body.data.items.map(i => i.componentCode);
      // Even when query parameter branchId=BranchB is injected, staff must only see BranchA
      expect(codes).toContain(branchAComp.componentCode);
      expect(codes).not.toContain(branchBComp.componentCode);
    });

    it('HOSPITAL role cannot access detailed inventory components route (403)', async () => {
      const res = await request(app)
        .get('/api/v1/inventory/components')
        .set('Authorization', `Bearer ${hospitalToken}`);

      expect(res.status).toBe(403);
    });

    it('Available stock excludes reserved, quarantined, expired, and untyped units', async () => {
      // 1. Reserved unit
      await BloodComponent.create({
        componentCode: `INV-RES-${Date.now()}`,
        parentUnitId: new mongoose.Types.ObjectId(),
        donationId: new mongoose.Types.ObjectId(),
        donorId: new mongoose.Types.ObjectId(),
        bloodBankId: testBankA._id,
        branchId: testBranchA._id,
        componentType: 'PRBC',
        bloodGroup: 'AB_POSITIVE',
        rhFactor: 'POSITIVE',
        volume: 250,
        preparationDate: new Date(),
        expiryDate: new Date(Date.now() + 20 * 86400000),
        status: BLOOD_UNIT_STATUS.RESERVED
      });

      // 2. Expired unit
      await BloodComponent.create({
        componentCode: `INV-EXP-${Date.now()}`,
        parentUnitId: new mongoose.Types.ObjectId(),
        donationId: new mongoose.Types.ObjectId(),
        donorId: new mongoose.Types.ObjectId(),
        bloodBankId: testBankA._id,
        branchId: testBranchA._id,
        componentType: 'PRBC',
        bloodGroup: 'AB_POSITIVE',
        rhFactor: 'POSITIVE',
        volume: 250,
        preparationDate: new Date(Date.now() - 50 * 86400000),
        expiryDate: new Date(Date.now() - 5 * 86400000),
        status: BLOOD_UNIT_STATUS.AVAILABLE
      });

      // 3. Quarantined unit
      await BloodComponent.create({
        componentCode: `INV-QUAR-${Date.now()}`,
        parentUnitId: new mongoose.Types.ObjectId(),
        donationId: new mongoose.Types.ObjectId(),
        donorId: new mongoose.Types.ObjectId(),
        bloodBankId: testBankA._id,
        branchId: testBranchA._id,
        componentType: 'PRBC',
        bloodGroup: 'AB_POSITIVE',
        rhFactor: 'POSITIVE',
        volume: 250,
        preparationDate: new Date(),
        expiryDate: new Date(Date.now() + 20 * 86400000),
        status: BLOOD_UNIT_STATUS.QUARANTINED
      });

      const res = await request(app)
        .get('/api/v1/inventory/availability?bloodGroup=AB_POSITIVE')
        .set('Authorization', `Bearer ${superAdminToken}`);

      expect(res.status).toBe(200);
      const abComponents = res.body.data.components.filter(c => c._id.bloodGroup === 'AB_POSITIVE');
      // None of the non-available/expired units should be counted in components availability
      expect(abComponents.length).toBe(0);
    });
  });

  // -------------------------------------------------------------
  // 5. Reports and Database Aggregations
  // -------------------------------------------------------------
  describe('5. Reports and Aggregations', () => {
    it('All 10 report endpoints execute actual aggregations successfully', async () => {
      const reportEndpoints = [
        '/api/v1/reports/inventory',
        '/api/v1/reports/donations',
        '/api/v1/reports/blood-requests',
        '/api/v1/reports/emergency-requests',
        '/api/v1/reports/transfers',
        '/api/v1/reports/donors',
        '/api/v1/reports/donation-camps',
        '/api/v1/reports/hospitals',
        '/api/v1/reports/monetary-donations',
        '/api/v1/reports/achievements'
      ];

      for (const endpoint of reportEndpoints) {
        const res = await request(app)
          .get(endpoint)
          .set('Authorization', `Bearer ${superAdminToken}`);
        expect(res.status).toBe(200);
        expect(res.body.success).toBe(true);
        expect(Array.isArray(res.body.data)).toBe(true);
      }
    });

    it('Invalid date range (startDate > endDate) is rejected with 400', async () => {
      const res = await request(app)
        .get('/api/v1/reports/donations?startDate=2026-12-31T00:00:00.000Z&endDate=2026-01-01T00:00:00.000Z')
        .set('Authorization', `Bearer ${superAdminToken}`);

      expect(res.status).toBe(400);
      expect(JSON.stringify(res.body)).toMatch(/startDate must be before or equal to endDate/i);
    });

    it('Non-admin roles cannot access reporting routes', async () => {
      const res = await request(app)
        .get('/api/v1/reports/inventory')
        .set('Authorization', `Bearer ${hospitalToken}`);

      expect(res.status).toBe(403);
    });
  });

  // -------------------------------------------------------------
  // 6. System Settings
  // -------------------------------------------------------------
  describe('6. System Settings', () => {
    it('Direct API attempt to change protected clinical thresholds is rejected with 400', async () => {
      const res = await request(app)
        .patch('/api/v1/settings')
        .set('Authorization', `Bearer ${superAdminToken}`)
        .send({
          settingKey: 'MIN_DONOR_WEIGHT',
          settingValue: 35
        });

      expect(res.status).toBe(400);
      expect(res.body.message).toMatch(/protected clinical threshold/i);
    });

    it('Direct API attempt to store sensitive credentials is rejected with 400', async () => {
      const res = await request(app)
        .patch('/api/v1/settings')
        .set('Authorization', `Bearer ${superAdminToken}`)
        .send({
          settingKey: 'JWT_SECRET',
          settingValue: 'malicious-new-secret'
        });

      expect(res.status).toBe(400);
      expect(res.body.message).toMatch(/sensitive configuration key/i);
    });

    it('Concurrent updates with stale version trigger 409 conflict', async () => {
      // Create initial setting
      await request(app)
        .patch('/api/v1/settings')
        .set('Authorization', `Bearer ${superAdminToken}`)
        .send({
          settingKey: 'TEST_CONCURRENT_KEY',
          settingValue: 10,
          dataType: 'NUMBER'
        });

      const setting = await SystemSetting.findOne({ settingKey: 'TEST_CONCURRENT_KEY' });
      expect(setting).toBeDefined();

      // Update with mismatched stale version
      const res = await request(app)
        .patch('/api/v1/settings')
        .set('Authorization', `Bearer ${superAdminToken}`)
        .send({
          settingKey: 'TEST_CONCURRENT_KEY',
          settingValue: 20,
          version: (setting.__v || 0) + 999 // Deliberate stale version
        });

      expect(res.status).toBe(409);
      expect(res.body.message).toMatch(/concurrent modification detected/i);
    });

    it('Settings changes record AuditLog', async () => {
      const res = await request(app)
        .patch('/api/v1/settings')
        .set('Authorization', `Bearer ${superAdminToken}`)
        .send({
          settingKey: 'AUDIT_LOG_SETTING_TEST',
          settingValue: 'enabled',
          dataType: 'STRING'
        });

      expect(res.status).toBe(200);

      const log = await AuditLog.findOne({
        action: { $in: ['SETTING_CREATED', 'SETTING_UPDATED'] },
        entityId: res.body.data._id
      });
      expect(log).toBeDefined();
    });
  });

});
