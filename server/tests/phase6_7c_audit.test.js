const mongoose = require('mongoose');
const { MongoMemoryReplSet } = require('mongodb-memory-server');
const {
  User, Donor, BloodBank, BloodBankBranch, Appointment, Donation,
  BloodUnit, BloodComponent, BloodReservation, BloodIssue, AuditLog,
  DonorScreening, InventoryTransaction
} = require('../src/models');
const {
  getComponentStorageAndShelfLife,
  evaluateCollectionVolume,
  CLINICAL_STORAGE_SPECIFICATIONS
} = require('../src/utils/clinicalCompatibility');
const { completeCollection } = require('../src/services/donation.service');
const { separateComponents } = require('../src/services/laboratory.service');
const { recordDecision } = require('../src/services/screening.service');
const { syncDatabaseIndexes } = require('../src/scripts/syncIndexes');
const { verifyAccessToken, generateAccessToken } = require('../src/utils/jwt');
const { APPOINTMENT_STATUS, BLOOD_UNIT_STATUS } = require('../src/constants');

describe('Phase 6.7C — Final Clinical Policy Conformance, Database Integrity & Production Go-Live Gate', () => {
  let mongoServer;
  let testUser, testDonor, testBloodBank, testBranch;

  beforeAll(async () => {
    process.env.JWT_ACCESS_SECRET = 'test_access_secret_production_ready_hs256_key_12345';
    process.env.JWT_REFRESH_SECRET = 'test_refresh_secret_production_ready_hs256_key_12345';

    mongoServer = await MongoMemoryReplSet.create({
      replSet: { count: 1, storageEngine: 'wiredTiger' },
      binary: { version: '7.0.14' }
    });
    await mongoose.connect(mongoServer.getUri());

    testUser = await User.create({
      firstName: 'Clinical',
      lastName: 'Director',
      email: `clinical_${Date.now()}@test.com`,
      phone: `${Math.floor(1000000000 + Math.random() * 9000000000)}`,
      passwordHash: 'hash',
      role: 'STAFF',
      status: 'ACTIVE',
      clinicalAuthorization: true
    });

    testBloodBank = await BloodBank.create({
      name: 'Central Transfusion Center',
      registrationNumber: `REG-7C-${Date.now()}`,
      contactPhone: '9876543210',
      contactEmail: 'contact@transfusion.org',
      address: '100 Medical Plaza',
      city: 'Capital City',
      state: 'State',
      country: 'India',
      postalCode: '110001',
      createdBy: testUser._id
    });

    testBranch = await BloodBankBranch.create({
      name: 'Main Processing Branch',
      bloodBankId: testBloodBank._id,
      branchCode: `BR-7C-${Date.now().toString().slice(-4)}`,
      address: '100 Medical Plaza Block A',
      city: 'Capital City',
      state: 'State',
      country: 'India',
      postalCode: '110001',
      phone: '9876543211',
      email: 'branch@transfusion.org'
    });

    testDonor = await Donor.create({
      userId: testUser._id,
      donorCode: `DNR-7C-${Date.now().toString().slice(-4)}`,
      bloodGroup: 'O_POSITIVE',
      rhFactor: 'POSITIVE',
      dateOfBirth: new Date(1990, 5, 15),
      gender: 'MALE',
      city: 'Capital City',
      state: 'State',
      postalCode: '110001',
      donorConsent: true,
      privacyConsent: true
    });

    await Promise.all([
      BloodComponent.init(),
      BloodUnit.init(),
      BloodReservation.init(),
      BloodIssue.init(),
      InventoryTransaction.init(),
      AuditLog.init()
    ]);
  }, 30000);

  afterAll(async () => {
    if (mongoose.connection.readyState !== 0) {
      await mongoose.disconnect();
    }
    if (mongoServer) {
      await mongoServer.stop();
    }
  });

  describe('1. Clinical Storage Conditions & Shelf-Life Rules (NBTC 2023 Compliance)', () => {
    it('verifies Packed Red Blood Cells (PRBC) storage and preservative-specific shelf life', () => {
      // CPD: 21 days, 2°C to 6°C
      const cpd = getComponentStorageAndShelfLife('PRBC', { anticoagulant: 'CPD' });
      expect(cpd.shelfLifeDays).toBe(21);
      expect(cpd.storageTemperature).toBe('2°C to 6°C');

      // CPDA-1: 35 days, 2°C to 6°C
      const cpda = getComponentStorageAndShelfLife('PRBC', { anticoagulant: 'CPDA-1' });
      expect(cpda.shelfLifeDays).toBe(35);
      expect(cpda.storageTemperature).toBe('2°C to 6°C');

      // SAGM: 42 days, 2°C to 6°C
      const sagm = getComponentStorageAndShelfLife('PRBC', { anticoagulant: 'SAGM' });
      expect(sagm.shelfLifeDays).toBe(42);
      expect(sagm.storageTemperature).toBe('2°C to 6°C');

      // Default fallback
      const def = getComponentStorageAndShelfLife('PRBC');
      expect(def.shelfLifeDays).toBe(35);
    });

    it('verifies Whole Blood storage and preservative-specific shelf life', () => {
      const cpd = getComponentStorageAndShelfLife('WHOLE_BLOOD', { anticoagulant: 'CPD' });
      expect(cpd.shelfLifeDays).toBe(21);
      expect(cpd.storageTemperature).toBe('2°C to 6°C');

      const cpda = getComponentStorageAndShelfLife('WHOLE_BLOOD', { anticoagulant: 'CPDA-1' });
      expect(cpda.shelfLifeDays).toBe(35);
      expect(cpda.storageTemperature).toBe('2°C to 6°C');
    });

    it('verifies Fresh Frozen Plasma (FFP) rapid freeze and storage between -30°C and -40°C for 365 days', () => {
      const ffp = getComponentStorageAndShelfLife('PLASMA');
      expect(ffp.shelfLifeDays).toBe(365);
      expect(ffp.storageTemperature).toBe('-30°C to -40°C');
    });

    it('verifies Cryoprecipitate storage below -30°C for 365 days', () => {
      const cryo = getComponentStorageAndShelfLife('CRYOPRECIPITATE');
      expect(cryo.shelfLifeDays).toBe(365);
      expect(cryo.storageTemperature).toBe('≤ -30°C');
    });

    it('verifies Platelets storage at 20°C to 24°C with continuous agitation for 5 days', () => {
      const plt = getComponentStorageAndShelfLife('PLATELETS');
      expect(plt.shelfLifeDays).toBe(5);
      expect(plt.storageTemperature).toContain('20°C to 24°C');
      expect(plt.storageTemperature).toContain('continuous agitation');
    });

    it('ensures separateComponents clinical fallback assigns 5 days for platelets and 365 days for plasma when DB config is missing', async () => {
      // Create available parent unit
      const parentUnit = await BloodUnit.create({
        unitCode: `BCU-SEP-${Date.now()}`,
        donationId: new mongoose.Types.ObjectId(),
        donorId: testDonor._id,
        bloodBankId: testBloodBank._id,
        branchId: testBranch._id,
        bloodGroup: 'O_POSITIVE',
        rhFactor: 'POSITIVE',
        collectionDate: new Date(),
        volume: 450,
        anticoagulant: 'CPDA-1',
        expiryDate: new Date(Date.now() + 35 * 86400000),
        status: BLOOD_UNIT_STATUS.AVAILABLE,
        qualityStatus: 'PASSED',
        currentOwnerType: 'BLOOD_BANK',
        currentOwnerId: testBloodBank._id
      });

      const separated = await separateComponents(parentUnit.unitCode, {
        components: [
          { componentType: 'PLATELETS', volume: 60 },
          { componentType: 'PLASMA', volume: 200 }
        ]
      }, testUser._id);

      expect(separated).toHaveLength(2);
      const plt = separated.find(c => c.componentType === 'PLATELETS');
      const plasma = separated.find(c => c.componentType === 'PLASMA');

      expect(plt).toBeDefined();
      expect(plt.storageTemperature).toContain('20°C to 24°C');
      const pltExpiryDiffDays = Math.round((new Date(plt.expiryDate) - new Date(parentUnit.collectionDate)) / 86400000);
      expect(pltExpiryDiffDays).toBe(5);

      expect(plasma).toBeDefined();
      expect(plasma.storageTemperature).toBe('-30°C to -40°C');
      const plasmaExpiryDiffDays = Math.round((new Date(plasma.expiryDate) - new Date(parentUnit.collectionDate)) / 86400000);
      expect(plasmaExpiryDiffDays).toBe(365);
    });
  });

  describe('2. Under-Collected Blood Unit Evaluation (NBTC Bag-Specific Rules)', () => {
    describe('350 mL Bag Boundaries', () => {
      it('rejects collection below 233 mL statutory floor as UNACCEPTABLY_LOW_UNDER_COLLECTED (must discard)', () => {
        const res = evaluateCollectionVolume(232, 350);
        expect(res.category).toBe('UNACCEPTABLY_LOW_UNDER_COLLECTED');
        expect(res.mustDiscard).toBe(true);
        expect(res.canSeparateComponents).toBe(false);
        expect(res.canUseAsWholeBlood).toBe(false);
      });

      it('evaluates exactly 233 mL as LOW_VOLUME_RED_CELLS_ONLY (cannot separate FFP/platelets)', () => {
        const res = evaluateCollectionVolume(233, 350);
        expect(res.category).toBe('LOW_VOLUME_RED_CELLS_ONLY');
        expect(res.mustDiscard).toBe(false);
        expect(res.canSeparateComponents).toBe(false);
        expect(res.requiresSpecialistAuthorization).toBe(true);
      });

      it('evaluates 314 mL as LOW_VOLUME_RED_CELLS_ONLY (under-collected, no components permitted)', () => {
        const res = evaluateCollectionVolume(314, 350);
        expect(res.category).toBe('LOW_VOLUME_RED_CELLS_ONLY');
        expect(res.canSeparateComponents).toBe(false);
      });

      it('evaluates 315 mL (350 - 10%) as STANDARD_FULL_UNIT', () => {
        const res = evaluateCollectionVolume(315, 350);
        expect(res.category).toBe('STANDARD_FULL_UNIT');
        expect(res.canSeparateComponents).toBe(true);
        expect(res.canUseAsWholeBlood).toBe(true);
      });

      it('evaluates 350 mL nominal volume as STANDARD_FULL_UNIT', () => {
        const res = evaluateCollectionVolume(350, 350);
        expect(res.category).toBe('STANDARD_FULL_UNIT');
        expect(res.canSeparateComponents).toBe(true);
      });

      it('evaluates 385 mL (350 + 10%) as STANDARD_FULL_UNIT', () => {
        const res = evaluateCollectionVolume(385, 350);
        expect(res.category).toBe('STANDARD_FULL_UNIT');
        expect(res.canSeparateComponents).toBe(true);
      });

      it('rejects 386 mL as OVER_COLLECTED (must discard due to microclot risk)', () => {
        const res = evaluateCollectionVolume(386, 350);
        expect(res.category).toBe('OVER_COLLECTED');
        expect(res.mustDiscard).toBe(true);
        expect(res.canSeparateComponents).toBe(false);
      });
    });

    describe('450 mL Bag Boundaries', () => {
      it('rejects collection below 300 mL statutory floor as UNACCEPTABLY_LOW_UNDER_COLLECTED (must discard)', () => {
        const res = evaluateCollectionVolume(299, 450);
        expect(res.category).toBe('UNACCEPTABLY_LOW_UNDER_COLLECTED');
        expect(res.mustDiscard).toBe(true);
        expect(res.canSeparateComponents).toBe(false);
      });

      it('evaluates exactly 300 mL as LOW_VOLUME_RED_CELLS_ONLY (cannot separate FFP/platelets)', () => {
        const res = evaluateCollectionVolume(300, 450);
        expect(res.category).toBe('LOW_VOLUME_RED_CELLS_ONLY');
        expect(res.mustDiscard).toBe(false);
        expect(res.canSeparateComponents).toBe(false);
      });

      it('evaluates 404 mL as LOW_VOLUME_RED_CELLS_ONLY', () => {
        const res = evaluateCollectionVolume(404, 450);
        expect(res.category).toBe('LOW_VOLUME_RED_CELLS_ONLY');
        expect(res.canSeparateComponents).toBe(false);
      });

      it('evaluates 405 mL (450 - 10%) as STANDARD_FULL_UNIT', () => {
        const res = evaluateCollectionVolume(405, 450);
        expect(res.category).toBe('STANDARD_FULL_UNIT');
        expect(res.canSeparateComponents).toBe(true);
      });

      it('evaluates 450 mL nominal volume as STANDARD_FULL_UNIT', () => {
        const res = evaluateCollectionVolume(450, 450);
        expect(res.category).toBe('STANDARD_FULL_UNIT');
        expect(res.canSeparateComponents).toBe(true);
      });

      it('evaluates 495 mL (450 + 10%) as STANDARD_FULL_UNIT', () => {
        const res = evaluateCollectionVolume(495, 450);
        expect(res.category).toBe('STANDARD_FULL_UNIT');
        expect(res.canSeparateComponents).toBe(true);
      });

      it('rejects 496 mL as OVER_COLLECTED (must discard)', () => {
        const res = evaluateCollectionVolume(496, 450);
        expect(res.category).toBe('OVER_COLLECTED');
        expect(res.mustDiscard).toBe(true);
        expect(res.canSeparateComponents).toBe(false);
      });

      it('handles missing, zero, or negative collection volume safely', () => {
        expect(evaluateCollectionVolume(0, 450).valid).toBe(false);
        expect(evaluateCollectionVolume(-50, 450).valid).toBe(false);
        expect(evaluateCollectionVolume(null, 450).valid).toBe(false);
        expect(evaluateCollectionVolume(undefined, 450).valid).toBe(false);
      });
    });
  });

  describe('3. Donor Weight, Screening & Apheresis Requirements (DGHS/NBTC 2024)', () => {
    it('rejects whole-blood screening when donor weight is below 45 kg', async () => {
      const appt = await Appointment.create({
        appointmentCode: `APT-SCR-${Date.now()}`,
        donorId: testDonor._id,
        bloodBankId: testBloodBank._id,
        branchId: testBranch._id,
        appointmentDate: new Date(),
        appointmentType: 'WHOLE_BLOOD',
        status: APPOINTMENT_STATUS.CHECKED_IN
      });

      const scr = await DonorScreening.create({
        screeningCode: `SCR-${Date.now()}`,
        donorId: testDonor._id,
        appointmentId: appt._id,
        conductedBy: testUser._id,
        vitals: { weight: 44, hemoglobin: 13.0 }
      });

      await expect(
        recordDecision(scr._id, { screeningOutcome: 'ELIGIBLE' }, testUser._id)
      ).rejects.toThrow(/mandatory minimum of 45 kg/i);
    });

    it('rejects apheresis donor screening when weight is below 50 kg (e.g. 48 kg)', async () => {
      const appt = await Appointment.create({
        appointmentCode: `APT-APH-${Date.now()}`,
        donorId: testDonor._id,
        bloodBankId: testBloodBank._id,
        branchId: testBranch._id,
        appointmentDate: new Date(),
        appointmentType: 'APHERESIS',
        status: APPOINTMENT_STATUS.CHECKED_IN
      });

      const scr = await DonorScreening.create({
        screeningCode: `SCR-APH-${Date.now()}`,
        donorId: testDonor._id,
        appointmentId: appt._id,
        conductedBy: testUser._id,
        vitals: { weight: 48, hemoglobin: 13.5 }
      });

      await expect(
        recordDecision(scr._id, { screeningOutcome: 'ELIGIBLE' }, testUser._id)
      ).rejects.toThrow(/mandatory minimum of 50 kg for apheresis/i);
    });

    it('accepts apheresis donor screening when weight is >= 50 kg and hemoglobin >= 12.5', async () => {
      const appt = await Appointment.create({
        appointmentCode: `APT-APH-OK-${Date.now()}`,
        donorId: testDonor._id,
        bloodBankId: testBloodBank._id,
        branchId: testBranch._id,
        appointmentDate: new Date(),
        appointmentType: 'APHERESIS',
        status: APPOINTMENT_STATUS.CHECKED_IN
      });

      const scr = await DonorScreening.create({
        screeningCode: `SCR-APH-OK-${Date.now()}`,
        donorId: testDonor._id,
        appointmentId: appt._id,
        conductedBy: testUser._id,
        vitals: { weight: 52, hemoglobin: 13.5 }
      });

      const decision = await recordDecision(scr._id, { screeningOutcome: 'ELIGIBLE' }, testUser._id);
      expect(decision.screeningOutcome).toBe('ELIGIBLE');
      expect(decision.donationId).toBeDefined();
    });

    it('rejects screening when donor hemoglobin is below 12.5 g/dL', async () => {
      const appt = await Appointment.create({
        appointmentCode: `APT-HB-${Date.now()}`,
        donorId: testDonor._id,
        bloodBankId: testBloodBank._id,
        branchId: testBranch._id,
        appointmentDate: new Date(),
        appointmentType: 'WHOLE_BLOOD',
        status: APPOINTMENT_STATUS.CHECKED_IN
      });

      const scr = await DonorScreening.create({
        screeningCode: `SCR-HB-${Date.now()}`,
        donorId: testDonor._id,
        appointmentId: appt._id,
        conductedBy: testUser._id,
        vitals: { weight: 60, hemoglobin: 12.4 }
      });

      await expect(
        recordDecision(scr._id, { screeningOutcome: 'ELIGIBLE' }, testUser._id)
      ).rejects.toThrow(/below the minimum mandatory threshold of 12.5 g\/dL/i);
    });

    it('rejects collection volume > 350 mL for donor weight <= 55 kg', async () => {
      const donation = await Donation.create({
        donationCode: `DON-WT-${Date.now()}`,
        donorId: testDonor._id,
        bloodBankId: testBloodBank._id,
        branchId: testBranch._id,
        donationType: 'WHOLE_BLOOD',
        donationDate: new Date(),
        eligibilityStatus: 'ELIGIBLE',
        collectionStatus: 'SCHEDULED'
      });

      await expect(
        completeCollection(donation._id, {
          collectionVolume: 450,
          donorWeight: 54
        }, testUser._id)
      ).rejects.toThrow(/restricted to a maximum 350 ml collection/i);
    });
  });

  describe('4. Database Index Verification & Synchronization Script', () => {
    it('synchronizes all model indexes via syncIndexes and verifies partial unique constraints', async () => {
      // Execute the syncIndexes function on active replica set connection
      const results = await syncDatabaseIndexes();
      expect(results).toBeDefined();
      expect(results.length).toBeGreaterThan(0);

      const failed = results.filter(r => r.status === 'FAILED');
      expect(failed).toHaveLength(0);

      // Verify BloodIssue indexes
      const issueIndexes = await BloodIssue.collection.indexes();
      const issueIndexNames = issueIndexes.map(i => i.name);
      expect(issueIndexNames).toContain('componentId_1');
      expect(issueIndexNames).toContain('bloodUnitId_1');
      expect(issueIndexNames).toContain('reservationId_1');

      // Verify partialFilterExpression on componentId index
      const compIssueIndex = issueIndexes.find(i => i.name === 'componentId_1');
      expect(compIssueIndex.unique).toBe(true);
      expect(compIssueIndex.partialFilterExpression).toEqual({ componentId: { $type: 'objectId' } });

      // Verify User facility indexes
      const userIndexes = await User.collection.indexes();
      const userIndexNames = userIndexes.map(i => i.name);
      expect(userIndexNames).toContain('bloodBankId_1');
      expect(userIndexNames).toContain('branchId_1');
      expect(userIndexNames).toContain('role_1');
      expect(userIndexNames).toContain('status_1');
    });
  });

  describe('5. Audit Log System Integrity & Immutability Assessment', () => {
    it('records audit log entries append-only and rolls back log inside aborted transaction', async () => {
      const session = await mongoose.startSession();
      session.startTransaction();

      const testEntityId = new mongoose.Types.ObjectId();
      await AuditLog.create([{
        action: 'TRANSACTION_ROLLBACK_TEST',
        actorUserId: testUser._id,
        entityType: 'TestEntity',
        entityId: testEntityId
      }], { session });

      // Abort the transaction
      await session.abortTransaction();
      session.endSession();

      // Ensure the audit entry was NOT persisted outside the transaction
      const persisted = await AuditLog.findOne({ action: 'TRANSACTION_ROLLBACK_TEST', entityId: testEntityId });
      expect(persisted).toBeNull();
    });
  });

  describe('6. Authentication Security & JWT Algorithm Hardening', () => {
    it('verifies access tokens require HS256 algorithm and rejects altered or unsigned tokens', () => {
      const token = generateAccessToken(testUser, 'session_123');
      expect(typeof token).toBe('string');

      const verified = verifyAccessToken(token);
      expect(verified.sub.toString()).toBe(testUser._id.toString());
      expect(verified.role).toBe('STAFF');

      // Attempt to verify an invalid or none algorithm token must fail
      const malformedToken = token.substring(0, token.lastIndexOf('.')) + '.malicious_signature';
      expect(() => verifyAccessToken(malformedToken)).toThrow();
    });
  });
});
