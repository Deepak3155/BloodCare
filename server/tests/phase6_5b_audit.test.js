const mongoose = require('mongoose');
const request = require('supertest');
const app = require('../src/app');
const { 
  User, Hospital, Patient, BloodRequest, BloodComponent, BloodUnit, 
  BloodReservation, InventoryTransaction, Donation, Donor, DonorScreening, Appointment,
  LabResult, AuditLog
} = require('../src/models');
const { 
  REQUEST_STATUS, RESERVATION_STATUS, BLOOD_UNIT_STATUS, 
  TRANSACTION_TYPES, COLLECTION_STATUS, DONATION_TYPES, ELIGIBILITY_STATUS, COMPONENT_TYPES,
  QUALITY_STATUS, VERIFICATION_STATUS, LAB_OVERALL_RESULT
} = require('../src/constants');
const bcrypt = require('bcrypt');
const donationService = require('../src/services/donation.service');
const laboratoryService = require('../src/services/laboratory.service');
const bloodReservationService = require('../src/services/bloodReservation.service');
const bloodIssueService = require('../src/services/bloodIssue.service');
const bloodRequestService = require('../src/services/bloodRequest.service');
const inventoryService = require('../src/services/inventory.service');

const { startMongo, stopMongo, clearDatabase } = require('./helpers/mongoTestServer');

jest.setTimeout(120000);

let staffToken, staffBranchBToken, staffNoBranchToken;
let bbAdminToken, bbAdminNoAssignToken, superAdminToken;
let hospitalTokenA, hospitalTokenB;
let hospitalA, hospitalB, patientA, patientB;
let staffUser, staffBranchBUser;

const bloodBankAId = new mongoose.Types.ObjectId();
const bloodBankBId = new mongoose.Types.ObjectId();
const branchAId = new mongoose.Types.ObjectId();
const branchBId = new mongoose.Types.ObjectId();

beforeAll(async () => {
  await startMongo();
  await clearDatabase();

  const salt = await bcrypt.genSalt(10);
  const hashedPassword = await bcrypt.hash('Password123', salt);

  // 1. Staff User - Branch A (Blood Bank A)
  staffUser = await User.create({
    firstName: 'Staff', lastName: 'BranchA', email: 'staff_a@test.com', phone: '1111111111',
    passwordHash: hashedPassword, role: 'STAFF', status: 'ACTIVE', bloodBankId: bloodBankAId, branchId: branchAId
  });
  const staffRes = await request(app).post('/api/v1/auth/login').send({ email: 'staff_a@test.com', password: 'Password123' });
  staffToken = staffRes.body.data.accessToken;

  // 2. Staff User - Branch B (Blood Bank A)
  staffBranchBUser = await User.create({
    firstName: 'Staff', lastName: 'BranchB', email: 'staff_b@test.com', phone: '1111111112',
    passwordHash: hashedPassword, role: 'STAFF', status: 'ACTIVE', bloodBankId: bloodBankAId, branchId: branchBId
  });
  const staffBRes = await request(app).post('/api/v1/auth/login').send({ email: 'staff_b@test.com', password: 'Password123' });
  staffBranchBToken = staffBRes.body.data.accessToken;

  // 3. Staff User - Missing Branch Assignment
  await User.create({
    firstName: 'Staff', lastName: 'Unassigned', email: 'staff_nobranch@test.com', phone: '1111111113',
    passwordHash: hashedPassword, role: 'STAFF', status: 'ACTIVE'
  });
  const noBranchRes = await request(app).post('/api/v1/auth/login').send({ email: 'staff_nobranch@test.com', password: 'Password123' });
  staffNoBranchToken = noBranchRes.body.data.accessToken;

  // 4. Blood Bank Admin - Blood Bank A
  await User.create({
    firstName: 'Admin', lastName: 'BloodBankA', email: 'bbadmin_a@test.com', phone: '1111111114',
    passwordHash: hashedPassword, role: 'BLOOD_BANK_ADMIN', status: 'ACTIVE', bloodBankId: bloodBankAId
  });
  const bbAdminRes = await request(app).post('/api/v1/auth/login').send({ email: 'bbadmin_a@test.com', password: 'Password123' });
  bbAdminToken = bbAdminRes.body.data.accessToken;

  // 5. Blood Bank Admin - Missing Assignment
  await User.create({
    firstName: 'Admin', lastName: 'Unassigned', email: 'bbadmin_noassign@test.com', phone: '1111111115',
    passwordHash: hashedPassword, role: 'BLOOD_BANK_ADMIN', status: 'ACTIVE'
  });
  const bbNoAssignRes = await request(app).post('/api/v1/auth/login').send({ email: 'bbadmin_noassign@test.com', password: 'Password123' });
  bbAdminNoAssignToken = bbNoAssignRes.body.data.accessToken;

  // 6. Super Admin
  await User.create({
    firstName: 'Super', lastName: 'Admin', email: 'superadmin@test.com', phone: '1111111116',
    passwordHash: hashedPassword, role: 'SUPER_ADMIN', status: 'ACTIVE'
  });
  const superAdminRes = await request(app).post('/api/v1/auth/login').send({ email: 'superadmin@test.com', password: 'Password123' });
  superAdminToken = superAdminRes.body.data.accessToken;

  // 7. Hospital A
  const userA = await User.create({
    firstName: 'Hosp', lastName: 'Alpha', email: 'hosp_a@test.com', phone: '2222222222',
    passwordHash: hashedPassword, role: 'HOSPITAL', status: 'ACTIVE'
  });
  hospitalA = await Hospital.create({
    userId: userA._id, hospitalCode: 'HOSP-A', legalName: 'Hospital Alpha', registrationNumber: 'HREG-A',
    address: 'Addr A', city: 'City', state: 'State', country: 'Country', postalCode: '10001', phone: '2222222222', email: 'hosp_a@test.com'
  });
  const resA = await request(app).post('/api/v1/auth/login').send({ email: 'hosp_a@test.com', password: 'Password123' });
  hospitalTokenA = resA.body.data.accessToken;

  // 8. Hospital B
  const userB = await User.create({
    firstName: 'Hosp', lastName: 'Beta', email: 'hosp_b@test.com', phone: '3333333333',
    passwordHash: hashedPassword, role: 'HOSPITAL', status: 'ACTIVE'
  });
  hospitalB = await Hospital.create({
    userId: userB._id, hospitalCode: 'HOSP-B', legalName: 'Hospital Beta', registrationNumber: 'HREG-B',
    address: 'Addr B', city: 'City', state: 'State', country: 'Country', postalCode: '10002', phone: '3333333333', email: 'hosp_b@test.com'
  });
  const resB = await request(app).post('/api/v1/auth/login').send({ email: 'hosp_b@test.com', password: 'Password123' });
  hospitalTokenB = resB.body.data.accessToken;

  // Patients
  patientA = await Patient.create({
    hospitalId: hospitalA._id, patientCode: 'PAT-A', firstName: 'Alice', lastName: 'Smith',
    dateOfBirth: new Date('1990-01-01'), gender: 'FEMALE', bloodGroup: 'A_POSITIVE'
  });
  patientB = await Patient.create({
    hospitalId: hospitalB._id, patientCode: 'PAT-B', firstName: 'Bob', lastName: 'Jones',
    dateOfBirth: new Date('1985-05-15'), gender: 'MALE', bloodGroup: 'B_POSITIVE'
  });
});

