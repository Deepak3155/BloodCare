const mongoose = require('mongoose');
const bcrypt = require('bcrypt');
const path = require('path');
require('dotenv').config({ path: path.join(__dirname, '../../.env') });
const { connectDatabase, disconnectDatabase } = require('../config/database');

const { User, BloodBank, BloodBankBranch, Staff, Donor, Hospital, Achievement } = require('../models');
const { USER_ROLES, USER_STATUS, DONOR_STATUS, BLOOD_GROUPS, DONOR_AVAILABILITY } = require('../constants');

const seedDatabase = async () => {
  console.log('--- STARTING DEVELOPMENT SEED SCRIPT ---');
  console.log('WARNING: This script is for development purposes only.');
  
  if (process.env.NODE_ENV === 'production') {
    console.error('\n[CRITICAL ERROR]: Refusing to execute seed script in production environment.');
    console.error('This script mutates the database and resets the primary admin account.');
    console.error('Operation aborted.\n');
    process.exit(1);
  }
  
  try {
    await connectDatabase();

    // Clear existing development data (optional, but good for idempotent seeds)
    await User.deleteMany({ email: 'admin@example.com' });
    await BloodBank.deleteMany({ name: 'Central City Blood Bank' });
    await Achievement.deleteMany({ code: 'FIRST_DONATION' });

    // 1. Seed SUPER_ADMIN
    const salt = await bcrypt.genSalt(10);
    const passwordHash = await bcrypt.hash('ChangeMe123!', salt);
    
    const admin = await User.create({
      firstName: 'System',
      lastName: 'Admin',
      email: 'admin@example.com',
      phone: '+1234567890',
      passwordHash,
      role: USER_ROLES.SUPER_ADMIN,
      status: USER_STATUS.ACTIVE,
      emailVerified: true
    });
    console.log('✅ Super Admin created: admin@example.com / ChangeMe123! (PLEASE CHANGE PASSWORD)');

    // 2. Seed Blood Bank & Branch
    const bloodBank = await BloodBank.create({
      name: 'Central City Blood Bank',
      registrationNumber: 'BB-REG-001',
      licenseNumber: 'LIC-2026-BB',
      address: '123 Health Ave',
      city: 'Central City',
      state: 'State',
      country: 'Country',
      postalCode: '10001',
      contactPhone: '+1987654321',
      contactEmail: 'contact@centralbloodbank.com',
      createdBy: admin._id
    });
    
    const branch = await BloodBankBranch.create({
      bloodBankId: bloodBank._id,
      name: 'Central City Main Branch',
      branchCode: 'B-MAIN-01',
      address: '123 Health Ave',
      city: 'Central City',
      state: 'State',
      country: 'Country',
      postalCode: '10001'
    });
    console.log('✅ Sample Blood Bank and Branch created.');

    // 3. Seed Staff
    const staffUser = await User.create({
      firstName: 'John',
      lastName: 'Doe',
      email: 'staff@example.com',
      phone: '+1122334455',
      passwordHash,
      role: USER_ROLES.STAFF,
      status: USER_STATUS.ACTIVE,
      bloodBankId: bloodBank._id,
      branchId: branch._id
    });
    
    await Staff.create({
      userId: staffUser._id,
      employeeId: 'EMP-001',
      bloodBankId: bloodBank._id,
      branchId: branch._id,
      designation: 'Phlebotomist',
      department: 'Collection'
    });
    console.log('✅ Sample Staff created.');

    // 4. Seed Donor
    const donorUser = await User.create({
      firstName: 'Jane',
      lastName: 'Smith',
      email: 'donor@example.com',
      phone: '+1555666777',
      passwordHash,
      role: USER_ROLES.DONOR,
      status: USER_STATUS.ACTIVE
    });

    await Donor.create({
      userId: donorUser._id,
      donorCode: 'DON-001',
      dateOfBirth: new Date('1990-01-01'),
      gender: 'FEMALE',
      bloodGroup: BLOOD_GROUPS.O_POSITIVE,
      rhFactor: 'POSITIVE',
      city: 'Central City',
      state: 'State',
      postalCode: '10001',
      donorStatus: DONOR_STATUS.ACTIVE,
      availabilityStatus: DONOR_AVAILABILITY.AVAILABLE,
      donorConsent: true,
      privacyConsent: true
    });
    console.log('✅ Sample Donor created.');

    // 5. Seed Hospital
    const hospitalUser = await User.create({
      firstName: 'General',
      lastName: 'Hospital',
      email: 'hospital@example.com',
      phone: '+1999888777',
      passwordHash,
      role: USER_ROLES.HOSPITAL,
      status: USER_STATUS.ACTIVE
    });

    await Hospital.create({
      userId: hospitalUser._id,
      hospitalCode: 'HOSP-001',
      legalName: 'Central General Hospital',
      registrationNumber: 'HREG-001',
      address: '456 Medical Blvd',
      city: 'Central City',
      state: 'State',
      country: 'Country',
      postalCode: '10002',
      phone: '+1999888777',
      email: 'contact@centralhospital.com'
    });
    console.log('✅ Sample Hospital created.');

    // 6. Seed Achievement
    await Achievement.create({
      code: 'FIRST_DONATION',
      name: 'First Blood',
      description: 'Completed the first blood donation',
      points: 50,
      requirementType: 'DONATION_COUNT',
      requirementValue: 1
    });
    console.log('✅ Sample Achievement created.');

  } catch (error) {
    console.error('❌ Seeding failed:', error);
  } finally {
    await disconnectDatabase();
    console.log('--- SEED SCRIPT FINISHED ---');
  }
};

seedDatabase();
