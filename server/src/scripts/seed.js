/**
 * BloodCare - Standardized Development & Demonstration Seed Script
 *
 * Maintains up to FIVE designated accounts (idempotent find-or-create):
 *   1. SUPER_ADMIN      – admin@example.com     (private master admin; requires explicit SEED_ADMIN_PASSWORD)
 *   2. BLOOD_BANK_ADMIN – bloodbank@example.com (demo; assigned to one blood bank/branch)
 *   3. STAFF            – staff@example.com     (demo; assigned to the same blood bank/branch)
 *   4. HOSPITAL         – hospital@example.com  (demo; linked to one Hospital document)
 *   5. DONOR            – donor@example.com     (demo; linked to one Donor document)
 *
 * Environment variables (never commit real values to Git):
 * - SEED_ADMIN_PASSWORD             (REQUIRED to create a new private SUPER_ADMIN; never shared with demo accounts)
 * - SEED_DEMO_PASSWORD              (fallback for non-admin demo accounts only, if role-specific vars are unset)
 * - SEED_BLOOD_BANK_ADMIN_PASSWORD  (optional override for bloodbank@example.com)
 * - SEED_STAFF_PASSWORD             (optional override for staff@example.com)
 * - SEED_HOSPITAL_PASSWORD          (optional override for hospital@example.com)
 * - SEED_DONOR_PASSWORD             (optional override for donor@example.com)
 *
 * Guarantees:
 * - Hard-blocked when NODE_ENV === 'production'
 * - Contains NO hardcoded default passwords
 * - Never deletes existing or manually registered users
 * - Never overwrites existing SUPER_ADMIN (or any existing user) password/profile
 * - Reports role mismatches on designated emails without modifying those accounts
 * - Safe to run repeatedly without creating duplicates
 * - Never prints plaintext passwords or secrets to console output
 */

const bcrypt = require('bcrypt');
const path = require('path');
require('dotenv').config({ path: path.join(__dirname, '../../.env') });
const { connectDatabase, disconnectDatabase } = require('../config/database');

const {
  User,
  BloodBank,
  BloodBankBranch,
  Staff,
  Donor,
  Hospital,
  Achievement,
  Patient,
  Donation,
  BloodUnit,
  BloodComponent,
  BloodRequest,
  Appointment
} = require('../models');

const {
  USER_ROLES,
  USER_STATUS,
  DONOR_STATUS,
  BLOOD_GROUPS,
  DONOR_AVAILABILITY,
  DONATION_TYPES,
  ELIGIBILITY_STATUS,
  COLLECTION_STATUS,
  BLOOD_UNIT_STATUS,
  QUALITY_STATUS
} = require('../constants');

const DESIGNATED_DEMO_ACCOUNTS = [
  { email: 'admin@example.com', expectedRole: USER_ROLES.SUPER_ADMIN },
  { email: 'bloodbank@example.com', expectedRole: USER_ROLES.BLOOD_BANK_ADMIN },
  { email: 'staff@example.com', expectedRole: USER_ROLES.STAFF },
  { email: 'hospital@example.com', expectedRole: USER_ROLES.HOSPITAL },
  { email: 'donor@example.com', expectedRole: USER_ROLES.DONOR }
];

const getNonEmptyEnv = (name) => {
  const val = process.env[name];
  if (typeof val !== 'string') return null;
  const trimmed = val.trim();
  return trimmed.length > 0 ? trimmed : null;
};

const getDemoPasswordHash = async (envVarName, salt) => {
  const password = getNonEmptyEnv(envVarName) || getNonEmptyEnv('SEED_DEMO_PASSWORD');
  if (!password) return null;
  return bcrypt.hash(password, salt);
};

const findOrCreateUser = async ({ email, expectedRole, createData, missingPasswordWarning }) => {
  const normalizedEmail = email.toLowerCase().trim();
  const existing = await User.findOne({ email: normalizedEmail });
  if (existing) {
    const roleMismatch = Boolean(expectedRole && existing.role !== expectedRole);
    if (roleMismatch) {
      console.warn(
        `[ROLE MISMATCH] ${normalizedEmail}: expected ${expectedRole}, found ${existing.role}. Existing account preserved without modification.`
      );
    }
    return { user: existing, created: false, skipped: false, roleMismatch };
  }
  if (!createData.passwordHash) {
    console.warn(missingPasswordWarning);
    return { user: null, created: false, skipped: true, roleMismatch: false };
  }
  const user = await User.create({ ...createData, email: normalizedEmail });
  return { user, created: true, skipped: false, roleMismatch: false };
};

