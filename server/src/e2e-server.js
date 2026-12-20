
const Module = require('module');
const originalRequire = Module.prototype.require;
Module.prototype.require = function(id) {
  if (id === 'razorpay') {
    return class RazorpayMock {
      constructor(options) {
        this.orders = {
          create: async (opts) => ({
            id: 'order_mock_deterministic_e2e_123',
            amount: opts.amount,
            currency: opts.currency,
            status: 'created',
            receipt: opts.receipt
          })
        };
      }
    };
  }
  return originalRequire.apply(this, arguments);
};

const { MongoMemoryReplSet } = require('mongodb-memory-server');
const mongoose = require('mongoose');

// Mock Razorpay before starting app
process.env.PAYMENT_PROVIDER = 'RAZORPAY';
process.env.PAYMENT_PROVIDER_KEY_ID = 'rzp_test_mock';
process.env.PAYMENT_PROVIDER_KEY_SECRET = 'rzp_test_secret_e2e';
process.env.PAYMENT_WEBHOOK_SECRET = 'whsec_e2e';
process.env.PAYMENT_PROVIDER_KEY_ID = 'rzp_test_e2e';
process.env.PAYMENT_PROVIDER_KEY_SECRET = 'rzp_test_secret_e2e';
process.env.PAYMENT_WEBHOOK_SECRET = 'whsec_e2e';
process.env.JWT_ACCESS_SECRET = 'test_access_secret_123';
process.env.JWT_REFRESH_SECRET = 'test_refresh_secret_123';
process.env.NODE_ENV = 'test';
process.env.PORT = '5001';
process.env.CLIENT_URL = 'http://localhost:3001';

(async () => {
  console.log('Starting E2E Mongo Memory Server...');
  const mongoServer = await MongoMemoryReplSet.create({ replSet: { count: 1, storageEngine: 'wiredTiger' }, binary: { version: '7.0.14' } });
  process.env.MONGODB_URI = mongoServer.getUri();
  
  const { connectDatabase } = require('./config/database');
  const app = require('./app');
  
  await connectDatabase();
  console.log('Connected to E2E MongoDB.');
  
  // Seed the E2E DB using existing seed logic, modified for E2E
  const { User, BloodBank, BloodBankBranch, Staff, Donor, Hospital, Patient, BloodComponent, BloodRequest, SystemSetting } = require('./models');
  const bcrypt = require('bcrypt');
  
  const salt = await bcrypt.genSalt(10);
  const passwordHash = await bcrypt.hash('Password123!', salt);
  
  const admin = await User.create({ firstName: 'Rajesh', lastName: 'Menon', email: 'e2e_admin@example.com', phone: '+91 98765 00001', passwordHash, role: 'SUPER_ADMIN', status: 'ACTIVE' });
  const bb = await BloodBank.create({ name: 'LifeLine Blood Centre', registrationNumber: 'E2E-001', licenseNumber: 'E2E-LIC', address: 'Andheri West', city: 'Mumbai', state: 'Maharashtra', country: 'India', postalCode: '400053', contactPhone: '+91 22 2673 4500', contactEmail: 'bb@lifelineblood.in', createdBy: admin._id });
  const bbBranch = await BloodBankBranch.create({ bloodBankId: bb._id, name: 'Andheri Main Branch', branchCode: 'E2E-B1', address: 'Andheri West', city: 'Mumbai', state: 'Maharashtra', country: 'India', postalCode: '400053' });
  const staffUser = await User.create({ firstName: 'Amit', lastName: 'Patel', email: 'e2e_staff@example.com', phone: '+91 98765 00002', passwordHash, role: 'STAFF', status: 'ACTIVE', bloodBankId: bb._id, branchId: bbBranch._id });
  await Staff.create({ userId: staffUser._id, employeeId: 'E2E-EMP1', bloodBankId: bb._id, branchId: bbBranch._id, designation: 'Staff Phlebotomist', department: 'Collection' });
  const donorUser = await User.create({ firstName: 'Rahul', lastName: 'Sharma', email: 'e2e_donor@example.com', phone: '+91 98765 00003', passwordHash, role: 'DONOR', status: 'ACTIVE' });
  const donor = await Donor.create({ userId: donorUser._id, donorCode: 'E2E-DON1', dateOfBirth: new Date('1990-01-01'), gender: 'MALE', bloodGroup: 'O_POSITIVE', rhFactor: 'POSITIVE', city: 'Gurugram', state: 'Haryana', postalCode: '122001', donorStatus: 'ACTIVE', availabilityStatus: 'AVAILABLE', donorConsent: true, privacyConsent: true });
  const hospitalUser = await User.create({ firstName: 'Arjun', lastName: 'Singh', email: 'e2e_hospital@example.com', phone: '+91 98765 00004', passwordHash, role: 'HOSPITAL', status: 'ACTIVE' });
  const hospital = await Hospital.create({ userId: hospitalUser._id, hospitalCode: 'E2E-HOS1', legalName: 'CityCare Multispeciality Hospital', registrationNumber: 'E2E-HOS1', address: 'Sector 44', city: 'Gurugram', state: 'Haryana', country: 'India', postalCode: '122003', phone: '+91 124 499 1100', email: 'contact@citycarehospital.in' });

  const patient = await Patient.create({
    patientCode: 'E2E-PAT1',
    hospitalId: hospital._id,
    firstName: 'Vikram',
    lastName: 'Rao',
    gender: 'MALE',
    dateOfBirth: new Date('1995-01-01'),
    bloodGroup: 'O_POSITIVE',
    rhFactor: 'POSITIVE'
  });

  await BloodComponent.create({
    componentCode: 'E2E-COMP-01',
    parentUnitId: new mongoose.Types.ObjectId(),
    donationId: new mongoose.Types.ObjectId(),
    donorId: donor._id,
    bloodBankId: bb._id,
    branchId: bbBranch._id,
    componentType: 'PRBC',
    bloodGroup: 'O_POSITIVE',
    rhFactor: 'POSITIVE',
    volume: 250,
    preparationDate: new Date(),
    expiryDate: new Date(Date.now() + 30 * 86400000),
    status: 'AVAILABLE'
  });

  await BloodRequest.create({
    requestCode: 'E2E-REQ-001',
    hospitalId: hospital._id,
    patientId: patient._id,
    requestedBy: hospitalUser._id,
    bloodBankId: bb._id,
    branchId: bbBranch._id,
    bloodGroup: 'O_POSITIVE',
    rhFactor: 'POSITIVE',
    componentType: 'PRBC',
    unitsRequested: 1,
    requiredBy: new Date(Date.now() + 86400000),
    status: 'PENDING'
  });

  await SystemSetting.create({
    settingKey: 'RESERVATION_EXPIRY_HOURS',
    settingValue: 24,
    dataType: 'NUMBER',
    bloodBankId: null,
    description: 'Default reservation duration'
  });
  
  console.log('E2E Database seeded.');

  
  // E2E test-only signature generation
  const crypto = require('crypto');
  app.post('/api/v1/e2e/mock-signature', require('express').json(), (req, res) => {
    const { orderId, paymentId } = req.body;
    const signature = crypto.createHmac('sha256', process.env.PAYMENT_PROVIDER_KEY_SECRET)
                            .update(orderId + '|' + paymentId)
                            .digest('hex');
    res.json({ signature });
  });

  app.listen(process.env.PORT, () => {
    console.log(`E2E Backend listening on port ${process.env.PORT}`);
  });
})();
