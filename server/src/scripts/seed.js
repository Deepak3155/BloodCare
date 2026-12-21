// /**
//  * BloodCare - Comprehensive Development & Demonstration Seed Script
//  * 
//  * Localized for Indian Healthcare Context:
//  * - Realistic Indian demo names across all user roles
//  * - Major Indian metropolitan centers and healthcare hubs
//  * - Authentic 6-digit PIN codes and validated GPS coordinates
//  * - Fictional Indian blood banks and multispeciality hospitals
//  * - INR currency defaults and +91 telephone structures
//  * - Preserves clinical rules, verification flows, and RBAC integrity
//  */

// const mongoose = require('mongoose');
// const bcrypt = require('bcrypt');
// const path = require('path');
// require('dotenv').config({ path: path.join(__dirname, '../../.env') });
// const { connectDatabase, disconnectDatabase } = require('../config/database');

// const { 
//   User, 
//   BloodBank, 
//   BloodBankBranch, 
//   Staff, 
//   Donor, 
//   Hospital, 
//   Achievement,
//   Patient,
//   BloodComponent,
//   BloodRequest,
//   Appointment
// } = require('../models');

// const { 
//   USER_ROLES, 
//   USER_STATUS, 
//   DONOR_STATUS, 
//   BLOOD_GROUPS, 
//   DONOR_AVAILABILITY 
// } = require('../constants');

// const seedDatabase = async () => {
//   console.log('--- STARTING BLOODCARE INDIAN LOCALIZATION SEED SCRIPT ---');
//   console.log('Context: Indian Healthcare Demonstration Data (en-IN, IST, INR ₹, +91)');
  
//   if (process.env.NODE_ENV === 'production') {
//     console.error('\n[CRITICAL ERROR]: Refusing to execute development seed script in production environment.');
//     process.exit(1);
//   }
  
//   try {
//     await connectDatabase();

//     // 1. Password hashing for demo users (supports env overrides for local/CI setup)
//     const salt = await bcrypt.genSalt(10);
//     const demoPasswordHash = await bcrypt.hash(process.env.SEED_DEMO_PASSWORD || 'ChangeMe123!', salt);
//     const staffPasswordHash = await bcrypt.hash(process.env.SEED_STAFF_PASSWORD || 'Staff@123456', salt);
//     const adminPasswordHash = await bcrypt.hash(process.env.SEED_ADMIN_PASSWORD || 'Admin@123456', salt);
//     const donorPasswordHash = await bcrypt.hash(process.env.SEED_DONOR_PASSWORD || 'Donor@123456', salt);
//     const hospPasswordHash = await bcrypt.hash(process.env.SEED_HOSPITAL_PASSWORD || 'Hospital@123456', salt);

//     // 2. Clear previous demo seed entries cleanly (idempotent seed)
//     const demoEmails = [
//       'admin@bloodcare.in', 'admin@example.com',
//       'karan.mehta@lifelineblood.in', 'bbadmin@cityblood.org',
//       'amit.patel@lifelineblood.in', 'staff@example.com',
//       'neha.gupta@lifelineblood.in', 'tech@lifelineblood.in',
//       'vikram.rao@lifelineblood.in', 'supervisor@lifelineblood.in',
//       'ananya.iyer@lifelineblood.in', 'doctor@lifelineblood.in',
//       'arjun.singh@citycarehospital.in', 'hospital@example.com', 'contact@citycarehospital.in',
//       'sneha.reddy@aarogyahospital.in',
//       'pooja.nair@sunrisemedical.in',
//       'rohit.kumar@metrocare.in',
//       'donor@bloodcare.in', 'donor@example.com',
//       'rahul.sharma@example.com', 'priya.verma@example.com',
//       'ayesha.khan@example.com', 'karan.mehta.donor@example.com',
//       'ananya.iyer.donor@example.com'
//     ];
//     await User.deleteMany({ email: { $in: demoEmails } });
//     await BloodBank.deleteMany({ name: { $in: ['LifeLine Blood Centre', 'CityCare Blood Centre', 'Aarogya Blood Bank', 'Shree Sai Blood Bank', 'MetroCare Blood Centre', 'Central City Blood Bank'] } });
//     await Hospital.deleteMany({ legalName: { $in: ['CityCare Multispeciality Hospital', 'Aarogya General Hospital', 'Sunrise Medical Hospital', 'MetroCare Hospital', 'National Care Hospital', 'Central General Hospital'] } });

//     // 3. Seed Primary Super Administrator
//     const superAdmin = await User.create({
//       firstName: 'Rajesh',
//       lastName: 'Menon',
//       email: 'admin@bloodcare.in',
//       phone: '+91 98765 43210',
//       passwordHash: adminPasswordHash,
//       role: USER_ROLES.SUPER_ADMIN,
//       status: USER_STATUS.ACTIVE,
//       emailVerified: true
//     });

//     // Also support classic development alias admin@example.com
//     await User.create({
//       firstName: 'System',
//       lastName: 'Admin',
//       email: 'admin@example.com',
//       phone: '+91 98765 00000',
//       passwordHash: demoPasswordHash,
//       role: USER_ROLES.SUPER_ADMIN,
//       status: USER_STATUS.ACTIVE,
//       emailVerified: true
//     });
//     console.log('✅ Super Administrator created: admin@bloodcare.in (password configured via SEED_ADMIN_PASSWORD or local dev default)');

//     // 4. Seed Indian Blood Banks and Branches
//     // 4A. LifeLine Blood Centre - Mumbai
//     const lifelineBB = await BloodBank.create({
//       name: 'LifeLine Blood Centre',
//       registrationNumber: 'BB-MUM-2026-001',
//       licenseNumber: 'LIC-MH-BB-0412',
//       address: '14 Andheri Link Road, Andheri West',
//       city: 'Mumbai',
//       state: 'Maharashtra',
//       country: 'India',
//       postalCode: '400053',
//       latitude: 19.1136,
//       longitude: 72.8697,
//       contactPhone: '+91 22 2673 4500',
//       contactEmail: 'contact@lifelineblood.in',
//       createdBy: superAdmin._id
//     });

//     const lifelineMainBranch = await BloodBankBranch.create({
//       bloodBankId: lifelineBB._id,
//       name: 'Andheri Main Branch',
//       branchCode: 'LL-B-01',
//       address: '14 Andheri Link Road, Andheri West',
//       city: 'Mumbai',
//       state: 'Maharashtra',
//       country: 'India',
//       postalCode: '400053',
//       latitude: 19.1136,
//       longitude: 72.8697
//     });

//     const lifelineBandraBranch = await BloodBankBranch.create({
//       bloodBankId: lifelineBB._id,
//       name: 'Bandra Regional Collection Unit',
//       branchCode: 'LL-B-02',
//       address: 'Turner Road, Bandra West',
//       city: 'Mumbai',
//       state: 'Maharashtra',
//       country: 'India',
//       postalCode: '400050',
//       latitude: 19.0596,
//       longitude: 72.8295
//     });

