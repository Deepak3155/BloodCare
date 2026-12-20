const mongoose = require('mongoose');
const request = require('supertest');
const { MongoMemoryReplSet } = require('mongodb-memory-server');
const app = require('../src/app');
const {
  User, Donor, DonorScreening, Appointment, Donation,
  BloodBank, BloodBankBranch, BloodRequest, BloodComponent,
  BloodUnit, BloodReservation, InventoryTransaction, AuditLog, Patient
} = require('../src/models');
const {
  checkComponentCompatibility,
  checkRbcCompatibility,
  checkPlasmaCompatibility,
  checkPlateletCompatibility,
  checkWholeBloodCompatibility
} = require('../src/utils/clinicalCompatibility');
const { evaluateDonorEligibility } = require('../src/services/donorEligibility.service');
const { recordDecision } = require('../src/services/screening.service');
const { completeCollection } = require('../src/services/donation.service');
const { reserveInventory, releaseReservation } = require('../src/services/bloodReservation.service');
const { cancelRequest } = require('../src/services/bloodRequest.service');
const { generateAccessToken } = require('../src/utils/jwt');
const { USER_ROLES, BLOOD_UNIT_STATUS, RESERVATION_STATUS, QUALITY_STATUS } = require('../src/constants');

describe('Phase 6.6B — Clinical Compatibility, Donor Eligibility & Safety Audit', () => {
  let mongoServer;
  let superAdminUser, superAdminToken;
  let staffUser, staffToken;
  let bloodBank, branch;
  let testPatient, hospitalUser;

  beforeAll(async () => {
    process.env.JWT_ACCESS_SECRET = 'test_access_secret_123';
    process.env.JWT_REFRESH_SECRET = 'test_refresh_secret_123';

    mongoServer = await MongoMemoryReplSet.create({
      replSet: { count: 1, storageEngine: 'wiredTiger' },
      binary: { version: '7.0.14' }
    });
    await mongoose.connect(mongoServer.getUri());

    await Promise.all([
      InventoryTransaction.init(),
      BloodComponent.init(),
      BloodUnit.init(),
      BloodReservation.init(),
      BloodRequest.init(),
      AuditLog.init(),
      Donation.init(),
      Appointment.init(),
      Donor.init(),
      Patient.init()
    ]);

    superAdminUser = await User.create({
      firstName: 'Chief',
      lastName: 'Admin',
      email: 'clinical.admin@bloodcare.org',
      phone: '+919900011122',
      passwordHash: 'hashedPass123',
      role: USER_ROLES.SUPER_ADMIN,
      status: 'ACTIVE'
    });
    superAdminToken = generateAccessToken(superAdminUser);

    bloodBank = await BloodBank.create({
      name: 'Clinical Audit Bank',
      registrationNumber: 'CAB-REG-01',
      licenseNumber: 'CAB-LIC-01',
      address: '100 Medical Way',
      city: 'Bengaluru',
      state: 'Karnataka',
      country: 'India',
      postalCode: '560001',
      contactPhone: '+918022223333',
      contactEmail: 'audit@cab.org',
      createdBy: superAdminUser._id
    });

    branch = await BloodBankBranch.create({
      bloodBankId: bloodBank._id,
      name: 'Clinical Audit Branch',
      branchCode: 'CAB-BR01',
      address: '100 Medical Way',
      city: 'Bengaluru',
      state: 'Karnataka',
      country: 'India',
      postalCode: '560001'
    });

    staffUser = await User.create({
      firstName: 'Dr. Ramesh',
      lastName: 'Kumar',
      email: 'ramesh.lab@bloodcare.org',
      phone: '+919900033344',
      passwordHash: 'hashedPass123',
      role: USER_ROLES.STAFF,
      bloodBankId: bloodBank._id,
      branchId: branch._id,
      status: 'ACTIVE'
    });
    staffToken = generateAccessToken(staffUser);

    hospitalUser = await User.create({
      firstName: 'Hospital',
      lastName: 'Admin',
      email: 'hosp.clinical@hospital.org',
      phone: '+919900055566',
      passwordHash: 'hashedPass123',
      role: 'HOSPITAL',
      status: 'ACTIVE'
    });

    testPatient = await Patient.create({
      hospitalId: hospitalUser._id,
      patientCode: 'PAT-CLN-01',
      firstName: 'Suresh',
      lastName: 'Patel',
      dateOfBirth: new Date('1985-05-15'),
      gender: 'MALE',
      bloodGroup: 'A_POSITIVE',
      rhFactor: 'POSITIVE',
      hospitalRegistrationNumber: 'HOSP-PAT-01'
    });
  });

  afterAll(async () => {
    await mongoose.disconnect();
    if (mongoServer) await mongoServer.stop();
  }, 30000);

  // =========================================================================
  // 1. BLOOD COMPONENT COMPATIBILITY TESTS
  // =========================================================================
  describe('1. Blood Component Compatibility Engine', () => {
    describe('1.1 Red Blood Cell (PRBC) Compatibility', () => {
      it('O-negative is universal red cell donor', () => {
        const recipients = ['O_POSITIVE', 'O_NEGATIVE', 'A_POSITIVE', 'A_NEGATIVE', 'B_POSITIVE', 'B_NEGATIVE', 'AB_POSITIVE', 'AB_NEGATIVE'];
        for (const rec of recipients) {
          const res = checkComponentCompatibility('PRBC', 'O_NEGATIVE', 'NEGATIVE', rec, rec.includes('POSITIVE') ? 'POSITIVE' : 'NEGATIVE');
          expect(res.compatible).toBe(true);
        }
      });

      it('AB-positive is universal red cell recipient', () => {
        const donors = ['O_NEGATIVE', 'O_POSITIVE', 'A_NEGATIVE', 'A_POSITIVE', 'B_NEGATIVE', 'B_POSITIVE', 'AB_NEGATIVE', 'AB_POSITIVE'];
        for (const don of donors) {
          const res = checkComponentCompatibility('PRBC', don, don.includes('POSITIVE') ? 'POSITIVE' : 'NEGATIVE', 'AB_POSITIVE', 'POSITIVE');
          expect(res.compatible).toBe(true);
        }
      });

      it('rejects Rh-positive RBCs to Rh-negative recipient', () => {
        const res = checkComponentCompatibility('PRBC', 'O_POSITIVE', 'POSITIVE', 'O_NEGATIVE', 'NEGATIVE');
        expect(res.compatible).toBe(false);
        expect(res.reason).toMatch(/Rh\(D\) incompatibility/i);
      });

      it('rejects incompatible ABO RBC transfusions', () => {
        // A to B
        expect(checkComponentCompatibility('PRBC', 'A_POSITIVE', 'POSITIVE', 'B_POSITIVE', 'POSITIVE').compatible).toBe(false);
        // B to A
        expect(checkComponentCompatibility('PRBC', 'B_POSITIVE', 'POSITIVE', 'A_POSITIVE', 'POSITIVE').compatible).toBe(false);
        // AB to O
        expect(checkComponentCompatibility('PRBC', 'AB_POSITIVE', 'POSITIVE', 'O_POSITIVE', 'POSITIVE').compatible).toBe(false);
      });
    });

    describe('1.2 Fresh Frozen Plasma (FFP) Compatibility', () => {
      it('AB is the universal plasma donor (both AB+ and AB-)', () => {
        const recipients = ['O_POSITIVE', 'O_NEGATIVE', 'A_POSITIVE', 'A_NEGATIVE', 'B_POSITIVE', 'B_NEGATIVE', 'AB_POSITIVE', 'AB_NEGATIVE'];
        for (const rec of recipients) {
          const recRh = rec.includes('POSITIVE') ? 'POSITIVE' : 'NEGATIVE';
          // AB+ plasma is universal
          expect(checkComponentCompatibility('PLASMA', 'AB_POSITIVE', 'POSITIVE', rec, recRh).compatible).toBe(true);
          // AB- plasma is universal
          expect(checkComponentCompatibility('PLASMA', 'AB_NEGATIVE', 'NEGATIVE', rec, recRh).compatible).toBe(true);
        }
      });

      it('Rh factor does not restrict plasma compatibility', () => {
        // Rh+ plasma to Rh- recipient is clinically acceptable because plasma is acellular
        const res = checkComponentCompatibility('PLASMA', 'AB_POSITIVE', 'POSITIVE', 'O_NEGATIVE', 'NEGATIVE');
        expect(res.compatible).toBe(true);
      });

      it('Recipient O can receive any ABO plasma (universal plasma recipient)', () => {
        const donors = ['O_POSITIVE', 'A_POSITIVE', 'B_POSITIVE', 'AB_POSITIVE', 'O_NEGATIVE', 'A_NEGATIVE', 'B_NEGATIVE', 'AB_NEGATIVE'];
        for (const don of donors) {
          const donRh = don.includes('POSITIVE') ? 'POSITIVE' : 'NEGATIVE';
          expect(checkComponentCompatibility('PLASMA', don, donRh, 'O_POSITIVE', 'POSITIVE').compatible).toBe(true);
        }
      });

      it('rejects plasma containing antibodies against recipient RBC antigens', () => {
        // A plasma (contains anti-B) to B recipient -> INCOMPATIBLE
        expect(checkComponentCompatibility('PLASMA', 'A_POSITIVE', 'POSITIVE', 'B_POSITIVE', 'POSITIVE').compatible).toBe(false);
        // B plasma (contains anti-A) to A recipient -> INCOMPATIBLE
        expect(checkComponentCompatibility('PLASMA', 'B_POSITIVE', 'POSITIVE', 'A_POSITIVE', 'POSITIVE').compatible).toBe(false);
        // O plasma (contains anti-A and anti-B) to AB recipient -> INCOMPATIBLE
        expect(checkComponentCompatibility('PLASMA', 'O_POSITIVE', 'POSITIVE', 'AB_POSITIVE', 'POSITIVE').compatible).toBe(false);
      });
    });

    describe('1.3 Platelet Compatibility', () => {
      it('ABO identical platelets are always compatible', () => {
        const types = ['A_POSITIVE', 'A_NEGATIVE', 'B_POSITIVE', 'B_NEGATIVE', 'AB_POSITIVE', 'AB_NEGATIVE', 'O_POSITIVE', 'O_NEGATIVE'];
        for (const t of types) {
          const rh = t.includes('POSITIVE') ? 'POSITIVE' : 'NEGATIVE';
          expect(checkComponentCompatibility('PLATELETS', t, rh, t, rh).compatible).toBe(true);
        }
      });

      it('AB-negative platelets are compatible with all recipients', () => {
        const recipients = ['A_POSITIVE', 'B_POSITIVE', 'AB_POSITIVE', 'O_POSITIVE'];
        for (const rec of recipients) {
          expect(checkComponentCompatibility('PLATELETS', 'AB_NEGATIVE', 'NEGATIVE', rec, 'POSITIVE').compatible).toBe(true);
        }
      });

      it('rejects Rh-positive platelets to Rh-negative recipient due to trace RBC contamination', () => {
        const res = checkComponentCompatibility('PLATELETS', 'AB_POSITIVE', 'POSITIVE', 'A_NEGATIVE', 'NEGATIVE');
        expect(res.compatible).toBe(false);
        expect(res.reason).toMatch(/Platelet Rh\(D\) incompatibility/i);
      });
    });

    describe('1.4 Whole Blood Compatibility', () => {
      it('requires exact ABO and Rh match between donor and recipient', () => {
        // Identical match is compatible
        expect(checkComponentCompatibility('WHOLE_BLOOD', 'A_POSITIVE', 'POSITIVE', 'A_POSITIVE', 'POSITIVE').compatible).toBe(true);
        // O to A whole blood is rejected due to plasma anti-A in whole blood
        expect(checkComponentCompatibility('WHOLE_BLOOD', 'O_POSITIVE', 'POSITIVE', 'A_POSITIVE', 'POSITIVE').compatible).toBe(false);
        // Rh mismatch rejected
        expect(checkComponentCompatibility('WHOLE_BLOOD', 'A_NEGATIVE', 'NEGATIVE', 'A_POSITIVE', 'POSITIVE').compatible).toBe(false);
      });
    });
  });

  // =========================================================================
  // 2. DONOR ELIGIBILITY AUDIT TESTS
  // =========================================================================
  describe('2. Indian Donor Eligibility Rules (DGHS / NBTC Standards)', () => {
    it('underage donor (< 18 years) is ineligible', async () => {
      const seventeenYearsAgo = new Date();
      seventeenYearsAgo.setFullYear(seventeenYearsAgo.getFullYear() - 17);

      const donor = {
        _id: new mongoose.Types.ObjectId(),
        dateOfBirth: seventeenYearsAgo,
        gender: 'MALE',
        totalDonations: 0,
        donorStatus: 'ACTIVE'
      };

      const result = await evaluateDonorEligibility(donor);
      expect(result.eligible).toBe(false);
      expect(result.status).toBe('UNDERAGE');
      expect(result.reasonCode).toBe('AGE_BELOW_MINIMUM');
    });

    it('first-time donor exceeding 60 years is ineligible', async () => {
      const sixtyOneYearsAgo = new Date();
      sixtyOneYearsAgo.setFullYear(sixtyOneYearsAgo.getFullYear() - 61);

      const donor = {
        _id: new mongoose.Types.ObjectId(),
        dateOfBirth: sixtyOneYearsAgo,
        gender: 'MALE',
        totalDonations: 0, // First time
        donorStatus: 'ACTIVE'
      };

      const result = await evaluateDonorEligibility(donor);
      expect(result.eligible).toBe(false);
      expect(result.status).toBe('EXCEEDS_FIRST_TIME_AGE');
      expect(result.reasonCode).toBe('AGE_EXCEEDS_FIRST_TIME_LIMIT');
    });

    it('repeat donor aged 62 is eligible under repeat upper ceiling (<= 65)', async () => {
      const sixtyTwoYearsAgo = new Date();
      sixtyTwoYearsAgo.setFullYear(sixtyTwoYearsAgo.getFullYear() - 62);

      const donor = {
        _id: new mongoose.Types.ObjectId(),
        dateOfBirth: sixtyTwoYearsAgo,
        gender: 'MALE',
        totalDonations: 4, // Repeat donor
        donorStatus: 'ACTIVE'
      };

      const result = await evaluateDonorEligibility(donor);
      expect(result.eligible).toBe(true);
      expect(result.status).toBe('ELIGIBLE');
      expect(result.reason).toMatch(/Medical Officer clinical screening/i);
    });

    it('repeat donor exceeding 65 years is ineligible', async () => {
      const sixtySixYearsAgo = new Date();
      sixtySixYearsAgo.setFullYear(sixtySixYearsAgo.getFullYear() - 66);

      const donor = {
        _id: new mongoose.Types.ObjectId(),
        dateOfBirth: sixtySixYearsAgo,
        gender: 'MALE',
        totalDonations: 5,
        donorStatus: 'ACTIVE'
      };

      const result = await evaluateDonorEligibility(donor);
      expect(result.eligible).toBe(false);
      expect(result.status).toBe('EXCEEDS_REPEAT_AGE');
      expect(result.reasonCode).toBe('AGE_EXCEEDS_REPEAT_LIMIT');
    });

    it('enforces minimum hemoglobin 12.5 g/dL in clinical screening decision', async () => {
      const appt = await Appointment.create({
        appointmentCode: `APT-HB-${Date.now().toString().slice(-4)}`,
        donorId: new mongoose.Types.ObjectId(),
        bloodBankId: bloodBank._id,
        branchId: branch._id,
        appointmentDate: new Date(),
        appointmentType: 'WHOLE_BLOOD',
        status: 'CHECKED_IN'
      });

      const screening = await DonorScreening.create({
        screeningCode: 'SCR-TEST-HB-01',
        donorId: appt.donorId,
        appointmentId: appt._id,
        conductedBy: staffUser._id,
        vitals: { hemoglobin: 11.8, weight: 60 } // Hb < 12.5
      });

      await expect(
        recordDecision(screening._id, { screeningOutcome: 'ELIGIBLE' }, staffUser._id)
      ).rejects.toThrow(/Hemoglobin.*below the minimum mandatory threshold of 12.5 g\/dL/i);
    });

    it('enforces minimum weight 45 kg in clinical screening decision', async () => {
      const appt = await Appointment.create({
        appointmentCode: `APT-HB-${Date.now().toString().slice(-4)}`,
        donorId: new mongoose.Types.ObjectId(),
        bloodBankId: bloodBank._id,
        branchId: branch._id,
        appointmentDate: new Date(),
        appointmentType: 'WHOLE_BLOOD',
        status: 'CHECKED_IN'
      });

      const screening = await DonorScreening.create({
        screeningCode: 'SCR-TEST-WT-01',
        donorId: appt.donorId,
        appointmentId: appt._id,
        conductedBy: staffUser._id,
        vitals: { hemoglobin: 13.5, weight: 42 } // Weight < 45 kg
      });

      await expect(
        recordDecision(screening._id, { screeningOutcome: 'ELIGIBLE' }, staffUser._id)
      ).rejects.toThrow(/Donor weight.*below the mandatory minimum of 45 kg/i);
    });

    it('calculates 90-day interval for male whole blood donation', async () => {
      const donorUser = await User.create({
        firstName: 'Amit', lastName: 'Kumar', email: `male.donor.${Date.now()}@test.com`,
        phone: '+919911223344', passwordHash: 'hash', role: 'DONOR', status: 'ACTIVE'
      });
      const maleDonor = await Donor.create({
        userId: donorUser._id,
        donorCode: `DON-M-${Date.now().toString().slice(-4)}`,
        dateOfBirth: new Date('1995-01-01'),
        gender: 'MALE',
        bloodGroup: 'O_POSITIVE',
        rhFactor: 'POSITIVE',
        city: 'Bengaluru', state: 'Karnataka', postalCode: '560001',
        donorConsent: true, privacyConsent: true
      });

      const appt = await Appointment.create({
        appointmentCode: `APT-M-${Date.now().toString().slice(-4)}`,
        donorId: maleDonor._id,
        bloodBankId: bloodBank._id,
        branchId: branch._id,
        appointmentDate: new Date(),
        appointmentType: 'WHOLE_BLOOD',
        status: 'CHECKED_IN'
      });

      const donation = await Donation.create({
        donationCode: `DN-M-${Date.now().toString().slice(-4)}`,
        donorId: maleDonor._id,
        bloodBankId: bloodBank._id,
        branchId: branch._id,
        appointmentId: appt._id,
        donationType: 'WHOLE_BLOOD',
        donationDate: new Date(),
        eligibilityStatus: 'ELIGIBLE',
        collectionStatus: 'CHECKED_IN',
        donorWeight: 65,
        targetVolume: 450
      });

      const endTime = new Date();
      await completeCollection(donation._id, {
        collectionVolume: 450,
        collectionEndTime: endTime.toISOString(),
        staffNotes: 'Normal collection'
      }, staffUser._id);

      const updatedDonor = await Donor.findById(maleDonor._id);
      const diffDays = Math.round((updatedDonor.nextEligibleDate - endTime) / (1000 * 60 * 60 * 24));
      expect(diffDays).toBe(90);
    });

    it('calculates 120-day interval for female whole blood donation', async () => {
      const donorUser = await User.create({
        firstName: 'Ananya', lastName: 'Sen', email: `female.donor.${Date.now()}@test.com`,
        phone: '+919911223355', passwordHash: 'hash', role: 'DONOR', status: 'ACTIVE'
      });
      const femaleDonor = await Donor.create({
        userId: donorUser._id,
        donorCode: `DON-F-${Date.now().toString().slice(-4)}`,
        dateOfBirth: new Date('1996-01-01'),
        gender: 'FEMALE',
        bloodGroup: 'A_POSITIVE',
        rhFactor: 'POSITIVE',
        city: 'Bengaluru', state: 'Karnataka', postalCode: '560001',
        donorConsent: true, privacyConsent: true
      });

      const appt = await Appointment.create({
        appointmentCode: `APT-F-${Date.now().toString().slice(-4)}`,
        donorId: femaleDonor._id,
        bloodBankId: bloodBank._id,
        branchId: branch._id,
        appointmentDate: new Date(),
        appointmentType: 'WHOLE_BLOOD',
        status: 'CHECKED_IN'
      });

      const donation = await Donation.create({
        donationCode: `DN-F-${Date.now().toString().slice(-4)}`,
        donorId: femaleDonor._id,
        bloodBankId: bloodBank._id,
        branchId: branch._id,
        appointmentId: appt._id,
        donationType: 'WHOLE_BLOOD',
        donationDate: new Date(),
        eligibilityStatus: 'ELIGIBLE',
        collectionStatus: 'CHECKED_IN',
        donorWeight: 60,
        targetVolume: 450
      });

      const endTime = new Date();
      await completeCollection(donation._id, {
        collectionVolume: 450,
        collectionEndTime: endTime.toISOString(),
        staffNotes: 'Normal collection'
      }, staffUser._id);

      const updatedDonor = await Donor.findById(femaleDonor._id);
      const diffDays = Math.round((updatedDonor.nextEligibleDate - endTime) / (1000 * 60 * 60 * 24));
      expect(diffDays).toBe(120);
    });
  });

  // =========================================================================
  // 3. RESERVATION RELEASE SAFETY AUDIT TESTS
  // =========================================================================
  describe('3. Reservation Release & Cancellation Safety', () => {
    it('released unit does NOT return to AVAILABLE if shelf-life has expired', async () => {
      // Create request
      const req = await BloodRequest.create({
        requestCode: `REQ-EXP-${Date.now().toString().slice(-4)}`,
        hospitalId: hospitalUser._id,
        patientId: testPatient._id,
        requestedBy: hospitalUser._id,
        requiredBy: new Date(Date.now() + 24 * 60 * 60 * 1000),
        bloodBankId: bloodBank._id,
        branchId: branch._id,
        bloodGroup: 'A_POSITIVE',
        rhFactor: 'POSITIVE',
        componentType: 'PRBC',
        unitsRequested: 1,
        urgency: 'ROUTINE',
        status: 'PENDING'
      });

      // Expired component in RESERVED status
      const expiredComp = await BloodComponent.create({
        componentCode: `CMP-EXP-${Date.now().toString().slice(-4)}`,
        parentUnitId: new mongoose.Types.ObjectId(),
        donationId: new mongoose.Types.ObjectId(),
        donorId: new mongoose.Types.ObjectId(),
        bloodBankId: bloodBank._id,
        branchId: branch._id,
        componentType: 'PRBC',
        bloodGroup: 'A_POSITIVE',
        rhFactor: 'POSITIVE',
        preparationDate: new Date(Date.now() - 45 * 24 * 60 * 60 * 1000),
        expiryDate: new Date(Date.now() - 2 * 24 * 60 * 60 * 1000), // Expired 2 days ago
        volume: 250,
        status: BLOOD_UNIT_STATUS.RESERVED
      });

      const reservation = await BloodReservation.create({
        reservationCode: `RES-EXP-${Date.now().toString().slice(-4)}`,
        bloodRequestId: req._id,
        hospitalId: hospitalUser._id,
        patientId: testPatient._id,
        componentId: expiredComp._id,
        reservedBy: staffUser._id,
        expiresAt: new Date(Date.now() + 24 * 60 * 60 * 1000),
        status: RESERVATION_STATUS.ACTIVE
      });

      // Release reservation
      await releaseReservation(reservation._id, staffUser._id, 'Routine surgical release');

      const releasedComp = await BloodComponent.findById(expiredComp._id);
      expect(releasedComp.status).not.toBe(BLOOD_UNIT_STATUS.AVAILABLE);
      expect(releasedComp.status).toBe(BLOOD_UNIT_STATUS.EXPIRED);
    });

    it('cancelling blood request releases unit to EXPIRED instead of AVAILABLE if expired', async () => {
      const req = await BloodRequest.create({
        requestCode: `REQ-CNC-${Date.now().toString().slice(-4)}`,
        hospitalId: hospitalUser._id,
        patientId: testPatient._id,
        requestedBy: hospitalUser._id,
        requiredBy: new Date(Date.now() + 24 * 60 * 60 * 1000),
        bloodBankId: bloodBank._id,
        branchId: branch._id,
        bloodGroup: 'A_POSITIVE',
        rhFactor: 'POSITIVE',
        componentType: 'PRBC',
        unitsRequested: 1,
        reservedUnits: 1,
        urgency: 'ROUTINE',
        status: 'APPROVED'
      });

      const expiredComp = await BloodComponent.create({
        componentCode: `CMP-CNC-${Date.now().toString().slice(-4)}`,
        parentUnitId: new mongoose.Types.ObjectId(),
        donationId: new mongoose.Types.ObjectId(),
        donorId: new mongoose.Types.ObjectId(),
        bloodBankId: bloodBank._id,
        branchId: branch._id,
        componentType: 'PRBC',
        bloodGroup: 'A_POSITIVE',
        rhFactor: 'POSITIVE',
        preparationDate: new Date(Date.now() - 40 * 24 * 60 * 60 * 1000),
        expiryDate: new Date(Date.now() - 1000), // Expired 1 second ago
        volume: 250,
        status: BLOOD_UNIT_STATUS.RESERVED
      });

      await BloodReservation.create({
        reservationCode: `RES-CNC-${Date.now().toString().slice(-4)}`,
        bloodRequestId: req._id,
        hospitalId: hospitalUser._id,
        patientId: testPatient._id,
        componentId: expiredComp._id,
        reservedBy: staffUser._id,
        expiresAt: new Date(Date.now() + 24 * 60 * 60 * 1000),
        status: RESERVATION_STATUS.ACTIVE
      });

      await cancelRequest(req._id, hospitalUser._id, staffUser._id, { role: 'HOSPITAL', sub: hospitalUser._id });

      const updatedComp = await BloodComponent.findById(expiredComp._id);
      expect(updatedComp.status).not.toBe(BLOOD_UNIT_STATUS.AVAILABLE);
      expect(updatedComp.status).toBe(BLOOD_UNIT_STATUS.EXPIRED);
    });

    it('released unit with quality failure transitions to REJECTED instead of AVAILABLE', async () => {
      const req = await BloodRequest.create({
        requestCode: `REQ-QFL-${Date.now().toString().slice(-4)}`,
        hospitalId: hospitalUser._id,
        patientId: testPatient._id,
        requestedBy: hospitalUser._id,
        requiredBy: new Date(Date.now() + 24 * 60 * 60 * 1000),
        bloodBankId: bloodBank._id,
        branchId: branch._id,
        bloodGroup: 'A_POSITIVE',
        rhFactor: 'POSITIVE',
        componentType: 'PRBC',
        unitsRequested: 1,
        urgency: 'ROUTINE',
        status: 'PENDING'
      });

      const failedComp = await BloodComponent.create({
        componentCode: `CMP-QFL-${Date.now().toString().slice(-4)}`,
        parentUnitId: new mongoose.Types.ObjectId(),
        donationId: new mongoose.Types.ObjectId(),
        donorId: new mongoose.Types.ObjectId(),
        bloodBankId: bloodBank._id,
        branchId: branch._id,
        componentType: 'PRBC',
        bloodGroup: 'A_POSITIVE',
        rhFactor: 'POSITIVE',
        preparationDate: new Date(),
        expiryDate: new Date(Date.now() + 30 * 24 * 60 * 60 * 1000), // valid shelf life
        volume: 250,
        qualityStatus: QUALITY_STATUS.FAILED, // failed quality check
        status: BLOOD_UNIT_STATUS.RESERVED
      });

      const resv = await BloodReservation.create({
        reservationCode: `RES-QFL-${Date.now().toString().slice(-4)}`,
        bloodRequestId: req._id,
        hospitalId: hospitalUser._id,
        patientId: testPatient._id,
        componentId: failedComp._id,
        reservedBy: staffUser._id,
        expiresAt: new Date(Date.now() + 24 * 60 * 60 * 1000),
        status: RESERVATION_STATUS.ACTIVE
      });

      await releaseReservation(resv._id, staffUser._id, 'Clinical release');

      const updatedComp = await BloodComponent.findById(failedComp._id);
      expect(updatedComp.status).not.toBe(BLOOD_UNIT_STATUS.AVAILABLE);
      expect(updatedComp.status).toBe(BLOOD_UNIT_STATUS.REJECTED);
    });

    it('healthy non-expired unit transitions safely back to AVAILABLE', async () => {
      const req = await BloodRequest.create({
        requestCode: `REQ-HLT-${Date.now().toString().slice(-4)}`,
        hospitalId: hospitalUser._id,
        patientId: testPatient._id,
        requestedBy: hospitalUser._id,
        requiredBy: new Date(Date.now() + 24 * 60 * 60 * 1000),
        bloodBankId: bloodBank._id,
        branchId: branch._id,
        bloodGroup: 'A_POSITIVE',
        rhFactor: 'POSITIVE',
        componentType: 'PRBC',
        unitsRequested: 1,
        urgency: 'ROUTINE',
        status: 'PENDING'
      });

      const healthyComp = await BloodComponent.create({
        componentCode: `CMP-HLT-${Date.now().toString().slice(-4)}`,
        parentUnitId: new mongoose.Types.ObjectId(),
        donationId: new mongoose.Types.ObjectId(),
        donorId: new mongoose.Types.ObjectId(),
        bloodBankId: bloodBank._id,
        branchId: branch._id,
        componentType: 'PRBC',
        bloodGroup: 'A_POSITIVE',
        rhFactor: 'POSITIVE',
        preparationDate: new Date(),
        expiryDate: new Date(Date.now() + 35 * 24 * 60 * 60 * 1000),
        volume: 250,
        qualityStatus: QUALITY_STATUS.PASSED,
        status: BLOOD_UNIT_STATUS.RESERVED
      });

      const resv = await BloodReservation.create({
        reservationCode: `RES-HLT-${Date.now().toString().slice(-4)}`,
        bloodRequestId: req._id,
        hospitalId: hospitalUser._id,
        patientId: testPatient._id,
        componentId: healthyComp._id,
        reservedBy: staffUser._id,
        expiresAt: new Date(Date.now() + 24 * 60 * 60 * 1000),
        status: RESERVATION_STATUS.ACTIVE
      });

      await releaseReservation(resv._id, staffUser._id, 'Surgery cancelled');

      const updatedComp = await BloodComponent.findById(healthyComp._id);
      expect(updatedComp.status).toBe(BLOOD_UNIT_STATUS.AVAILABLE);

      // Verify audit and inventory transactions created
      const tx = await InventoryTransaction.findOne({ referenceId: resv._id, componentId: healthyComp._id });
      expect(tx).not.toBeNull();
      expect(tx.transactionType).toBe('RELEASED');
    });
  });

  // =========================================================================
  // 4. TEST DATA ISOLATION AUDIT
  // =========================================================================
  describe('4. Test Data Isolation Inspection', () => {
    it('verifies development seed script has production guard and excludes E2E fixtures', () => {
      const fs = require('fs');
      const path = require('path');
      const seedCode = fs.readFileSync(path.join(__dirname, '../src/scripts/seed.js'), 'utf8');

      // Must have production check
      expect(seedCode).toMatch(/process\.env\.NODE_ENV === 'production'/);
      expect(seedCode).toMatch(/Refusing to execute (?:development )?seed script in production environment/);

      // Must not contain E2E fixtures
      expect(seedCode).not.toMatch(/E2E Admin/);
      expect(seedCode).not.toMatch(/E2E Hospital/);
      expect(seedCode).not.toMatch(/e2e_admin@example\.com/);
    });
  });
});