const runSeedData = async () => {
  const roleMismatches = [];
  const skippedAccounts = [];

  // Keep private SUPER_ADMIN credentials strictly separate from demo credentials.
  // Existing user passwords are NEVER overwritten.
  const salt = await bcrypt.genSalt(10);
  const adminPassword = getNonEmptyEnv('SEED_ADMIN_PASSWORD');
  const adminPasswordHash = adminPassword ? await bcrypt.hash(adminPassword, salt) : null;

  const bbAdminPasswordHash = await getDemoPasswordHash('SEED_BLOOD_BANK_ADMIN_PASSWORD', salt);
  const staffPasswordHash = await getDemoPasswordHash('SEED_STAFF_PASSWORD', salt);
  const hospPasswordHash = await getDemoPasswordHash('SEED_HOSPITAL_PASSWORD', salt);
  const donorPasswordHash = await getDemoPasswordHash('SEED_DONOR_PASSWORD', salt);

  // 1. Designated private SUPER_ADMIN (requires explicit SEED_ADMIN_PASSWORD if not already present)
  const {
    user: superAdmin,
    created: superAdminCreated,
    skipped: superAdminSkipped,
    roleMismatch: superAdminMismatch
  } = await findOrCreateUser({
    email: 'admin@example.com',
    expectedRole: USER_ROLES.SUPER_ADMIN,
    missingPasswordWarning:
      '[SKIPPED] Private SUPER_ADMIN (admin@example.com) was not created because SEED_ADMIN_PASSWORD is not configured.',
    createData: {
      firstName: 'System',
      lastName: 'Admin',
      phone: '+91 98765 00000',
      passwordHash: adminPasswordHash,
      role: USER_ROLES.SUPER_ADMIN,
      status: USER_STATUS.ACTIVE,
      emailVerified: true
    }
  });
  if (superAdminMismatch) {
    roleMismatches.push({ email: 'admin@example.com', expected: USER_ROLES.SUPER_ADMIN, actual: superAdmin.role });
  }
  if (superAdminSkipped) {
    skippedAccounts.push('admin@example.com');
  } else {
    console.log(superAdminCreated
      ? 'Created SUPER_ADMIN: admin@example.com (configured via SEED_ADMIN_PASSWORD)'
      : 'Preserved existing SUPER_ADMIN: admin@example.com (password & profile untouched)');
  }

  // 2. Ensure single primary demo Blood Bank & Main Branch exist (idempotent & deterministic)
  let primaryBloodBank = await BloodBank.findOne({ registrationNumber: 'BB-GGM-2026-001' });
  if (!primaryBloodBank) {
    primaryBloodBank = await BloodBank.findOne({ name: 'Central City Blood Bank' });
  }
  if (!primaryBloodBank) {
    primaryBloodBank = await BloodBank.create({
      name: 'Central City Blood Bank',
      registrationNumber: 'BB-GGM-2026-001',
      licenseNumber: 'LIC-HR-BB-0412',
      address: 'Sector 14, Old Delhi Road',
      city: 'Gurugram',
      state: 'Haryana',
      country: 'India',
      postalCode: '122001',
      latitude: 28.4595,
      longitude: 77.0266,
      contactPhone: '+91 124 456 7890',
      contactEmail: 'bloodbank@example.com',
      ...(superAdmin && !superAdminMismatch ? { createdBy: superAdmin._id } : {})
    });
  }

  let primaryBranch = await BloodBankBranch.findOne({
    bloodBankId: primaryBloodBank._id,
    branchCode: 'CC-B-01'
  });
  if (!primaryBranch) {
    primaryBranch = await BloodBankBranch.create({
      bloodBankId: primaryBloodBank._id,
      name: 'Central City Main Branch',
      branchCode: 'CC-B-01',
      address: 'Sector 14, Old Delhi Road',
      city: 'Gurugram',
      state: 'Haryana',
      country: 'India',
      postalCode: '122001',
      latitude: 28.4595,
      longitude: 77.0266
    });
  }

  // 3. Designated BLOOD_BANK_ADMIN demo account (assigned strictly to the single primary blood bank)
  const {
    user: bbAdminUser,
    created: bbAdminCreated,
    skipped: bbAdminSkipped,
    roleMismatch: bbAdminMismatch
  } = await findOrCreateUser({
    email: 'bloodbank@example.com',
    expectedRole: USER_ROLES.BLOOD_BANK_ADMIN,
    missingPasswordWarning:
      '[SKIPPED] Demo BLOOD_BANK_ADMIN (bloodbank@example.com) was not created because SEED_BLOOD_BANK_ADMIN_PASSWORD / SEED_DEMO_PASSWORD is not configured.',
    createData: {
      firstName: 'Karan',
      lastName: 'Mehta',
      phone: '+91 98444 55667',
      passwordHash: bbAdminPasswordHash,
      role: USER_ROLES.BLOOD_BANK_ADMIN,
      status: USER_STATUS.ACTIVE,
      emailVerified: true,
      bloodBankId: primaryBloodBank._id,
      branchId: primaryBranch._id
    }
  });
  if (bbAdminMismatch) {
    roleMismatches.push({ email: 'bloodbank@example.com', expected: USER_ROLES.BLOOD_BANK_ADMIN, actual: bbAdminUser.role });
  } else if (bbAdminSkipped) {
    skippedAccounts.push('bloodbank@example.com');
  } else {
    const existingBbAdminStaff = await Staff.findOne({ userId: bbAdminUser._id });
    if (!existingBbAdminStaff) {
      await Staff.create({
        userId: bbAdminUser._id,
        employeeId: 'EMP-BBADMIN-001',
        bloodBankId: primaryBloodBank._id,
        branchId: primaryBranch._id,
        designation: 'Blood Bank Administrator',
        department: 'Management'
      });
    }
    console.log(bbAdminCreated
      ? `Created BLOOD_BANK_ADMIN: bloodbank@example.com (assigned to ${primaryBloodBank.name})`
      : 'Preserved existing BLOOD_BANK_ADMIN: bloodbank@example.com');
  }

  // 4. Designated STAFF demo account (assigned strictly to the same blood bank & main branch)
  const {
    user: staffUser,
    created: staffCreated,
    skipped: staffSkipped,
    roleMismatch: staffMismatch
  } = await findOrCreateUser({
    email: 'staff@example.com',
    expectedRole: USER_ROLES.STAFF,
    missingPasswordWarning:
      '[SKIPPED] Demo STAFF (staff@example.com) was not created because SEED_STAFF_PASSWORD / SEED_DEMO_PASSWORD is not configured.',
    createData: {
      firstName: 'Amit',
      lastName: 'Patel',
      phone: '+91 98111 22334',
      passwordHash: staffPasswordHash,
      role: USER_ROLES.STAFF,
      status: USER_STATUS.ACTIVE,
      emailVerified: true,
      bloodBankId: primaryBloodBank._id,
      branchId: primaryBranch._id
    }
  });
  if (staffMismatch) {
    roleMismatches.push({ email: 'staff@example.com', expected: USER_ROLES.STAFF, actual: staffUser.role });
  } else if (staffSkipped) {
    skippedAccounts.push('staff@example.com');
  } else {
    const existingStaffDoc = await Staff.findOne({ userId: staffUser._id });
    if (!existingStaffDoc) {
      await Staff.create({
        userId: staffUser._id,
        employeeId: 'EMP-STAFF-001',
        bloodBankId: primaryBloodBank._id,
        branchId: primaryBranch._id,
        designation: 'Staff Phlebotomist',
        department: 'Collection'
      });
    }
    console.log(staffCreated
      ? `Created STAFF: staff@example.com (assigned to ${primaryBloodBank.name})`
      : 'Preserved existing STAFF: staff@example.com');
  }

  // 5. Designated HOSPITAL demo account (stable lookup by hospitalCode or linked userId)
  const {
    user: hospitalUser,
    created: hospitalCreated,
    skipped: hospitalSkipped,
    roleMismatch: hospitalMismatch
  } = await findOrCreateUser({
    email: 'hospital@example.com',
    expectedRole: USER_ROLES.HOSPITAL,
    missingPasswordWarning:
      '[SKIPPED] Demo HOSPITAL (hospital@example.com) was not created because SEED_HOSPITAL_PASSWORD / SEED_DEMO_PASSWORD is not configured.',
    createData: {
      firstName: 'General',
      lastName: 'Hospital',
      phone: '+91 98555 66778',
      passwordHash: hospPasswordHash,
      role: USER_ROLES.HOSPITAL,
      status: USER_STATUS.ACTIVE,
      emailVerified: true
    }
  });

  let primaryHospital = null;
  if (hospitalMismatch) {
    roleMismatches.push({ email: 'hospital@example.com', expected: USER_ROLES.HOSPITAL, actual: hospitalUser.role });
    primaryHospital = await Hospital.findOne({ hospitalCode: 'HOSP-GGM-001' });
  } else if (hospitalSkipped) {
    skippedAccounts.push('hospital@example.com');
    primaryHospital = await Hospital.findOne({ hospitalCode: 'HOSP-GGM-001' });
  } else {
    primaryHospital = await Hospital.findOne({
      $or: [{ hospitalCode: 'HOSP-GGM-001' }, { userId: hospitalUser._id }]
    });
    if (!primaryHospital) {
      primaryHospital = await Hospital.create({
        userId: hospitalUser._id,
        bloodBankId: primaryBloodBank._id,
        hospitalCode: 'HOSP-GGM-001',
        legalName: 'Central General Hospital',
        registrationNumber: 'HREG-HR-2026-441',
        address: 'Sector 44, Institutional Area',
        city: 'Gurugram',
        state: 'Haryana',
        country: 'India',
        postalCode: '122003',
        latitude: 28.4485,
        longitude: 77.0707,
        phone: '+91 124 499 1100',
        email: 'hospital@example.com'
      });
    }
    console.log(hospitalCreated
      ? 'Created HOSPITAL: hospital@example.com'
      : 'Preserved existing HOSPITAL: hospital@example.com');
  }

  // 6. Designated DONOR demo account
  const {
    user: donorUser,
    created: donorCreated,
    skipped: donorSkipped,
    roleMismatch: donorMismatch
  } = await findOrCreateUser({
    email: 'donor@example.com',
    expectedRole: USER_ROLES.DONOR,
    missingPasswordWarning:
      '[SKIPPED] Demo DONOR (donor@example.com) was not created because SEED_DONOR_PASSWORD / SEED_DEMO_PASSWORD is not configured.',
    createData: {
      firstName: 'Rahul',
      lastName: 'Sharma',
      phone: '+91 98765 11111',
      passwordHash: donorPasswordHash,
      role: USER_ROLES.DONOR,
      status: USER_STATUS.ACTIVE,
      emailVerified: true
    }
  });

  let primaryDonor = null;
  if (donorMismatch) {
    roleMismatches.push({ email: 'donor@example.com', expected: USER_ROLES.DONOR, actual: donorUser.role });
  } else if (donorSkipped) {
    skippedAccounts.push('donor@example.com');
  } else {
    primaryDonor = await Donor.findOne({ userId: donorUser._id });
    if (!primaryDonor) {
      primaryDonor = await Donor.create({
        userId: donorUser._id,
        donorCode: 'DON-DEMO-001',
        dateOfBirth: new Date('1994-05-12'),
        gender: 'MALE',
        bloodGroup: BLOOD_GROUPS.O_POSITIVE,
        rhFactor: 'POSITIVE',
        city: 'Gurugram',
        state: 'Haryana',
        country: 'India',
        postalCode: '122001',
        latitude: 28.4595,
        longitude: 77.0266,
        donorStatus: DONOR_STATUS.ACTIVE,
        availabilityStatus: DONOR_AVAILABILITY.AVAILABLE,
        emergencyAvailability: true,
        bloodGroupVerified: true,
        totalDonations: 6,
        donorConsent: true,
        privacyConsent: true
      });
    }
    console.log(donorCreated
      ? 'Created DONOR: donor@example.com'
      : 'Preserved existing DONOR: donor@example.com');
  }

  // 7. Seed Milestone Achievements (idempotent upsert)
  const achievements = [
    { code: 'FIRST_DONATION', name: 'First Milestone Blood Hero', description: 'Completed your first voluntary blood donation in the network', points: 50, requirementType: 'DONATION_COUNT', requirementValue: 1 },
    { code: 'BRONZE_HERO', name: 'Bronze LifeSaver', description: 'Achieved 3 voluntary donations saving multiple lives', points: 150, requirementType: 'DONATION_COUNT', requirementValue: 3 },
    { code: 'SILVER_HERO', name: 'Silver Guardian', description: 'Completed 5 voluntary blood donations', points: 300, requirementType: 'DONATION_COUNT', requirementValue: 5 },
    { code: 'EMERGENCY_CHAMPION', name: 'Emergency Ready Champion', description: 'Enrolled and stood available for urgent emergency calls', points: 100, requirementType: 'EMERGENCY_OPT_IN', requirementValue: 1 }
  ];
  for (const a of achievements) {
    await Achievement.findOneAndUpdate({ code: a.code }, a, { upsert: true, new: true });
  }

  // 8. Ensure minimal sample clinical records exist with valid referential integrity (idempotent)
  const now = new Date();
  let samplePatient = null;
  if (primaryHospital) {
    samplePatient = await Patient.findOne({ patientCode: 'PAT-DEL-041' });
    if (!samplePatient) {
      samplePatient = await Patient.create({
        patientCode: 'PAT-DEL-041',
        medicalRecordNumber: 'MRN-DEMO-7712',
        hospitalId: primaryHospital._id,
        firstName: 'Vikram',
        lastName: 'Rao',
        gender: 'MALE',
        dateOfBirth: new Date('1982-08-20'),
        bloodGroup: 'O_POSITIVE',
        rhFactor: 'POSITIVE',
        bloodGroupVerified: true,
        ward: 'ICU Bed 04',
        doctorName: 'Dr. Arjun Singh',
        doctorContact: '+91 98555 66778',
        diagnosis: 'Severe Traumatic Anemia'
      });
    }
  }

  if (primaryDonor) {
    // Create valid linked Donation -> BloodUnit -> BloodComponent chain
    let sampleDonation = await Donation.findOne({ donationCode: 'DON-DEMO-2026-0001' });
    if (!sampleDonation) {
      sampleDonation = await Donation.create({
        donationCode: 'DON-DEMO-2026-0001',
        donorId: primaryDonor._id,
        bloodBankId: primaryBloodBank._id,
        branchId: primaryBranch._id,
        donationType: DONATION_TYPES.WHOLE_BLOOD,
        donationDate: now,
        collectionVolume: 450,
        bloodGroup: BLOOD_GROUPS.O_POSITIVE,
        rhFactor: 'POSITIVE',
        eligibilityStatus: ELIGIBILITY_STATUS.ELIGIBLE,
        collectionStatus: COLLECTION_STATUS.COLLECTED,
        notes: 'Demonstration whole blood donation record'
      });
    }

    let sampleUnit = await BloodUnit.findOne({ unitCode: 'UNIT-DEMO-2026-0001' });
    if (!sampleUnit) {
      sampleUnit = await BloodUnit.create({
        unitCode: 'UNIT-DEMO-2026-0001',
        donationId: sampleDonation._id,
        donorId: primaryDonor._id,
        bloodBankId: primaryBloodBank._id,
        branchId: primaryBranch._id,
        bloodGroup: BLOOD_GROUPS.O_POSITIVE,
        rhFactor: 'POSITIVE',
        collectionDate: now,
        volume: 450,
        expiryDate: new Date(now.getTime() + 35 * 86400000),
        status: BLOOD_UNIT_STATUS.PROCESSED_INTO_COMPONENTS,
        qualityStatus: QUALITY_STATUS.PASSED,
        currentOwnerType: 'BLOOD_BANK',
        currentOwnerId: primaryBloodBank._id
      });
    }

    const existingComponent = await BloodComponent.findOne({ componentCode: 'PRBC-DEMO-2026-0001' });
    if (!existingComponent) {
      await BloodComponent.create({
        componentCode: 'PRBC-DEMO-2026-0001',
        parentUnitId: sampleUnit._id,
        donationId: sampleDonation._id,
        donorId: primaryDonor._id,
        bloodBankId: primaryBloodBank._id,
        branchId: primaryBranch._id,
        componentType: 'PRBC',
        bloodGroup: BLOOD_GROUPS.O_POSITIVE,
        rhFactor: 'POSITIVE',
        volume: 300,
        preparationDate: now,
        expiryDate: new Date(now.getTime() + 35 * 86400000),
        status: BLOOD_UNIT_STATUS.AVAILABLE,
        qualityStatus: QUALITY_STATUS.PASSED
      });
    }

    const existingAppointment = await Appointment.findOne({ appointmentCode: 'APT-DEMO-2026-01' });
    if (!existingAppointment) {
      await Appointment.create({
        appointmentCode: 'APT-DEMO-2026-01',
        donorId: primaryDonor._id,
        bloodBankId: primaryBloodBank._id,
        branchId: primaryBranch._id,
        appointmentDate: new Date(now.getTime() + 3 * 86400000),
        startTime: '10:30',
        endTime: '11:00',
        status: 'CONFIRMED',
        donationType: DONATION_TYPES.WHOLE_BLOOD
      });
    }
  }

  if (primaryHospital && samplePatient && hospitalUser && !hospitalMismatch) {
    const existingRequest = await BloodRequest.findOne({ requestCode: 'REQ-DEMO-2026-001' });
    if (!existingRequest) {
      await BloodRequest.create({
        requestCode: 'REQ-DEMO-2026-001',
        hospitalId: primaryHospital._id,
        patientId: samplePatient._id,
        requestedBy: hospitalUser._id,
        bloodBankId: primaryBloodBank._id,
        bloodGroup: BLOOD_GROUPS.O_POSITIVE,
        rhFactor: 'POSITIVE',
        componentType: 'PRBC',
        unitsRequested: 2,
        unitsFulfilled: 0,
        urgency: 'CRITICAL',
        requiredBy: new Date(now.getTime() + 86400000),
        status: 'PENDING',
        notes: 'Demonstration emergency unit requisition'
      });
    }
  }

  return {
    roleMismatches,
    skippedAccounts,
    primaryBloodBankId: primaryBloodBank._id,
    primaryBranchId: primaryBranch._id,
    primaryHospitalId: primaryHospital?._id || null
  };
};