//     // 4B. CityCare Blood Centre - Gurugram
//     const citycareBB = await BloodBank.create({
//       name: 'CityCare Blood Centre',
//       registrationNumber: 'BB-GGM-2026-002',
//       licenseNumber: 'LIC-HR-BB-0789',
//       address: 'Sector 14, Old Delhi Road',
//       city: 'Gurugram',
//       state: 'Haryana',
//       country: 'India',
//       postalCode: '122001',
//       latitude: 28.4595,
//       longitude: 77.0266,
//       contactPhone: '+91 124 456 7890',
//       contactEmail: 'contact@citycareblood.in',
//       createdBy: superAdmin._id
//     });

//     const citycareMainBranch = await BloodBankBranch.create({
//       bloodBankId: citycareBB._id,
//       name: 'Sector 14 Central Facility',
//       branchCode: 'CC-B-01',
//       address: 'Sector 14, Old Delhi Road',
//       city: 'Gurugram',
//       state: 'Haryana',
//       country: 'India',
//       postalCode: '122001',
//       latitude: 28.4595,
//       longitude: 77.0266
//     });

//     // 4C. Aarogya Blood Bank - New Delhi
//     const aarogyaBB = await BloodBank.create({
//       name: 'Aarogya Blood Bank',
//       registrationNumber: 'BB-DEL-2026-003',
//       licenseNumber: 'LIC-DL-BB-0199',
//       address: '22 Barakhamba Road, Connaught Place',
//       city: 'New Delhi',
//       state: 'Delhi',
//       country: 'India',
//       postalCode: '110001',
//       latitude: 28.6304,
//       longitude: 77.2177,
//       contactPhone: '+91 11 2341 5678',
//       contactEmail: 'contact@aarogyablood.in',
//       createdBy: superAdmin._id
//     });

//     const aarogyaCentralBranch = await BloodBankBranch.create({
//       bloodBankId: aarogyaBB._id,
//       name: 'Connaught Place Main Centre',
//       branchCode: 'AR-B-01',
//       address: '22 Barakhamba Road, Connaught Place',
//       city: 'New Delhi',
//       state: 'Delhi',
//       country: 'India',
//       postalCode: '110001',
//       latitude: 28.6304,
//       longitude: 77.2177
//     });

//     // 4D. Shree Sai Blood Bank - Jaipur
//     const saiBB = await BloodBank.create({
//       name: 'Shree Sai Blood Bank',
//       registrationNumber: 'BB-JPR-2026-004',
//       licenseNumber: 'LIC-RJ-BB-0551',
//       address: 'Tonk Road, Lal Kothi',
//       city: 'Jaipur',
//       state: 'Rajasthan',
//       country: 'India',
//       postalCode: '302015',
//       latitude: 26.9124,
//       longitude: 75.7873,
//       contactPhone: '+91 141 274 1234',
//       contactEmail: 'contact@saibloodbank.in',
//       createdBy: superAdmin._id
//     });

//     await BloodBankBranch.create({
//       bloodBankId: saiBB._id,
//       name: 'Jaipur Central Hub',
//       branchCode: 'SS-B-01',
//       address: 'Tonk Road, Lal Kothi',
//       city: 'Jaipur',
//       state: 'Rajasthan',
//       country: 'India',
//       postalCode: '302015',
//       latitude: 26.9124,
//       longitude: 75.7873
//     });

//     console.log('✅ Indian Blood Banks and Regional Branches created in Mumbai, Gurugram, Delhi, Jaipur.');

//     // 5. Seed Specialized Staff Members
//     // 5A. Blood Bank Admin - Karan Mehta
//     const bbAdminUser = await User.create({
//       firstName: 'Karan',
//       lastName: 'Mehta',
//       email: 'admin@lifelineblood.in',
//       phone: '+91 98444 55667',
//       passwordHash: adminPasswordHash,
//       role: USER_ROLES.BLOOD_BANK_ADMIN,
//       status: USER_STATUS.ACTIVE,
//       bloodBankId: lifelineBB._id,
//       branchId: lifelineMainBranch._id
//     });

//     await Staff.create({
//       userId: bbAdminUser._id,
//       employeeId: 'EMP-MUM-001',
//       bloodBankId: lifelineBB._id,
//       branchId: lifelineMainBranch._id,
//       designation: 'Blood Bank Administrator',
//       department: 'Management'
//     });

//     // 5B. Phlebotomist / Staff - Amit Patel (also available at staff@example.com)
//     const phlebUser = await User.create({
//       firstName: 'Amit',
//       lastName: 'Patel',
//       email: 'staff@example.com',
//       phone: '+91 98111 22334',
//       passwordHash: staffPasswordHash,
//       role: USER_ROLES.STAFF,
//       status: USER_STATUS.ACTIVE,
//       bloodBankId: lifelineBB._id,
//       branchId: lifelineMainBranch._id
//     });

//     await Staff.create({
//       userId: phlebUser._id,
//       employeeId: 'EMP-MUM-002',
//       bloodBankId: lifelineBB._id,
//       branchId: lifelineMainBranch._id,
//       designation: 'Staff Phlebotomist',
//       department: 'Collection'
//     });

//     // 5C. Laboratory Technician - Neha Gupta
//     const labTechUser = await User.create({
//       firstName: 'Neha',
//       lastName: 'Gupta',
//       email: 'tech@lifelineblood.in',
//       phone: '+91 98222 33445',
//       passwordHash: staffPasswordHash,
//       role: USER_ROLES.STAFF,
//       status: USER_STATUS.ACTIVE,
//       bloodBankId: lifelineBB._id,
//       branchId: lifelineMainBranch._id
//     });

//     await Staff.create({
//       userId: labTechUser._id,
//       employeeId: 'EMP-MUM-003',
//       bloodBankId: lifelineBB._id,
//       branchId: lifelineMainBranch._id,
//       designation: 'Laboratory Technician',
//       department: 'Testing'
//     });

//     // 5D. Laboratory Supervisor - Vikram Rao
//     const supervisorUser = await User.create({
//       firstName: 'Vikram',
//       lastName: 'Rao',
//       email: 'supervisor@lifelineblood.in',
//       phone: '+91 98333 44556',
//       passwordHash: staffPasswordHash,
//       role: USER_ROLES.STAFF,
//       status: USER_STATUS.ACTIVE,
//       bloodBankId: lifelineBB._id,
//       branchId: lifelineMainBranch._id
//     });

//     await Staff.create({
//       userId: supervisorUser._id,
//       employeeId: 'EMP-MUM-004',
//       bloodBankId: lifelineBB._id,
//       branchId: lifelineMainBranch._id,
//       designation: 'Laboratory Supervisor',
//       department: 'Quality Assurance'
//     });