afterAll(async () => {
  await stopMongo();
});

describe('Phase 6.5B Final Verification Checks', () => {

  // ==========================================
  // CHECK 1: COLLECTION VOLUME & WEIGHT BOUNDARY
  // ==========================================
  describe('1. Collection Volume Boundary (Indian Donor Selection Protocol)', () => {
    const { completeCollectionSchema } = require('../src/validators/donation.validators');

    it('rejects collection volume below 100ml or above 500ml', () => {
      expect(() => completeCollectionSchema.parse({ collectionVolume: 90 })).toThrow();
      expect(() => completeCollectionSchema.parse({ collectionVolume: 510 })).toThrow();
      expect(completeCollectionSchema.parse({ collectionVolume: 350 }).collectionVolume).toBe(350);
      expect(completeCollectionSchema.parse({ collectionVolume: 450 }).collectionVolume).toBe(450);
    });

    it('validates 350ml allowed for weight between 45kg and 55kg', () => {
      // 45kg allows 350ml
      const res45 = completeCollectionSchema.parse({ collectionVolume: 350, donorWeight: 45 });
      expect(res45.collectionVolume).toBe(350);

      // Exact 55kg boundary allows 350ml
      const res55 = completeCollectionSchema.parse({ collectionVolume: 350, donorWeight: 55 });
      expect(res55.collectionVolume).toBe(350);
    });

    it('strictly forbids 450ml collection at exact 55kg boundary or below', () => {
      // 55kg must NOT allow 450ml
      expect(() => completeCollectionSchema.parse({ collectionVolume: 450, donorWeight: 55 })).toThrow(/restricted to maximum 350 ml/i);

      // 50kg must NOT allow 450ml
      expect(() => completeCollectionSchema.parse({ collectionVolume: 450, donorWeight: 50 })).toThrow(/restricted to maximum 350 ml/i);

      // Weight below 45kg rejected completely
      expect(() => completeCollectionSchema.parse({ collectionVolume: 350, donorWeight: 44 })).toThrow(/Minimum weight is 45 kg/i);
    });

    it('allows 450ml collection only when donor weight is strictly > 55kg', () => {
      const res56 = completeCollectionSchema.parse({ collectionVolume: 450, donorWeight: 56 });
      expect(res56.collectionVolume).toBe(450);

      const res70 = completeCollectionSchema.parse({ collectionVolume: 450, donorWeight: 70 });
      expect(res70.collectionVolume).toBe(450);
    });

    it('enforces server-side weight boundary check via persisted screening vitals', async () => {
      const donorUser = await User.create({
        firstName: 'Weight', lastName: 'Test', email: `weight_${Date.now()}@test.com`, phone: '9999990001',
        passwordHash: 'dummy', role: 'DONOR'
      });
      const donor = await Donor.create({
        userId: donorUser._id, donorCode: `DNR-W-${Date.now()}`,
        dateOfBirth: new Date('1998-01-01'), gender: 'FEMALE', bloodGroup: 'B_POSITIVE',
        city: 'City', state: 'State', postalCode: '10001', donorConsent: true, privacyConsent: true
      });

      // Screening record with weight 55kg (exact boundary)
      const screening55 = await DonorScreening.create({
        screeningCode: `SCR-55-${Date.now()}`,
        donorId: donor._id,
        appointmentId: new mongoose.Types.ObjectId(),
        conductedBy: staffUser._id,
        vitals: { weight: 55, hemoglobin: 13.5 },
        screeningOutcome: 'ELIGIBLE'
      });

      const donation55 = await Donation.create({
        donationCode: `DON-55-${Date.now()}`,
        donorId: donor._id,
        bloodBankId: bloodBankAId,
        branchId: branchAId,
        donationType: DONATION_TYPES.WHOLE_BLOOD,
        donationDate: new Date(),
        donorScreeningId: screening55._id,
        eligibilityStatus: ELIGIBILITY_STATUS.ELIGIBLE,
        collectionStatus: COLLECTION_STATUS.CHECKED_IN
      });

      // 450ml draw on 55kg donor must fail server-side
      await expect(
        donationService.completeCollection(donation55._id, { collectionVolume: 450 }, staffUser._id)
      ).rejects.toThrow(/restricted to a maximum 350 ml collection/i);

      // 350ml draw on 55kg donor must succeed
      const completed350 = await donationService.completeCollection(donation55._id, { collectionVolume: 350 }, staffUser._id);
      expect(completed350.donation.collectionVolume).toBe(350);
      expect(completed350.donation.collectionStatus).toBe(COLLECTION_STATUS.COLLECTED);
      expect(completed350.bloodUnit.volume).toBe(350);
    });

    it('does not clear donors based only on weight when medical status is DEFERRED', async () => {
      const donorUser = await User.create({
        firstName: 'Heavy', lastName: 'Deferred', email: `heavy_${Date.now()}@test.com`, phone: '9999990002',
        passwordHash: 'dummy', role: 'DONOR'
      });
      const donor = await Donor.create({
        userId: donorUser._id, donorCode: `DNR-H-${Date.now()}`,
        dateOfBirth: new Date('1990-01-01'), gender: 'MALE', bloodGroup: 'O_POSITIVE',
        city: 'City', state: 'State', postalCode: '10001', donorConsent: true, privacyConsent: true
      });

      const screeningHeavy = await DonorScreening.create({
        screeningCode: `SCR-H-${Date.now()}`,
        donorId: donor._id,
        appointmentId: new mongoose.Types.ObjectId(),
        conductedBy: staffUser._id,
        vitals: { weight: 80, hemoglobin: 9.0 }, // Heavy weight but low Hb
        screeningOutcome: 'DEFERRED'
      });

      const donationDeferred = await Donation.create({
        donationCode: `DON-DEF-${Date.now()}`,
        donorId: donor._id,
        bloodBankId: bloodBankAId,
        branchId: branchAId,
        donationType: DONATION_TYPES.WHOLE_BLOOD,
        donationDate: new Date(),
        donorScreeningId: screeningHeavy._id,
        eligibilityStatus: ELIGIBILITY_STATUS.DEFERRED,
        collectionStatus: COLLECTION_STATUS.CHECKED_IN
      });

      // Even with 80kg weight, collection must be rejected server-side
      await expect(
        donationService.completeCollection(donationDeferred._id, { collectionVolume: 450, donorWeight: 80 }, staffUser._id)
      ).rejects.toThrow(/medically cleared or eligible/i);
    });
  });

  // ==========================================
  // CHECK 2: STAFF BRANCH AUTHORIZATION
  // ==========================================
  describe('2. Staff Branch Authorization & Tenant Scoping', () => {
    let reqBranchA, reqBranchB;
    let compBranchA, compBranchB;

    beforeAll(async () => {
      // Request for Branch A
      reqBranchA = await BloodRequest.create({
        requestCode: `REQ-BRA-${Date.now()}`,
        hospitalId: hospitalA._id,
        patientId: patientA._id,
        requestedBy: staffUser._id,
        bloodBankId: bloodBankAId,
        branchId: branchAId,
        bloodGroup: 'A_POSITIVE',
        rhFactor: 'POSITIVE',
        componentType: 'PRBC',
        unitsRequested: 2,
        requiredBy: new Date(Date.now() + 86400000),
        status: REQUEST_STATUS.SUBMITTED
      });

      // Request for Branch B
      reqBranchB = await BloodRequest.create({
        requestCode: `REQ-BRB-${Date.now()}`,
        hospitalId: hospitalB._id,
        patientId: patientB._id,
        requestedBy: staffBranchBUser._id,
        bloodBankId: bloodBankAId,
        branchId: branchBId,
        bloodGroup: 'B_POSITIVE',
        rhFactor: 'POSITIVE',
        componentType: 'PRBC',
        unitsRequested: 2,
        requiredBy: new Date(Date.now() + 86400000),
        status: REQUEST_STATUS.SUBMITTED
      });

      // Component in Branch A
      compBranchA = await BloodComponent.create({
        componentCode: `CMP-BRA-${Date.now()}`,
        parentUnitId: new mongoose.Types.ObjectId(),
        donationId: new mongoose.Types.ObjectId(),
        donorId: new mongoose.Types.ObjectId(),
        bloodBankId: bloodBankAId,
        branchId: branchAId,
        bloodGroup: 'A_POSITIVE',
        rhFactor: 'POSITIVE',
        componentType: 'PRBC',
        volume: 250,
        preparationDate: new Date(),
        expiryDate: new Date(Date.now() + 86400000),
        status: BLOOD_UNIT_STATUS.AVAILABLE
      });

      // Component in Branch B
      compBranchB = await BloodComponent.create({
        componentCode: `CMP-BRB-${Date.now()}`,
        parentUnitId: new mongoose.Types.ObjectId(),
        donationId: new mongoose.Types.ObjectId(),
        donorId: new mongoose.Types.ObjectId(),
        bloodBankId: bloodBankAId,
        branchId: branchBId,
        bloodGroup: 'B_POSITIVE',
        rhFactor: 'POSITIVE',
        componentType: 'PRBC',
        volume: 250,
        preparationDate: new Date(),
        expiryDate: new Date(Date.now() + 86400000),
        status: BLOOD_UNIT_STATUS.AVAILABLE
      });
    });

    it('Branch A staff query parameter injection using Branch B id returns 403', async () => {
      const res = await request(app)
        .get(`/api/v1/blood-requests?branchId=${branchBId}`)
        .set('Authorization', `Bearer ${staffToken}`);

      expect(res.status).toBe(403);
      expect(res.body.message).toMatch(/Staff restricted to assigned branch/i);
    });

    it('Branch A staff query parameter injection using another bloodBankId returns 403', async () => {
      const res = await request(app)
        .get(`/api/v1/blood-requests?bloodBankId=${bloodBankBId}`)
        .set('Authorization', `Bearer ${staffToken}`);

      expect(res.status).toBe(403);
      expect(res.body.message).toMatch(/Staff restricted to assigned blood bank/i);
    });

    it('Staff with missing branch assignment fails closed with 403', async () => {
      const res = await request(app)
        .get('/api/v1/blood-requests')
        .set('Authorization', `Bearer ${staffNoBranchToken}`);

      expect(res.status).toBe(403);
      expect(res.body.message).toMatch(/Staff account has no branch assignment/i);
    });

    it('Branch A staff attempting to view Branch B request by ID returns 403', async () => {
      const res = await request(app)
        .get(`/api/v1/blood-requests/${reqBranchB._id}`)
        .set('Authorization', `Bearer ${staffToken}`);

      expect(res.status).toBe(403);
      expect(res.body.message).toMatch(/Staff restricted to assigned branch/i);
    });

    it('Branch A staff attempting to reserve Branch B inventory returns 403', async () => {
      const res = await request(app)
        .post(`/api/v1/inventory/requests/${reqBranchA._id}/reserve`)
        .set('Authorization', `Bearer ${staffToken}`)
        .send({ componentId: compBranchB._id }); // Component belongs to Branch B

      expect(res.status).toBe(403);
      expect(res.body.message).toMatch(/Staff cannot reserve components belonging to another branch/i);
    });

    it('Blood Bank Admin with missing blood bank assignment fails closed with 403', async () => {
      const res = await request(app)
        .get('/api/v1/blood-requests')
        .set('Authorization', `Bearer ${bbAdminNoAssignToken}`);

      expect(res.status).toBe(403);
      expect(res.body.message).toMatch(/Blood Bank Admin has no blood bank assignment/i);
    });

    it('Blood Bank Admin injecting another bloodBankId returns 403', async () => {
      const res = await request(app)
        .get(`/api/v1/blood-requests?bloodBankId=${bloodBankBId}`)
        .set('Authorization', `Bearer ${bbAdminToken}`);

      expect(res.status).toBe(403);
      expect(res.body.message).toMatch(/restricted to assigned blood bank/i);
    });

    it('Blood Bank Admin successfully queries requests within assigned blood bank', async () => {
      const res = await request(app)
        .get('/api/v1/blood-requests')
        .set('Authorization', `Bearer ${bbAdminToken}`);

      expect(res.status).toBe(200);
      expect(res.body.data.items).toBeDefined();
    });

    it('Super Admin has platform-wide access and can query across any branch or blood bank', async () => {
      const res = await request(app)
        .get(`/api/v1/blood-requests?branchId=${branchBId}`)
        .set('Authorization', `Bearer ${superAdminToken}`);

      expect(res.status).toBe(200);
      expect(res.body.data.items).toBeDefined();
    });
  });

  // ==========================================
  // CHECK 3: BLOOD UNIT AND ISSUE INTEGRITY
  // ==========================================
  describe('3. Blood Unit and Issue Integrity', () => {
    let parentUnit, testComponent, testRequest;

    beforeEach(async () => {
      parentUnit = await BloodUnit.create({
        unitCode: `DIN-TRACE-${Date.now()}`,
        donationId: new mongoose.Types.ObjectId(),
        donorId: new mongoose.Types.ObjectId(),
        bloodBankId: bloodBankAId,
        branchId: branchAId,
        bloodGroup: 'O_POSITIVE',
        rhFactor: 'POSITIVE',
        collectionDate: new Date(),
        volume: 450,
        status: BLOOD_UNIT_STATUS.AVAILABLE,
        expiryDate: new Date(Date.now() + 35 * 86400000),
        currentOwnerType: 'BLOOD_BANK',
        currentOwnerId: bloodBankAId
      });

      testComponent = await BloodComponent.create({
        componentCode: `CMP-ISS-${Date.now()}`,
        parentUnitId: parentUnit._id,
        donationId: parentUnit.donationId,
        donorId: parentUnit.donorId,
        bloodBankId: bloodBankAId,
        branchId: branchAId,
        bloodGroup: 'O_POSITIVE',
        rhFactor: 'POSITIVE',
        componentType: 'PRBC',
        volume: 250,
        preparationDate: new Date(),
        expiryDate: new Date(Date.now() + 86400000),
        status: BLOOD_UNIT_STATUS.AVAILABLE
      });

      testRequest = await BloodRequest.create({
        requestCode: `REQ-ISS-${Date.now()}`,
        hospitalId: hospitalA._id,
        patientId: patientA._id,
        requestedBy: staffUser._id,
        bloodBankId: bloodBankAId,
        branchId: branchAId,
        bloodGroup: 'O_POSITIVE',
        rhFactor: 'POSITIVE',
        componentType: 'PRBC',
        unitsRequested: 1,
        requiredBy: new Date(Date.now() + 86400000),
        status: REQUEST_STATUS.SUBMITTED
      });
    });

    it('preserves parent-child traceability upon separation', async () => {
      const separated = await laboratoryService.separateComponents(parentUnit.unitCode, {
        components: [
          { componentType: 'PRBC', volume: 250 },
          { componentType: 'PLASMA', volume: 180 }
        ]
      }, staffUser._id);

      expect(separated).toHaveLength(2);
      expect(separated[0].parentUnitId.toString()).toBe(parentUnit._id.toString());
      expect(separated[1].parentUnitId.toString()).toBe(parentUnit._id.toString());
      expect(separated[0].componentCode).toContain(parentUnit.unitCode);
    });

    it('rejects duplicate processing of an already processed parent unit', async () => {
      // First separation succeeds
      await laboratoryService.separateComponents(parentUnit.unitCode, {
        components: [{ componentType: 'PRBC', volume: 250 }]
      }, staffUser._id);

      // Attempting to separate again must fail
      await expect(
        laboratoryService.separateComponents(parentUnit.unitCode, {
          components: [{ componentType: 'PLASMA', volume: 180 }]
        }, staffUser._id)
      ).rejects.toThrow(/already been processed into components/i);
    });

    it('rejects duplicate child DIN generation via unique componentCode index', async () => {
      const duplicateCode = `CMP-DUP-${Date.now()}`;

      await BloodComponent.create({
        componentCode: duplicateCode,
        parentUnitId: parentUnit._id,
        donationId: parentUnit.donationId,
        donorId: parentUnit.donorId,
        bloodBankId: bloodBankAId,
        branchId: branchAId,
        bloodGroup: 'O_POSITIVE',
        rhFactor: 'POSITIVE',
        componentType: 'PRBC',
        volume: 250,
        preparationDate: new Date(),
        expiryDate: new Date(Date.now() + 86400000),
        status: BLOOD_UNIT_STATUS.AVAILABLE
      });

      // Second component with exact same componentCode must fail unique constraint
      await expect(
        BloodComponent.create({
          componentCode: duplicateCode,
          parentUnitId: parentUnit._id,
          donationId: parentUnit.donationId,
          donorId: parentUnit.donorId,
          bloodBankId: bloodBankAId,
          branchId: branchAId,
          bloodGroup: 'O_POSITIVE',
          rhFactor: 'POSITIVE',
          componentType: 'PRBC',
          volume: 250,
          preparationDate: new Date(),
          expiryDate: new Date(Date.now() + 86400000),
          status: BLOOD_UNIT_STATUS.AVAILABLE
        })
      ).rejects.toThrow(/duplicate key/i);
    });

    it('rejects attempted reservation or issuance of quarantined units', async () => {
      const quarantinedComp = await BloodComponent.create({
        componentCode: `CMP-QUAR-${Date.now()}`,
        parentUnitId: parentUnit._id,
        donationId: parentUnit.donationId,
        donorId: parentUnit.donorId,
        bloodBankId: bloodBankAId,
        branchId: branchAId,
        bloodGroup: 'O_POSITIVE',
        rhFactor: 'POSITIVE',
        componentType: 'PRBC',
        volume: 250,
        preparationDate: new Date(),
        expiryDate: new Date(Date.now() + 86400000),
        status: BLOOD_UNIT_STATUS.QUARANTINED
      });

      // Reserving a quarantined unit must fail
      await expect(
        bloodReservationService.reserveInventory(
          testRequest._id,
          { componentId: quarantinedComp._id },
          staffUser._id,
          hospitalA._id,
          staffUser
        )
      ).rejects.toThrow(/no longer AVAILABLE/i);
    });

    it('rejects duplicate issuance and prevents releasing issued stock back to AVAILABLE', async () => {
      // 1. Reserve component
      const reservation = await bloodReservationService.reserveInventory(
        testRequest._id,
        { componentId: testComponent._id },
        staffUser._id,
        hospitalA._id,
        staffUser
      );
      expect(reservation.status).toBe(RESERVATION_STATUS.ACTIVE);

      // 2. Issue blood to patient
      const issue = await bloodIssueService.issueBlood({
        reservationId: reservation._id,
        componentId: testComponent._id
      }, staffUser._id);
      expect(issue).toBeDefined();

      // 3. Verify component is permanently marked ISSUED
      const issuedComp = await BloodComponent.findById(testComponent._id);
      expect(issuedComp.status).toBe(BLOOD_UNIT_STATUS.ISSUED);

      // 4. Attempt duplicate issuance must fail
      await expect(
        bloodIssueService.issueBlood({
          reservationId: reservation._id,
          componentId: testComponent._id
        }, staffUser._id)
      ).rejects.toThrow(/Active reservation not found/i);

      // 5. Attempting to release an already fulfilled/issued reservation must fail
      await expect(
        bloodReservationService.releaseReservation(reservation._id, staffUser._id, 'Attempt illicit revert')
      ).rejects.toThrow(/Active reservation not found or already released\/fulfilled/i);

      // Component must STILL be in ISSUED status
      const recheckComp = await BloodComponent.findById(testComponent._id);
      expect(recheckComp.status).toBe(BLOOD_UNIT_STATUS.ISSUED);
    });
  });

  describe('4. Partial Collection Safety & Interrupted Draw Verification', () => {
    let partialDonorUser, partialDonor;

    beforeEach(async () => {
      partialDonorUser = await User.create({
        firstName: 'Partial',
        lastName: 'Donor',
        email: `partial_${Date.now()}_${Math.random().toString(36).substring(7)}@test.com`,
        phone: `${Math.floor(1000000000 + Math.random() * 9000000000)}`,
        passwordHash: 'hashedpwd',
        role: 'DONOR'
      });

      partialDonor = await Donor.create({
        userId: partialDonorUser._id,
        donorCode: `DNR-P-${Date.now().toString().slice(-4)}`,
        bloodGroup: 'B_POSITIVE',
        rhFactor: 'POSITIVE',
        dateOfBirth: new Date(1995, 5, 15),
        gender: 'MALE',
        city: 'Metropolis',
        state: 'State',
        postalCode: '10001',
        donorConsent: true,
        privacyConsent: true,
        totalDonations: 2
      });
    });

    it('records collections below 300ml (100ml, 150ml, 250ml) as PARTIALLY_COLLECTED with DIN and FAILED qualityStatus', async () => {
      const testVolumes = [100, 150, 250];

      for (const volume of testVolumes) {
        const donation = await Donation.create({
          donationCode: `DON-PARTIAL-${volume}-${Date.now().toString().slice(-4)}`,
          donorId: partialDonor._id,
          bloodBankId: bloodBankAId,
          branchId: branchAId,
          donationType: DONATION_TYPES.WHOLE_BLOOD,
          donationDate: new Date(),
          eligibilityStatus: ELIGIBILITY_STATUS.ELIGIBLE,
          collectionStatus: COLLECTION_STATUS.SCHEDULED
        });

        const initialTotalDonations = partialDonor.totalDonations;

        const result = await donationService.completeCollection(
          donation._id,
          {
            collectionVolume: volume,
            collectionUnit: 'ml',
            interruptionReason: `Phlebotomy discontinued at ${volume}ml due to donor hematoma`,
            donorWeight: 60
          },
          staffUser._id,
          branchAId
        );

        // 1. Collection recorded as PARTIALLY_COLLECTED (incomplete, not COLLECTED)
        expect(result.donation.collectionStatus).toBe(COLLECTION_STATUS.PARTIALLY_COLLECTED);
        const persistedDonation = await Donation.findById(donation._id);
        expect(persistedDonation.collectionStatus).toBe(COLLECTION_STATUS.PARTIALLY_COLLECTED);
        expect(persistedDonation.collectionVolume).toBe(volume);
        expect(persistedDonation.notes).toContain(`Phlebotomy discontinued at ${volume}ml`);

        // 2. DIN (unitCode) is generated for chain-of-custody tracking
        expect(result.bloodUnit).toBeDefined();
        expect(result.bloodUnit.unitCode).toMatch(/^BCU-\d{4}-\d{6,}$/);

        // 3. Blood unit enters QUARANTINED with qualityStatus FAILED
        expect(result.bloodUnit.status).toBe(BLOOD_UNIT_STATUS.QUARANTINED);
        expect(result.bloodUnit.qualityStatus).toBe(QUALITY_STATUS.FAILED);
        expect(result.bloodUnit.volume).toBe(volume);

        // 4. InventoryTransaction records reason and actual volume
        const tx = await InventoryTransaction.findOne({ bloodUnitId: result.bloodUnit._id });
        expect(tx).toBeDefined();
        expect(tx.transactionType).toBe(TRANSACTION_TYPES.COLLECTED);
        expect(tx.newStatus).toBe(BLOOD_UNIT_STATUS.QUARANTINED);
        expect(tx.reason).toContain(`${volume}ml`);

        // 5. Donor totalDonations is NOT incremented
        const refreshedDonor = await Donor.findById(partialDonor._id);
        expect(refreshedDonor.totalDonations).toBe(initialTotalDonations);

        // 6. Audit log preserves interruption event
        const audit = await AuditLog.findOne({
          entityId: donation._id,
          action: 'DONATION_COLLECTION_PARTIAL'
        });
        expect(audit).toBeDefined();
        expect(audit.newValues.volume).toBe(volume);
        expect(audit.newValues.collectionStatus).toBe(COLLECTION_STATUS.PARTIALLY_COLLECTED);
      }
    });

    it('forces partial / low-volume units to REJECTED upon lab verification, preventing transition to AVAILABLE', async () => {
      // 1. Create a partial 150ml collection
      const donation = await Donation.create({
        donationCode: `DON-LAB-PARTIAL-${Date.now().toString().slice(-4)}`,
        donorId: partialDonor._id,
        bloodBankId: bloodBankAId,
        branchId: branchAId,
        donationType: DONATION_TYPES.WHOLE_BLOOD,
        donationDate: new Date(),
        eligibilityStatus: ELIGIBILITY_STATUS.ELIGIBLE,
        collectionStatus: COLLECTION_STATUS.SCHEDULED
      });

      const { bloodUnit } = await donationService.completeCollection(
        donation._id,
        {
          collectionVolume: 150,
          collectionUnit: 'ml',
          interruptionReason: 'Donor experienced vasovagal episode at 150ml',
          donorWeight: 65
        },
        staffUser._id,
        branchAId
      );

      expect(bloodUnit.qualityStatus).toBe(QUALITY_STATUS.FAILED);

      // 2. Start Lab Testing
      const secondStaff = await User.create({
        firstName: 'Lab',
        lastName: 'Tech',
        email: `lab_${Date.now()}@test.com`,
        phone: '1234567890',
        passwordHash: 'hash',
        role: 'STAFF',
        bloodBankId: bloodBankAId,
        branchId: branchAId
      });

      const testRun = await laboratoryService.startTesting(
        bloodUnit._id,
        { sampleCode: `SMP-${Date.now()}` },
        secondStaff._id
      );

      // 3. Record all negative / passed infectious disease screening results
      await laboratoryService.recordResults(
        bloodUnit._id,
        {
          bloodGroupResult: 'B_POSITIVE',
          rhResult: 'POSITIVE',
          screeningTests: [
            { testType: 'HIV', result: 'NEGATIVE' },
            { testType: 'HEPATITIS_B', result: 'NEGATIVE' },
            { testType: 'HEPATITIS_C', result: 'NEGATIVE' },
            { testType: 'MALARIA', result: 'NEGATIVE' },
            { testType: 'SYPHILIS', result: 'NEGATIVE' }
          ],
          overallResult: LAB_OVERALL_RESULT.PASSED
        },
        secondStaff._id
      );

      // 4. Verifier completes verification
      const thirdStaff = await User.create({
        firstName: 'Lab',
        lastName: 'Supervisor',
        email: `sup_${Date.now()}@test.com`,
        phone: '1234567899',
        passwordHash: 'hash',
        role: 'STAFF',
        bloodBankId: bloodBankAId,
        branchId: branchAId
      });

      const { unit: verifiedUnit } = await laboratoryService.verifyAndRelease(
        bloodUnit._id,
        { verificationStatus: VERIFICATION_STATUS.VERIFIED, remarks: 'Screening passed but volume below 300ml' },
        thirdStaff._id
      );

      // Unit MUST be REJECTED, NEVER AVAILABLE
      expect(verifiedUnit.status).toBe(BLOOD_UNIT_STATUS.REJECTED);
      const dbUnit = await BloodUnit.findById(bloodUnit._id);
      expect(dbUnit.status).toBe(BLOOD_UNIT_STATUS.REJECTED);
    });

    it('completely excludes partial/rejected collection units from normal inventory availability', async () => {
      // Check availability before
      const availabilityBefore = await inventoryService.getAvailability({ branchId: branchAId });
      const bPosCountBefore = availabilityBefore.stockSummary?.['B_POSITIVE'] || 0;

      // Create and reject a 200ml partial draw
      const donation = await Donation.create({
        donationCode: `DON-AVAIL-TEST-${Date.now().toString().slice(-4)}`,
        donorId: partialDonor._id,
        bloodBankId: bloodBankAId,
        branchId: branchAId,
        donationType: DONATION_TYPES.WHOLE_BLOOD,
        donationDate: new Date(),
        eligibilityStatus: ELIGIBILITY_STATUS.ELIGIBLE,
        collectionStatus: COLLECTION_STATUS.SCHEDULED
      });

      const { bloodUnit } = await donationService.completeCollection(
        donation._id,
        {
          collectionVolume: 200,
          collectionUnit: 'ml',
          interruptionReason: 'Vein collapsed at 200ml',
          donorWeight: 58
        },
        staffUser._id,
        branchAId
      );

      // Verify availability after collection (it is in QUARANTINED + qualityStatus FAILED)
      const availabilityAfter = await inventoryService.getAvailability({ branchId: branchAId });
      const bPosCountAfter = availabilityAfter.stockSummary?.['B_POSITIVE'] || 0;

      // Must NOT increase available stock
      expect(bPosCountAfter).toBe(bPosCountBefore);
    });

    it('strictly prevents partial/incomplete units from entering component separation or hospital reservation', async () => {
      // 1. Create a 250ml partial draw
      const donation = await Donation.create({
        donationCode: `DON-SEP-TEST-${Date.now().toString().slice(-4)}`,
        donorId: partialDonor._id,
        bloodBankId: bloodBankAId,
        branchId: branchAId,
        donationType: DONATION_TYPES.WHOLE_BLOOD,
        donationDate: new Date(),
        eligibilityStatus: ELIGIBILITY_STATUS.ELIGIBLE,
        collectionStatus: COLLECTION_STATUS.SCHEDULED
      });

      const { bloodUnit } = await donationService.completeCollection(
        donation._id,
        {
          collectionVolume: 250,
          collectionUnit: 'ml',
          interruptionReason: 'Low flow / incomplete collection',
          donorWeight: 60
        },
        staffUser._id,
        branchAId
      );

      // 2. Component separation must fail (cannot separate quarantined unit)
      await expect(
        laboratoryService.separateComponents(
          bloodUnit._id,
          { components: [{ componentType: 'PRBC', volume: 150 }] },
          staffUser._id
        )
      ).rejects.toThrow(/Cannot separate unit/i);

      // 3. Even if someone maliciously attempted to modify unit.status to AVAILABLE directly,
      // the volume < 300ml or qualityStatus FAILED check in separateComponents blocks it
      bloodUnit.status = BLOOD_UNIT_STATUS.AVAILABLE;
      await bloodUnit.save();

      await expect(
        laboratoryService.separateComponents(
          bloodUnit._id,
          { components: [{ componentType: 'PRBC', volume: 150 }] },
          staffUser._id
        )
      ).rejects.toThrow(/Unit failed quality or TTI screening/i);
    });

    it('allows normal full collection (450ml) to transition to COLLECTED and AVAILABLE upon clean lab verification', async () => {
      const fullDonorUser = await User.create({
        firstName: 'Full',
        lastName: 'Donor',
        email: `fulldnr_${Date.now()}@test.com`,
        phone: '9988776655',
        passwordHash: 'hash',
        role: 'DONOR'
      });
      const fullDonor = await Donor.create({
        userId: fullDonorUser._id,
        donorCode: `DNR-FULL-${Date.now().toString().slice(-4)}`,
        bloodGroup: 'O_POSITIVE',
        rhFactor: 'POSITIVE',
        dateOfBirth: new Date(1992, 3, 10),
        gender: 'MALE',
        city: 'Metropolis',
        state: 'State',
        postalCode: '10001',
        donorConsent: true,
        privacyConsent: true,
        totalDonations: 0
      });

      const donation = await Donation.create({
        donationCode: `DON-FULL-${Date.now().toString().slice(-4)}`,
        donorId: fullDonor._id,
        bloodBankId: bloodBankAId,
        branchId: branchAId,
        donationType: DONATION_TYPES.WHOLE_BLOOD,
        donationDate: new Date(),
        eligibilityStatus: ELIGIBILITY_STATUS.ELIGIBLE,
        collectionStatus: COLLECTION_STATUS.SCHEDULED
      });

      const result = await donationService.completeCollection(
        donation._id,
        {
          collectionVolume: 450,
          collectionUnit: 'ml',
          donorWeight: 65
        },
        staffUser._id,
        branchAId
      );

      // Successful 450ml draw enters COLLECTED and PENDING qualityStatus
      expect(result.donation.collectionStatus).toBe(COLLECTION_STATUS.COLLECTED);
      expect(result.bloodUnit.qualityStatus).toBe(QUALITY_STATUS.PENDING);

      const refreshedDonor = await Donor.findById(fullDonor._id);
      expect(refreshedDonor.totalDonations).toBe(1);

      // Lab Testing & Verification
      const labStaff = await User.create({
        firstName: 'Tech', lastName: 'A', email: `tech_${Date.now()}@test.com`,
        phone: '1122334455', passwordHash: 'hash', role: 'STAFF', bloodBankId: bloodBankAId, branchId: branchAId
      });
      const verifyStaff = await User.create({
        firstName: 'Supervisor', lastName: 'B', email: `sup_${Date.now()}@test.com`,
        phone: '1122334466', passwordHash: 'hash', role: 'STAFF', bloodBankId: bloodBankAId, branchId: branchAId
      });

      await laboratoryService.startTesting(result.bloodUnit._id, { sampleCode: `SMP-${Date.now()}` }, labStaff._id);
      await laboratoryService.recordResults(
        result.bloodUnit._id,
        {
          bloodGroupResult: 'O_POSITIVE',
          rhResult: 'POSITIVE',
          screeningTests: [{ testType: 'HIV', result: 'NEGATIVE' }],
          overallResult: LAB_OVERALL_RESULT.PASSED
        },
        labStaff._id
      );

      const { unit: verifiedUnit } = await laboratoryService.verifyAndRelease(
        result.bloodUnit._id,
        { verificationStatus: VERIFICATION_STATUS.VERIFIED },
        verifyStaff._id
      );

      // Normal verified unit successfully becomes AVAILABLE
      expect(verifiedUnit.status).toBe(BLOOD_UNIT_STATUS.AVAILABLE);
    });
  });

  describe('5. Unknown Blood Group Handling & Safety (Check 1)', () => {
    it('requires a valid donor record for collection completion (rejects missing donor with 400)', async () => {
      const donation = await Donation.create({
        donationCode: `DON-NODONOR-${Date.now().toString().slice(-4)}`,
        donorId: new mongoose.Types.ObjectId(), // Non-existent donor ID
        bloodBankId: bloodBankAId,
        branchId: branchAId,
        donationType: DONATION_TYPES.WHOLE_BLOOD,
        donationDate: new Date(),
        eligibilityStatus: ELIGIBILITY_STATUS.ELIGIBLE,
        collectionStatus: COLLECTION_STATUS.SCHEDULED
      });

      await expect(
        donationService.completeCollection(
          donation._id,
          { collectionVolume: 350, collectionUnit: 'ml', donorWeight: 50 },
          staffUser._id,
          branchAId
        )
      ).rejects.toThrow(/Valid donor record is required/i);
    });

    it('does not assume or invent O_POSITIVE / POSITIVE when donor ABO and Rh typing are missing', async () => {
      const unknownDonorUser = await User.create({
        firstName: 'FirstTime',
        lastName: 'Donor',
        email: `unk_${Date.now()}@test.com`,
        phone: '1234567800',
        passwordHash: 'hash',
        role: 'DONOR'
      });

      const unknownDonor = await Donor.create({
        userId: unknownDonorUser._id,
        donorCode: `DNR-UNK-${Date.now().toString().slice(-4)}`,
        // Missing bloodGroup and rhFactor
        dateOfBirth: new Date(2000, 1, 1),
        gender: 'FEMALE',
        city: 'City',
        state: 'State',
        postalCode: '10001',
        donorConsent: true,
        privacyConsent: true
      });

      const donation = await Donation.create({
        donationCode: `DON-UNK-${Date.now().toString().slice(-4)}`,
        donorId: unknownDonor._id,
        bloodBankId: bloodBankAId,
        branchId: branchAId,
        donationType: DONATION_TYPES.WHOLE_BLOOD,
        donationDate: new Date(),
        eligibilityStatus: ELIGIBILITY_STATUS.ELIGIBLE,
        collectionStatus: COLLECTION_STATUS.SCHEDULED
      });

      const result = await donationService.completeCollection(
        donation._id,
        { collectionVolume: 350, collectionUnit: 'ml', donorWeight: 52 },
        staffUser._id,
        branchAId
      );

      // Verify ABO and Rh are NOT invented as O_POSITIVE / POSITIVE
      expect(result.bloodUnit.bloodGroup).toBeUndefined();
      expect(result.bloodUnit.rhFactor).toBeUndefined();
      expect(result.bloodUnit.status).toBe(BLOOD_UNIT_STATUS.QUARANTINED);

      const persistedUnit = await BloodUnit.findById(result.bloodUnit._id);
      expect(persistedUnit.bloodGroup).toBeUndefined();
      expect(persistedUnit.rhFactor).toBeUndefined();

      const persistedDonation = await Donation.findById(donation._id);
      expect(persistedDonation.bloodGroup).toBeUndefined();
      expect(persistedDonation.rhFactor).toBeUndefined();
    });

    it('strictly prevents units with unknown blood typing from entering AVAILABLE inventory', async () => {
      const unknownDonorUser = await User.create({
        firstName: 'FirstTime',
        lastName: 'Donor2',
        email: `unk2_${Date.now()}@test.com`,
        phone: '1234567801',
        passwordHash: 'hash',
        role: 'DONOR'
      });

      const unknownDonor = await Donor.create({
        userId: unknownDonorUser._id,
        donorCode: `DNR-UNK2-${Date.now().toString().slice(-4)}`,
        dateOfBirth: new Date(2000, 1, 1),
        gender: 'MALE',
        city: 'City',
        state: 'State',
        postalCode: '10001',
        donorConsent: true,
        privacyConsent: true
      });

      const donation = await Donation.create({
        donationCode: `DON-UNK2-${Date.now().toString().slice(-4)}`,
        donorId: unknownDonor._id,
        bloodBankId: bloodBankAId,
        branchId: branchAId,
        donationType: DONATION_TYPES.WHOLE_BLOOD,
        donationDate: new Date(),
        eligibilityStatus: ELIGIBILITY_STATUS.ELIGIBLE,
        collectionStatus: COLLECTION_STATUS.SCHEDULED
      });

      const { bloodUnit } = await donationService.completeCollection(
        donation._id,
        { collectionVolume: 350, collectionUnit: 'ml', donorWeight: 52 },
        staffUser._id,
        branchAId
      );

      // Lab Testing
      const techUser = await User.create({
        firstName: 'Tech', lastName: 'X', email: `techx_${Date.now()}@test.com`,
        phone: '9900112233', passwordHash: 'hash', role: 'STAFF', bloodBankId: bloodBankAId, branchId: branchAId
      });
      const supervisorUser = await User.create({
        firstName: 'Sup', lastName: 'Y', email: `supy_${Date.now()}@test.com`,
        phone: '9900112244', passwordHash: 'hash', role: 'STAFF', bloodBankId: bloodBankAId, branchId: branchAId
      });

      await laboratoryService.startTesting(bloodUnit._id, { sampleCode: `SMP-${Date.now()}` }, techUser._id);
      
      // Attempting to record results without confirmed bloodGroupResult
      await laboratoryService.recordResults(
        bloodUnit._id,
        {
          screeningTests: [{ testType: 'HIV', result: 'NEGATIVE' }],
          overallResult: LAB_OVERALL_RESULT.PASSED
        },
        techUser._id
      );

      // Verifying without confirmed ABO / Rh must be rejected
      await expect(
        laboratoryService.verifyAndRelease(
          bloodUnit._id,
          { verificationStatus: VERIFICATION_STATUS.VERIFIED },
          supervisorUser._id
        )
      ).rejects.toThrow(/Confirmed ABO blood group and Rh factor are required/i);

      // Unit must STILL NOT be in AVAILABLE
      const recheckUnit = await BloodUnit.findById(bloodUnit._id);
      expect(recheckUnit.status).not.toBe(BLOOD_UNIT_STATUS.AVAILABLE);
    });

    it('strictly prevents units with unknown blood typing from entering component separation', async () => {
      const unknownDonorUser = await User.create({
        firstName: 'FirstTime',
        lastName: 'Donor3',
        email: `unk3_${Date.now()}@test.com`,
        phone: '1234567802',
        passwordHash: 'hash',
        role: 'DONOR'
      });

      const unknownDonor = await Donor.create({
        userId: unknownDonorUser._id,
        donorCode: `DNR-UNK3-${Date.now().toString().slice(-4)}`,
        dateOfBirth: new Date(2000, 1, 1),
        gender: 'MALE',
        city: 'City',
        state: 'State',
        postalCode: '10001',
        donorConsent: true,
        privacyConsent: true
      });

      const donation = await Donation.create({
        donationCode: `DON-UNK3-${Date.now().toString().slice(-4)}`,
        donorId: unknownDonor._id,
        bloodBankId: bloodBankAId,
        branchId: branchAId,
        donationType: DONATION_TYPES.WHOLE_BLOOD,
        donationDate: new Date(),
        eligibilityStatus: ELIGIBILITY_STATUS.ELIGIBLE,
        collectionStatus: COLLECTION_STATUS.SCHEDULED
      });

      const { bloodUnit } = await donationService.completeCollection(
        donation._id,
        { collectionVolume: 350, collectionUnit: 'ml', donorWeight: 52 },
        staffUser._id,
        branchAId
      );

      // Even if unit was in AVAILABLE status, missing bloodGroup / Rh must block separation
      bloodUnit.status = BLOOD_UNIT_STATUS.AVAILABLE;
      bloodUnit.qualityStatus = QUALITY_STATUS.PASSED;
      await bloodUnit.save();

      await expect(
        laboratoryService.separateComponents(
          bloodUnit._id,
          { components: [{ componentType: 'PRBC', volume: 200 }] },
          staffUser._id
        )
      ).rejects.toThrow(/unknown or unconfirmed blood group\/Rh/i);
    });
  });

  describe('6. Collection Volume Boundary Verification (Check 2: 250ml, 299ml, 300ml, 325ml, 349ml, 350ml, 450ml)', () => {
    let testDonor;

    beforeEach(async () => {
      const u = await User.create({
        firstName: 'Vol', lastName: 'Tester', email: `vol_${Date.now()}_${Math.random().toString(36).substring(7)}@test.com`,
        phone: `${Math.floor(1000000000 + Math.random() * 9000000000)}`, passwordHash: 'hash', role: 'DONOR'
      });
      testDonor = await Donor.create({
        userId: u._id, donorCode: `DNR-V-${Date.now().toString().slice(-4)}`, bloodGroup: 'A_POSITIVE', rhFactor: 'POSITIVE',
        dateOfBirth: new Date(1995, 1, 1), gender: 'MALE', city: 'City', state: 'State', postalCode: '10001',
        donorConsent: true, privacyConsent: true, totalDonations: 0
      });
    });

    it('correctly categorizes every volume boundary point: 250ml, 299ml, 300ml, 325ml, 349ml, 350ml, 450ml', async () => {
      const boundaryCases = [
        // Case 1: 250ml (target 350ml for donor 50kg) -> Interrupted/partial (< 300 and < target)
        { volume: 250, donorWeight: 50, expectedStatus: COLLECTION_STATUS.PARTIALLY_COLLECTED, expectedQuality: QUALITY_STATUS.FAILED, expectCredit: false },
        // Case 2: 299ml (target 350ml for donor 50kg) -> Interrupted/partial (< 300 and < target)
        { volume: 299, donorWeight: 50, expectedStatus: COLLECTION_STATUS.PARTIALLY_COLLECTED, expectedQuality: QUALITY_STATUS.FAILED, expectCredit: false },
        // Case 3: 300ml (target 350ml for donor 50kg) -> Interrupted/partial (below 350ml target; not silently standard)
        { volume: 300, donorWeight: 50, expectedStatus: COLLECTION_STATUS.PARTIALLY_COLLECTED, expectedQuality: QUALITY_STATUS.FAILED, expectCredit: false },
        // Case 4: 325ml (target 350ml for donor 50kg) -> Interrupted/partial (below 350ml target; not silently standard)
        { volume: 325, donorWeight: 50, expectedStatus: COLLECTION_STATUS.PARTIALLY_COLLECTED, expectedQuality: QUALITY_STATUS.FAILED, expectCredit: false },
        // Case 5: 349ml (target 350ml for donor 50kg) -> Interrupted/partial (below 350ml target; not silently standard)
        { volume: 349, donorWeight: 50, expectedStatus: COLLECTION_STATUS.PARTIALLY_COLLECTED, expectedQuality: QUALITY_STATUS.FAILED, expectCredit: false },
        // Case 6: 350ml (target 350ml for donor 50kg) -> Standard Completed Collection!
        { volume: 350, donorWeight: 50, expectedStatus: COLLECTION_STATUS.COLLECTED, expectedQuality: QUALITY_STATUS.PENDING, expectCredit: true },
        // Case 7: 350ml when target is 450ml (donor 65kg, targetVolume 450ml) -> Interrupted draw before reaching 450ml target!
        { volume: 350, donorWeight: 65, targetVolume: 450, expectedStatus: COLLECTION_STATUS.PARTIALLY_COLLECTED, expectedQuality: QUALITY_STATUS.FAILED, expectCredit: false },
        // Case 8: 450ml when target is 450ml (donor 65kg) -> Standard Completed Collection!
        { volume: 450, donorWeight: 65, expectedStatus: COLLECTION_STATUS.COLLECTED, expectedQuality: QUALITY_STATUS.PENDING, expectCredit: true }
      ];

      for (const tc of boundaryCases) {
        const donation = await Donation.create({
          donationCode: `DON-VOL-${tc.volume}-${Date.now().toString().slice(-4)}-${Math.floor(Math.random() * 1000)}`,
          donorId: testDonor._id,
          bloodBankId: bloodBankAId,
          branchId: branchAId,
          donationType: DONATION_TYPES.WHOLE_BLOOD,
          donationDate: new Date(),
          eligibilityStatus: ELIGIBILITY_STATUS.ELIGIBLE,
          collectionStatus: COLLECTION_STATUS.SCHEDULED
        });

        const initialDonorCount = (await Donor.findById(testDonor._id)).totalDonations;

        const result = await donationService.completeCollection(
          donation._id,
          {
            collectionVolume: tc.volume,
            targetVolume: tc.targetVolume,
            donorWeight: tc.donorWeight,
            collectionUnit: 'ml'
          },
          staffUser._id,
          branchAId
        );

        expect(result.donation.collectionStatus).toBe(tc.expectedStatus);
        expect(result.bloodUnit.qualityStatus).toBe(tc.expectedQuality);

        const currentDonorCount = (await Donor.findById(testDonor._id)).totalDonations;
        if (tc.expectCredit) {
          expect(currentDonorCount).toBe(initialDonorCount + 1);
        } else {
          expect(currentDonorCount).toBe(initialDonorCount);
        }
      }
    });
  });
});