const seedDatabase = async () => {
  console.log('--- STARTING BLOODCARE STANDARDIZED DEMO SEED SCRIPT ---');
  console.log('Context: Indian Healthcare Demonstration Data (en-IN, IST, INR, +91)');

  if (process.env.NODE_ENV === 'production') {
    console.error('\n[CRITICAL ERROR]: Refusing to execute development seed script in production environment.');
    process.exit(1);
  }

  try {
    await connectDatabase();
    const result = await runSeedData();

    console.log('-------------------------------------------------------------');
    console.log('STANDARDIZED DEMO SEEDING COMPLETE');
    console.log(' • Private SUPER_ADMIN : admin@example.com (requires SEED_ADMIN_PASSWORD if absent)');
    console.log(' • Demo accounts       : bloodbank@example.com, staff@example.com, hospital@example.com, donor@example.com');
    if (result.skippedAccounts.length > 0) {
      console.warn(' Skipped accounts (password env var not set):', result.skippedAccounts.join(', '));
    }
    if (result.roleMismatches.length > 0) {
      console.warn(' Role mismatches detected (accounts left untouched):');
      for (const m of result.roleMismatches) {
        console.warn(`    - ${m.email}: expected ${m.expected}, found ${m.actual}`);
      }
    }
    console.log('Passwords are never printed and are read strictly from environment variables.');
    console.log('Manually registered accounts were NOT modified or deleted.');
    console.log('-------------------------------------------------------------');
  } catch (error) {
    console.error('Seeding failed with error:', error);
    process.exitCode = 1;
  } finally {
    await disconnectDatabase();
  }
};

if (require.main === module) {
  seedDatabase();
}

module.exports = {
  DESIGNATED_DEMO_ACCOUNTS,
  findOrCreateUser,
  runSeedData,
  seedDatabase
};