//     console.log('✅ Staff accounts created: Karan Mehta (Admin), Amit Patel (Phlebotomy), Neha Gupta (Lab Tech), Vikram Rao (Supervisor).');

//     // 6. Seed Indian Hospitals
//     // 6A. CityCare Multispeciality Hospital - Gurugram (Dr. Arjun Singh)
//     const hospitalUser1 = await User.create({
//       firstName: 'Arjun',
//       lastName: 'Singh',
//       email: 'contact@citycarehospital.in',
//       phone: '+91 98555 66778',
//       passwordHash: hospPasswordHash,
//       role: USER_ROLES.HOSPITAL,
//       status: USER_STATUS.ACTIVE
//     });

//     const hospital1 = await Hospital.create({
//       userId: hospitalUser1._id,
//       hospitalCode: 'HOSP-GGM-001',
//       legalName: 'CityCare Multispeciality Hospital',
//       registrationNumber: 'HREG-HR-2026-441',
//       address: 'Sector 44, Institutional Area',
//       city: 'Gurugram',
//       state: 'Haryana',
//       country: 'India',
//       postalCode: '122003',
//       latitude: 28.4485,
//       longitude: 77.0707,
//       phone: '+91 124 499 1100',
//       email: 'contact@citycarehospital.in'
//     });

//     // 6B. Aarogya General Hospital - New Delhi (Dr. Sneha Reddy, alias hospital@example.com)
//     const hospitalUser2 = await User.create({
//       firstName: 'Sneha',
//       lastName: 'Reddy',
//       email: 'hospital@example.com',
//       phone: '+91 98666 77889',
//       passwordHash: hospPasswordHash,
//       role: USER_ROLES.HOSPITAL,
//       status: USER_STATUS.ACTIVE
//     });

//     await Hospital.create({
//       userId: hospitalUser2._id,
//       hospitalCode: 'HOSP-DEL-002',
//       legalName: 'Aarogya General Hospital',
//       registrationNumber: 'HREG-DL-2026-892',
//       address: 'Ring Road, Lajpat Nagar IV',
//       city: 'New Delhi',
//       state: 'Delhi',
//       country: 'India',
//       postalCode: '110024',
//       latitude: 28.5677,
//       longitude: 77.2433,
//       phone: '+91 11 2984 5500',
//       email: 'contact@aarogyahospital.in'
//     });

//     // 6C. Sunrise Medical Hospital - Bengaluru (Dr. Pooja Nair)
//     const hospitalUser3 = await User.create({
//       firstName: 'Pooja',
//       lastName: 'Nair',
//       email: 'pooja.nair@sunrisemedical.in',
//       phone: '+91 98777 88990',
//       passwordHash: hospPasswordHash,
//       role: USER_ROLES.HOSPITAL,
//       status: USER_STATUS.ACTIVE
//     });

//     await Hospital.create({
//       userId: hospitalUser3._id,
//       hospitalCode: 'HOSP-BLR-003',
//       legalName: 'Sunrise Medical Hospital',
//       registrationNumber: 'HREG-KA-2026-301',
//       address: 'ITPL Main Road, Whitefield',
//       city: 'Bengaluru',
//       state: 'Karnataka',
//       country: 'India',
//       postalCode: '560066',
//       latitude: 12.9698,
//       longitude: 77.7500,
//       phone: '+91 80 4123 7700',
//       email: 'contact@sunrisemedical.in'
//     });

//     // 6D. MetroCare Hospital - Hyderabad (Dr. Rohit Kumar)
//     const hospitalUser4 = await User.create({
//       firstName: 'Rohit',
//       lastName: 'Kumar',
//       email: 'rohit.kumar@metrocare.in',
//       phone: '+91 98888 99001',
//       passwordHash: hospPasswordHash,
//       role: USER_ROLES.HOSPITAL,
//       status: USER_STATUS.ACTIVE
//     });

//     await Hospital.create({
//       userId: hospitalUser4._id,
//       hospitalCode: 'HOSP-HYD-004',
//       legalName: 'MetroCare Hospital',
//       registrationNumber: 'HREG-TG-2026-619',
//       address: 'Road No. 2, Banjara Hills',
//       city: 'Hyderabad',
//       state: 'Telangana',
//       country: 'India',
//       postalCode: '500034',
//       latitude: 17.4156,
//       longitude: 78.4357,
//       phone: '+91 40 2335 8899',
//       email: 'contact@metrocare.in'
//     });

//     console.log('✅ Indian Hospitals registered in Gurugram, Delhi, Bengaluru, and Hyderabad.');

//     // 7. Seed Diverse Voluntary Donors with Valid Indian Geographic Coordinates
//     const indianDonors = [
//       {
//         firstName: 'Rahul',
//         lastName: 'Sharma',
//         email: 'donor@example.com', // Primary demo donor
//         phone: '+91 98765 11111',
//         gender: 'MALE',
//         bloodGroup: BLOOD_GROUPS.O_POSITIVE,
//         rhFactor: 'POSITIVE',
//         city: 'Gurugram',
//         state: 'Haryana',
//         postalCode: '122001',
//         latitude: 28.4595,
//         longitude: 77.0266,
//         totalDonations: 6,
//         verified: true,
//         emergencyReady: true
//       },
//       {
//         firstName: 'Priya',
//         lastName: 'Verma',
//         email: 'priya.verma@example.com',
//         phone: '+91 98765 22222',
//         gender: 'FEMALE',
//         bloodGroup: BLOOD_GROUPS.A_POSITIVE,
//         rhFactor: 'POSITIVE',
//         city: 'New Delhi',
//         state: 'Delhi',
//         postalCode: '110001',
//         latitude: 28.6304,
//         longitude: 77.2177,
//         totalDonations: 4,
//         verified: true,
//         emergencyReady: false
//       },
//       {
//         firstName: 'Ayesha',
//         lastName: 'Khan',
//         email: 'ayesha.khan@example.com',
//         phone: '+91 98765 33333',
//         gender: 'FEMALE',
//         bloodGroup: BLOOD_GROUPS.O_NEGATIVE,
//         rhFactor: 'NEGATIVE',
//         city: 'Mumbai',
//         state: 'Maharashtra',
//         postalCode: '400053',
//         latitude: 19.1136,
//         longitude: 72.8697,
//         totalDonations: 7,
//         verified: true,
//         emergencyReady: true
//       },
//       {
//         firstName: 'Ananya',
//         lastName: 'Iyer',
//         email: 'ananya.iyer.donor@example.com',
//         phone: '+91 98765 44444',
//         gender: 'FEMALE',
//         bloodGroup: BLOOD_GROUPS.B_POSITIVE,
//         rhFactor: 'POSITIVE',
//         city: 'Bengaluru',
//         state: 'Karnataka',
//         postalCode: '560066',
//         latitude: 12.9698,
//         longitude: 77.7500,
//         totalDonations: 5,
//         verified: true,
//         emergencyReady: false
//       },
//       {
//         firstName: 'Karan',
//         lastName: 'Mehta',
//         email: 'karan.mehta.donor@example.com',
//         phone: '+91 98765 55555',
//         gender: 'MALE',
//         bloodGroup: BLOOD_GROUPS.AB_POSITIVE,
//         rhFactor: 'POSITIVE',
//         city: 'Jaipur',
//         state: 'Rajasthan',
//         postalCode: '302015',
//         latitude: 26.9124,
//         longitude: 75.7873,
//         totalDonations: 3,
//         verified: false,
//         emergencyReady: true
//       }
//     ];

//     let primaryDonorDoc = null;
//     let donorIndex = 1;

//     for (const d of indianDonors) {
//       const u = await User.create({
//         firstName: d.firstName,
//         lastName: d.lastName,
//         email: d.email,
//         phone: d.phone,
//         passwordHash: donorPasswordHash,
//         role: USER_ROLES.DONOR,
//         status: USER_STATUS.ACTIVE,
//         emailVerified: true
//       });

//       const donorDoc = await Donor.create({
//         userId: u._id,
//         donorCode: `DNR-IN-${String(donorIndex).padStart(4, '0')}`,
//         dateOfBirth: new Date('1994-05-12'),
//         gender: d.gender,
//         bloodGroup: d.bloodGroup,
//         rhFactor: d.rhFactor,
//         city: d.city,
//         state: d.state,
//         country: 'India',
//         postalCode: d.postalCode,
//         latitude: d.latitude,
//         longitude: d.longitude,
//         donorStatus: DONOR_STATUS.ACTIVE,
//         availabilityStatus: DONOR_AVAILABILITY.AVAILABLE,
//         emergencyAvailability: d.emergencyReady,
//         bloodGroupVerified: d.verified,
//         totalDonations: d.totalDonations,
//         donorConsent: true,
//         privacyConsent: true
//       });

//       if (d.email === 'donor@example.com') {
//         primaryDonorDoc = donorDoc;
//       }
//       donorIndex++;
//     }

//     console.log('✅ Realistic Indian voluntary donors seeded with verified ABO/Rh groups and GPS coordinates.');

//     // 8. Seed Achievements
//     const achievements = [
//       { code: 'FIRST_DONATION', name: 'First Milestone Blood Hero', description: 'Completed your first voluntary blood donation in the network', points: 50, requirementType: 'DONATION_COUNT', requirementValue: 1 },
//       { code: 'BRONZE_HERO', name: 'Bronze LifeSaver', description: 'Achieved 3 voluntary donations saving multiple lives', points: 150, requirementType: 'DONATION_COUNT', requirementValue: 3 },
//       { code: 'SILVER_HERO', name: 'Silver Guardian', description: 'Completed 5 voluntary blood donations', points: 300, requirementType: 'DONATION_COUNT', requirementValue: 5 },
//       { code: 'EMERGENCY_CHAMPION', name: 'Emergency Ready Champion', description: 'Enrolled and stood available for urgent emergency calls', points: 100, requirementType: 'EMERGENCY_OPT_IN', requirementValue: 1 }
//     ];

//     for (const a of achievements) {
//       await Achievement.findOneAndUpdate({ code: a.code }, a, { upsert: true, new: true });
//     }
//     console.log('✅ Milestone Achievements seeded.');

//     // 9. Seed Sample Indian Inpatient and Inventory for Immediate Demo Readiness
//     const samplePatient = await Patient.create({
//       patientCode: 'PAT-DEL-041',
//       medicalRecordNumber: 'MRN-AIIMS-7712',
//       hospitalId: hospital1._id,
//       firstName: 'Vikram',
//       lastName: 'Rao',
//       gender: 'MALE',
//       dateOfBirth: new Date('1982-08-20'),
//       bloodGroup: 'O_POSITIVE',
//       rhFactor: 'POSITIVE',
//       bloodGroupVerified: true,
//       ward: 'ICU Bed 04',
//       doctorName: 'Dr. Arjun Singh',
//       doctorContact: '+91 98555 66778',
//       diagnosis: 'Severe Traumatic Anemia'
//     });

//     const now = new Date();
//     const expiryPRBC = new Date(now.getTime() + 35 * 86400000);
//     const sampleComponent = await BloodComponent.create({
//       componentCode: 'PRBC-MUM-2026-0001',
//       parentUnitId: new mongoose.Types.ObjectId(),
//       donationId: new mongoose.Types.ObjectId(),
//       donorId: primaryDonorDoc._id,
//       bloodBankId: lifelineBB._id,
//       branchId: lifelineMainBranch._id,
//       componentType: 'PRBC',
//       bloodGroup: 'O_POSITIVE',
//       rhFactor: 'POSITIVE',
//       volume: 300,
//       preparationDate: now,
//       expiryDate: expiryPRBC,
//       status: 'AVAILABLE'
//     });

//     await BloodRequest.create({
//       requestCode: 'REQ-GGM-2026-001',
//       hospitalId: hospital1._id,
//       patientId: samplePatient._id,
//       requestedBy: hospitalUser1._id,
//       bloodBankId: lifelineBB._id,
//       bloodGroup: 'O_POSITIVE',
//       rhFactor: 'POSITIVE',
//       componentType: 'PRBC',
//       unitsRequested: 2,
//       unitsFulfilled: 0,
//       urgency: 'CRITICAL',
//       status: 'PENDING',
//       notes: 'Emergency unit requisition for surgery scheduled in Gurugram'
//     });

//     if (primaryDonorDoc) {
//       await Appointment.create({
//         appointmentCode: 'APT-MUM-2026-01',
//         donorId: primaryDonorDoc._id,
//         bloodBankId: lifelineBB._id,
//         branchId: lifelineMainBranch._id,
//         appointmentDate: new Date(now.getTime() + 3 * 86400000),
//         startTime: '10:30',
//         endTime: '11:00',
//         status: 'CONFIRMED',
//         donationType: 'WHOLE_BLOOD'
//       });
//     }

//     console.log('✅ Demo clinical pipeline primed with realistic patient, inventory, requisition, and appointment.');
//     console.log('-------------------------------------------------------------');
//     console.log('🌟 INDIA LOCALIZATION SEEDING COMPLETE 🌟');
//     console.log('Seeded Demo Accounts (passwords set via SEED_*_PASSWORD env vars or local dev defaults):');
//     console.log(' • Super Admin:       admin@bloodcare.in (Rajesh Menon) [or admin@example.com]');
//     console.log(' • Blood Bank Admin:  admin@lifelineblood.in (Karan Mehta, Mumbai)');
//     console.log(' • Staff Member:      staff@example.com (Amit Patel, Phlebotomist)');
//     console.log(' • Lab Supervisor:    supervisor@lifelineblood.in (Vikram Rao)');
//     console.log(' • Hospital Doctor:   hospital@example.com (Dr. Sneha Reddy, Delhi)');
//     console.log(' • Voluntary Donor:   donor@example.com (Rahul Sharma, Gurugram)');
//     console.log('-------------------------------------------------------------');

//   } catch (error) {
//     console.error('❌ Seeding failed with error:', error);
//   } finally {
//     await disconnectDatabase();
//   }
// };

// seedDatabase();


/**
 * BloodCare - Comprehensive Development & Demonstration Seed Script
 *
 * Localized for Indian Healthcare Context:
 * - Realistic Indian demo names across all user roles
 * - Major Indian metropolitan centers and healthcare hubs
 * - Authentic 6-digit PIN codes and validated GPS coordinates
 * - Fictional Indian blood banks and multispeciality hospitals
 * - INR currency defaults and +91 telephone structures
 * - Preserves clinical rules, verification flows, and RBAC integrity
 */

const mongoose = require('mongoose');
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
  BloodComponent,
  BloodRequest,
  Appointment
} = require('../models');

const {
  USER_ROLES,
  USER_STATUS,
  DONOR_STATUS,
  BLOOD_GROUPS,
  DONOR_AVAILABILITY
} = require('../constants');

const seedDatabase = async () => {
  console.log('--- STARTING BLOODCARE INDIAN LOCALIZATION SEED SCRIPT ---');
  console.log('Context: Indian Healthcare Demonstration Data (en-IN, IST, INR ₹, +91)');

  if (process.env.NODE_ENV === 'production') {
    console.error('\n[CRITICAL ERROR]: Refusing to execute development seed script in production environment.');
    process.exit(1);
  }

  try {
    await connectDatabase();

    // 1. Password hashing for demo users (supports env overrides for local/CI setup)
    const salt = await bcrypt.genSalt(10);
    const demoPasswordHash = await bcrypt.hash(process.env.SEED_DEMO_PASSWORD || 'ChangeMe123!', salt);
    const staffPasswordHash = await bcrypt.hash(process.env.SEED_STAFF_PASSWORD || 'Staff@123456', salt);
    const adminPasswordHash = await bcrypt.hash(process.env.SEED_ADMIN_PASSWORD || 'Admin@123456', salt);
    const donorPasswordHash = await bcrypt.hash(process.env.SEED_DONOR_PASSWORD || 'Donor@123456', salt);
    const hospPasswordHash = await bcrypt.hash(process.env.SEED_HOSPITAL_PASSWORD || 'Hospital@123456', salt);

    // 2. Clear previous demo seed entries cleanly (idempotent seed)
    const demoEmails = [
      'admin@bloodcare.in', 'admin@example.com',
      'admin@lifelineblood.in', 'karan.mehta@lifelineblood.in', 'bbadmin@cityblood.org',
      'amit.patel@lifelineblood.in', 'staff@example.com',
      'neha.gupta@lifelineblood.in', 'tech@lifelineblood.in',
      'vikram.rao@lifelineblood.in', 'supervisor@lifelineblood.in',
      'ananya.iyer@lifelineblood.in', 'doctor@lifelineblood.in',
      'arjun.singh@citycarehospital.in', 'hospital@example.com', 'contact@citycarehospital.in',
      'sneha.reddy@aarogyahospital.in',
      'pooja.nair@sunrisemedical.in',
      'rohit.kumar@metrocare.in',
      'donor@bloodcare.in', 'donor@example.com',
      'rahul.sharma@example.com', 'priya.verma@example.com',
      'ayesha.khan@example.com', 'karan.mehta.donor@example.com',
      'ananya.iyer.donor@example.com'
    ];

    await User.deleteMany({ email: { $in: demoEmails } });
    await BloodBank.deleteMany({
      $or: [
        {
          name: {
            $in: [
              'LifeLine Blood Centre',
              'CityCare Blood Centre',
              'Aarogya Blood Bank',
              'Shree Sai Blood Bank',
              'MetroCare Blood Centre',
              'Central City Blood Bank'
            ]
          }
        },
        {
          registrationNumber: {
            $in: ['BB-MUM-2026-001', 'BB-GGM-2026-002', 'BB-DEL-2026-003', 'BB-JPR-2026-004']
          }
        }
      ]
    });
    await BloodBankBranch.deleteMany({
      branchCode: { $in: ['LL-B-01', 'LL-B-02', 'CC-B-01', 'AR-B-01', 'SS-B-01'] }
    });
    await Staff.deleteMany({
      employeeId: { $in: ['EMP-MUM-001', 'EMP-MUM-002', 'EMP-MUM-003', 'EMP-MUM-004'] }
    });
    await Hospital.deleteMany({
      $or: [
        {
          legalName: {
            $in: [
              'CityCare Multispeciality Hospital',
              'Aarogya General Hospital',
              'Sunrise Medical Hospital',
              'MetroCare Hospital',
              'National Care Hospital',
              'Central General Hospital'
            ]
          }
        },
        {
          hospitalCode: {
            $in: ['HOSP-GGM-001', 'HOSP-DEL-002', 'HOSP-BLR-003', 'HOSP-HYD-004']
          }
        }
      ]
    });
    await Donor.deleteMany({
      donorCode: { $in: ['DNR-IN-0001', 'DNR-IN-0002', 'DNR-IN-0003', 'DNR-IN-0004', 'DNR-IN-0005'] }
    });
    await Patient.deleteMany({
      $or: [{ patientCode: 'PAT-DEL-041' }, { medicalRecordNumber: 'MRN-AIIMS-7712' }]
    });
    await BloodComponent.deleteMany({ componentCode: 'PRBC-MUM-2026-0001' });
    await BloodRequest.deleteMany({ requestCode: 'REQ-GGM-2026-001' });
    await Appointment.deleteMany({ appointmentCode: 'APT-MUM-2026-01' });

    // 3. Seed Primary Super Administrator
    const superAdmin = await User.create({
      firstName: 'Rajesh',
      lastName: 'Menon',
      email: 'admin@bloodcare.in',
      phone: '+91 98765 43210',
      passwordHash: adminPasswordHash,
      role: USER_ROLES.SUPER_ADMIN,
      status: USER_STATUS.ACTIVE,
      emailVerified: true
    });

    // Also support classic development alias admin@example.com
    await User.create({
      firstName: 'System',
      lastName: 'Admin',
      email: 'admin@example.com',
      phone: '+91 98765 00000',
      passwordHash: demoPasswordHash,
      role: USER_ROLES.SUPER_ADMIN,
      status: USER_STATUS.ACTIVE,
      emailVerified: true
    });
    console.log('✅ Super Administrator created: admin@bloodcare.in (password configured via SEED_ADMIN_PASSWORD or local dev default)');

    // 4. Seed Indian Blood Banks and Branches
    // 4A. LifeLine Blood Centre - Mumbai
    const lifelineBB = await BloodBank.create({
      name: 'LifeLine Blood Centre',
      registrationNumber: 'BB-MUM-2026-001',
      licenseNumber: 'LIC-MH-BB-0412',
      address: '14 Andheri Link Road, Andheri West',
      city: 'Mumbai',
      state: 'Maharashtra',
      country: 'India',
      postalCode: '400053',
      latitude: 19.1136,
      longitude: 72.8697,
      contactPhone: '+91 22 2673 4500',
      contactEmail: 'contact@lifelineblood.in',
      createdBy: superAdmin._id
    });

    const lifelineMainBranch = await BloodBankBranch.create({
      bloodBankId: lifelineBB._id,
      name: 'Andheri Main Branch',
      branchCode: 'LL-B-01',
      address: '14 Andheri Link Road, Andheri West',
      city: 'Mumbai',
      state: 'Maharashtra',
      country: 'India',
      postalCode: '400053',
      latitude: 19.1136,
      longitude: 72.8697
    });

    await BloodBankBranch.create({
      bloodBankId: lifelineBB._id,
      name: 'Bandra Regional Collection Unit',
      branchCode: 'LL-B-02',
      address: 'Turner Road, Bandra West',
      city: 'Mumbai',
      state: 'Maharashtra',
      country: 'India',
      postalCode: '400050',
      latitude: 19.0596,
      longitude: 72.8295
    });

    // 4B. CityCare Blood Centre - Gurugram
    const citycareBB = await BloodBank.create({
      name: 'CityCare Blood Centre',
      registrationNumber: 'BB-GGM-2026-002',
      licenseNumber: 'LIC-HR-BB-0789',
      address: 'Sector 14, Old Delhi Road',
      city: 'Gurugram',
      state: 'Haryana',
      country: 'India',
      postalCode: '122001',
      latitude: 28.4595,
      longitude: 77.0266,
      contactPhone: '+91 124 456 7890',
      contactEmail: 'contact@citycareblood.in',
      createdBy: superAdmin._id
    });

    await BloodBankBranch.create({
      bloodBankId: citycareBB._id,
      name: 'Sector 14 Central Facility',
      branchCode: 'CC-B-01',
      address: 'Sector 14, Old Delhi Road',
      city: 'Gurugram',
      state: 'Haryana',
      country: 'India',
      postalCode: '122001',
      latitude: 28.4595,
      longitude: 77.0266
    });

    // 4C. Aarogya Blood Bank - New Delhi
    const aarogyaBB = await BloodBank.create({
      name: 'Aarogya Blood Bank',
      registrationNumber: 'BB-DEL-2026-003',
      licenseNumber: 'LIC-DL-BB-0199',
      address: '22 Barakhamba Road, Connaught Place',
      city: 'New Delhi',
      state: 'Delhi',
      country: 'India',
      postalCode: '110001',
      latitude: 28.6304,
      longitude: 77.2177,
      contactPhone: '+91 11 2341 5678',
      contactEmail: 'contact@aarogyablood.in',
      createdBy: superAdmin._id
    });

    await BloodBankBranch.create({
      bloodBankId: aarogyaBB._id,
      name: 'Connaught Place Main Centre',
      branchCode: 'AR-B-01',
      address: '22 Barakhamba Road, Connaught Place',
      city: 'New Delhi',
      state: 'Delhi',
      country: 'India',
      postalCode: '110001',
      latitude: 28.6304,
      longitude: 77.2177
    });

    // 4D. Shree Sai Blood Bank - Jaipur
    const saiBB = await BloodBank.create({
      name: 'Shree Sai Blood Bank',
      registrationNumber: 'BB-JPR-2026-004',
      licenseNumber: 'LIC-RJ-BB-0551',
      address: 'Tonk Road, Lal Kothi',
      city: 'Jaipur',
      state: 'Rajasthan',
      country: 'India',
      postalCode: '302015',
      latitude: 26.9124,
      longitude: 75.7873,
      contactPhone: '+91 141 274 1234',
      contactEmail: 'contact@saibloodbank.in',
      createdBy: superAdmin._id
    });

    await BloodBankBranch.create({
      bloodBankId: saiBB._id,
      name: 'Jaipur Central Hub',
      branchCode: 'SS-B-01',
      address: 'Tonk Road, Lal Kothi',
      city: 'Jaipur',
      state: 'Rajasthan',
      country: 'India',
      postalCode: '302015',
      latitude: 26.9124,
      longitude: 75.7873
    });

    console.log('✅ Indian Blood Banks and Regional Branches created in Mumbai, Gurugram, Delhi, Jaipur.');

    // 5. Seed Specialized Staff Members
    // 5A. Blood Bank Admin - Karan Mehta
    const bbAdminUser = await User.create({
      firstName: 'Karan',
      lastName: 'Mehta',
      email: 'admin@lifelineblood.in',
      phone: '+91 98444 55667',
      passwordHash: adminPasswordHash,
      role: USER_ROLES.BLOOD_BANK_ADMIN,
      status: USER_STATUS.ACTIVE,
      bloodBankId: lifelineBB._id,
      branchId: lifelineMainBranch._id
    });

    await Staff.create({
      userId: bbAdminUser._id,
      employeeId: 'EMP-MUM-001',
      bloodBankId: lifelineBB._id,
      branchId: lifelineMainBranch._id,
      designation: 'Blood Bank Administrator',
      department: 'Management'
    });

    // 5B. Phlebotomist / Staff - Amit Patel (also available at staff@example.com)
    const phlebUser = await User.create({
      firstName: 'Amit',
      lastName: 'Patel',
      email: 'staff@example.com',
      phone: '+91 98111 22334',
      passwordHash: staffPasswordHash,
      role: USER_ROLES.STAFF,
      status: USER_STATUS.ACTIVE,
      bloodBankId: lifelineBB._id,
      branchId: lifelineMainBranch._id
    });

    await Staff.create({
      userId: phlebUser._id,
      employeeId: 'EMP-MUM-002',
      bloodBankId: lifelineBB._id,
      branchId: lifelineMainBranch._id,
      designation: 'Staff Phlebotomist',
      department: 'Collection'
    });

    // 5C. Laboratory Technician - Neha Gupta
    const labTechUser = await User.create({
      firstName: 'Neha',
      lastName: 'Gupta',
      email: 'tech@lifelineblood.in',
      phone: '+91 98222 33445',
      passwordHash: staffPasswordHash,
      role: USER_ROLES.STAFF,
      status: USER_STATUS.ACTIVE,
      bloodBankId: lifelineBB._id,
      branchId: lifelineMainBranch._id
    });

    await Staff.create({
      userId: labTechUser._id,
      employeeId: 'EMP-MUM-003',
      bloodBankId: lifelineBB._id,
      branchId: lifelineMainBranch._id,
      designation: 'Laboratory Technician',
      department: 'Testing'
    });

    // 5D. Laboratory Supervisor - Vikram Rao
    const supervisorUser = await User.create({
      firstName: 'Vikram',
      lastName: 'Rao',
      email: 'supervisor@lifelineblood.in',
      phone: '+91 98333 44556',
      passwordHash: staffPasswordHash,
      role: USER_ROLES.STAFF,
      status: USER_STATUS.ACTIVE,
      bloodBankId: lifelineBB._id,
      branchId: lifelineMainBranch._id
    });

    await Staff.create({
      userId: supervisorUser._id,
      employeeId: 'EMP-MUM-004',
      bloodBankId: lifelineBB._id,
      branchId: lifelineMainBranch._id,
      designation: 'Laboratory Supervisor',
      department: 'Quality Assurance'
    });

    console.log('✅ Staff accounts created: Karan Mehta (Admin), Amit Patel (Phlebotomy), Neha Gupta (Lab Tech), Vikram Rao (Supervisor).');

    // 6. Seed Indian Hospitals
    // 6A. CityCare Multispeciality Hospital - Gurugram (Dr. Arjun Singh)
    const hospitalUser1 = await User.create({
      firstName: 'Arjun',
      lastName: 'Singh',
      email: 'contact@citycarehospital.in',
      phone: '+91 98555 66778',
      passwordHash: hospPasswordHash,
      role: USER_ROLES.HOSPITAL,
      status: USER_STATUS.ACTIVE
    });

    const hospital1 = await Hospital.create({
      userId: hospitalUser1._id,
      hospitalCode: 'HOSP-GGM-001',
      legalName: 'CityCare Multispeciality Hospital',
      registrationNumber: 'HREG-HR-2026-441',
      address: 'Sector 44, Institutional Area',
      city: 'Gurugram',
      state: 'Haryana',
      country: 'India',
      postalCode: '122003',
      latitude: 28.4485,
      longitude: 77.0707,
      phone: '+91 124 499 1100',
      email: 'contact@citycarehospital.in'
    });

    // 6B. Aarogya General Hospital - New Delhi (Dr. Sneha Reddy, alias hospital@example.com)
    const hospitalUser2 = await User.create({
      firstName: 'Sneha',
      lastName: 'Reddy',
      email: 'hospital@example.com',
      phone: '+91 98666 77889',
      passwordHash: hospPasswordHash,
      role: USER_ROLES.HOSPITAL,
      status: USER_STATUS.ACTIVE
    });

    await Hospital.create({
      userId: hospitalUser2._id,
      hospitalCode: 'HOSP-DEL-002',
      legalName: 'Aarogya General Hospital',
      registrationNumber: 'HREG-DL-2026-892',
      address: 'Ring Road, Lajpat Nagar IV',
      city: 'New Delhi',
      state: 'Delhi',
      country: 'India',
      postalCode: '110024',
      latitude: 28.5677,
      longitude: 77.2433,
      phone: '+91 11 2984 5500',
      email: 'contact@aarogyahospital.in'
    });

    // 6C. Sunrise Medical Hospital - Bengaluru (Dr. Pooja Nair)
    const hospitalUser3 = await User.create({
      firstName: 'Pooja',
      lastName: 'Nair',
      email: 'pooja.nair@sunrisemedical.in',
      phone: '+91 98777 88990',
      passwordHash: hospPasswordHash,
      role: USER_ROLES.HOSPITAL,
      status: USER_STATUS.ACTIVE
    });

    await Hospital.create({
      userId: hospitalUser3._id,
      hospitalCode: 'HOSP-BLR-003',
      legalName: 'Sunrise Medical Hospital',
      registrationNumber: 'HREG-KA-2026-301',
      address: 'ITPL Main Road, Whitefield',
      city: 'Bengaluru',
      state: 'Karnataka',
      country: 'India',
      postalCode: '560066',
      latitude: 12.9698,
      longitude: 77.7500,
      phone: '+91 80 4123 7700',
      email: 'contact@sunrisemedical.in'
    });

    // 6D. MetroCare Hospital - Hyderabad (Dr. Rohit Kumar)
    const hospitalUser4 = await User.create({
      firstName: 'Rohit',
      lastName: 'Kumar',
      email: 'rohit.kumar@metrocare.in',
      phone: '+91 98888 99001',
      passwordHash: hospPasswordHash,
      role: USER_ROLES.HOSPITAL,
      status: USER_STATUS.ACTIVE
    });

    await Hospital.create({
      userId: hospitalUser4._id,
      hospitalCode: 'HOSP-HYD-004',
      legalName: 'MetroCare Hospital',
      registrationNumber: 'HREG-TG-2026-619',
      address: 'Road No. 2, Banjara Hills',
      city: 'Hyderabad',
      state: 'Telangana',
      country: 'India',
      postalCode: '500034',
      latitude: 17.4156,
      longitude: 78.4357,
      phone: '+91 40 2335 8899',
      email: 'contact@metrocare.in'
    });

    console.log('✅ Indian Hospitals registered in Gurugram, Delhi, Bengaluru, and Hyderabad.');

    // 7. Seed Diverse Voluntary Donors with Valid Indian Geographic Coordinates
    const indianDonors = [
      {
        firstName: 'Rahul',
        lastName: 'Sharma',
        email: 'donor@example.com', // Primary demo donor
        phone: '+91 98765 11111',
        gender: 'MALE',
        bloodGroup: BLOOD_GROUPS.O_POSITIVE,
        rhFactor: 'POSITIVE',
        city: 'Gurugram',
        state: 'Haryana',
        postalCode: '122001',
        latitude: 28.4595,
        longitude: 77.0266,
        totalDonations: 6,
        verified: true,
        emergencyReady: true
      },
      {
        firstName: 'Priya',
        lastName: 'Verma',
        email: 'priya.verma@example.com',
        phone: '+91 98765 22222',
        gender: 'FEMALE',
        bloodGroup: BLOOD_GROUPS.A_POSITIVE,
        rhFactor: 'POSITIVE',
        city: 'New Delhi',
        state: 'Delhi',
        postalCode: '110001',
        latitude: 28.6304,
        longitude: 77.2177,
        totalDonations: 4,
        verified: true,
        emergencyReady: false
      },
      {
        firstName: 'Ayesha',
        lastName: 'Khan',
        email: 'ayesha.khan@example.com',
        phone: '+91 98765 33333',
        gender: 'FEMALE',
        bloodGroup: BLOOD_GROUPS.O_NEGATIVE,
        rhFactor: 'NEGATIVE',
        city: 'Mumbai',
        state: 'Maharashtra',
        postalCode: '400053',
        latitude: 19.1136,
        longitude: 72.8697,
        totalDonations: 7,
        verified: true,
        emergencyReady: true
      },
      {
        firstName: 'Ananya',
        lastName: 'Iyer',
        email: 'ananya.iyer.donor@example.com',
        phone: '+91 98765 44444',
        gender: 'FEMALE',
        bloodGroup: BLOOD_GROUPS.B_POSITIVE,
        rhFactor: 'POSITIVE',
        city: 'Bengaluru',
        state: 'Karnataka',
        postalCode: '560066',
        latitude: 12.9698,
        longitude: 77.7500,
        totalDonations: 5,
        verified: true,
        emergencyReady: false
      },
      {
        firstName: 'Karan',
        lastName: 'Mehta',
        email: 'karan.mehta.donor@example.com',
        phone: '+91 98765 55555',
        gender: 'MALE',
        bloodGroup: BLOOD_GROUPS.AB_POSITIVE,
        rhFactor: 'POSITIVE',
        city: 'Jaipur',
        state: 'Rajasthan',
        postalCode: '302015',
        latitude: 26.9124,
        longitude: 75.7873,
        totalDonations: 3,
        verified: false,
        emergencyReady: true
      }
    ];

    let primaryDonorDoc = null;
    let donorIndex = 1;

    for (const d of indianDonors) {
      const u = await User.create({
        firstName: d.firstName,
        lastName: d.lastName,
        email: d.email,
        phone: d.phone,
        passwordHash: donorPasswordHash,
        role: USER_ROLES.DONOR,
        status: USER_STATUS.ACTIVE,
        emailVerified: true
      });

      const donorDoc = await Donor.create({
        userId: u._id,
        donorCode: `DNR-IN-${String(donorIndex).padStart(4, '0')}`,
        dateOfBirth: new Date('1994-05-12'),
        gender: d.gender,
        bloodGroup: d.bloodGroup,
        rhFactor: d.rhFactor,
        city: d.city,
        state: d.state,
        country: 'India',
        postalCode: d.postalCode,
        latitude: d.latitude,
        longitude: d.longitude,
        donorStatus: DONOR_STATUS.ACTIVE,
        availabilityStatus: DONOR_AVAILABILITY.AVAILABLE,
        emergencyAvailability: d.emergencyReady,
        bloodGroupVerified: d.verified,
        totalDonations: d.totalDonations,
        donorConsent: true,
        privacyConsent: true
      });

      if (d.email === 'donor@example.com') {
        primaryDonorDoc = donorDoc;
      }
      donorIndex++;
    }

    console.log('✅ Realistic Indian voluntary donors seeded with verified ABO/Rh groups and GPS coordinates.');

    // 8. Seed Achievements
    const achievements = [
      { code: 'FIRST_DONATION', name: 'First Milestone Blood Hero', description: 'Completed your first voluntary blood donation in the network', points: 50, requirementType: 'DONATION_COUNT', requirementValue: 1 },
      { code: 'BRONZE_HERO', name: 'Bronze LifeSaver', description: 'Achieved 3 voluntary donations saving multiple lives', points: 150, requirementType: 'DONATION_COUNT', requirementValue: 3 },
      { code: 'SILVER_HERO', name: 'Silver Guardian', description: 'Completed 5 voluntary blood donations', points: 300, requirementType: 'DONATION_COUNT', requirementValue: 5 },
      { code: 'EMERGENCY_CHAMPION', name: 'Emergency Ready Champion', description: 'Enrolled and stood available for urgent emergency calls', points: 100, requirementType: 'EMERGENCY_OPT_IN', requirementValue: 1 }
    ];

    for (const a of achievements) {
      await Achievement.findOneAndUpdate({ code: a.code }, a, { upsert: true, new: true });
    }
    console.log('✅ Milestone Achievements seeded.');

    // 9. Seed Sample Indian Inpatient and Inventory for Immediate Demo Readiness
    const samplePatient = await Patient.create({
      patientCode: 'PAT-DEL-041',
      medicalRecordNumber: 'MRN-AIIMS-7712',
      hospitalId: hospital1._id,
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

    const now = new Date();
    const expiryPRBC = new Date(now.getTime() + 35 * 86400000);
    await BloodComponent.create({
      componentCode: 'PRBC-MUM-2026-0001',
      parentUnitId: new mongoose.Types.ObjectId(),
      donationId: new mongoose.Types.ObjectId(),
      donorId: primaryDonorDoc._id,
      bloodBankId: lifelineBB._id,
      branchId: lifelineMainBranch._id,
      componentType: 'PRBC',
      bloodGroup: 'O_POSITIVE',
      rhFactor: 'POSITIVE',
      volume: 300,
      preparationDate: now,
      expiryDate: expiryPRBC,
      status: 'AVAILABLE'
    });

    await BloodRequest.create({
      requestCode: 'REQ-GGM-2026-001',
      hospitalId: hospital1._id,
      patientId: samplePatient._id,
      requestedBy: hospitalUser1._id,
      bloodBankId: lifelineBB._id,
      bloodGroup: 'O_POSITIVE',
      rhFactor: 'POSITIVE',
      componentType: 'PRBC',
      unitsRequested: 2,
      unitsFulfilled: 0,
      urgency: 'CRITICAL',
      requiredBy: new Date(now.getTime() + 6 * 3600000),
      status: 'PENDING',
      notes: 'Emergency unit requisition for surgery scheduled in Gurugram'
    });

    if (primaryDonorDoc) {
      await Appointment.create({
        appointmentCode: 'APT-MUM-2026-01',
        donorId: primaryDonorDoc._id,
        bloodBankId: lifelineBB._id,
        branchId: lifelineMainBranch._id,
        appointmentDate: new Date(now.getTime() + 3 * 86400000),
        startTime: '10:30',
        endTime: '11:00',
        status: 'CONFIRMED',
        donationType: 'WHOLE_BLOOD'
      });
    }

    console.log('✅ Demo clinical pipeline primed with realistic patient, inventory, requisition, and appointment.');
    console.log('-------------------------------------------------------------');
    console.log('🌟 INDIA LOCALIZATION SEEDING COMPLETE 🌟');
    console.log('Seeded Demo Accounts (passwords set via SEED_*_PASSWORD env vars or local dev defaults):');
    console.log(' • Super Admin:       admin@bloodcare.in (Rajesh Menon) [or admin@example.com]');
    console.log(' • Blood Bank Admin:  admin@lifelineblood.in (Karan Mehta, Mumbai)');
    console.log(' • Staff Member:      staff@example.com (Amit Patel, Phlebotomist)');
    console.log(' • Lab Supervisor:    supervisor@lifelineblood.in (Vikram Rao)');
    console.log(' • Hospital Doctor:   hospital@example.com (Dr. Sneha Reddy, Delhi)');
    console.log(' • Voluntary Donor:   donor@example.com (Rahul Sharma, Gurugram)');
    console.log('-------------------------------------------------------------');
  } catch (error) {
    console.error('❌ Seeding failed with error:', error);
  } finally {
    await disconnectDatabase();
  }
};

seedDatabase();