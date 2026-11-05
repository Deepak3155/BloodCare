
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
  const { User, BloodBank, BloodBankBranch, Staff, Donor, Hospital } = require('./models');
  const bcrypt = require('bcrypt');
  
  const salt = await bcrypt.genSalt(10);
  const passwordHash = await bcrypt.hash('Password123!', salt);
  
  const admin = await User.create({ firstName: 'E2E', lastName: 'Admin', email: 'e2e_admin@example.com', phone: '+1000000001', passwordHash, role: 'SUPER_ADMIN', status: 'ACTIVE' });
  const bb = await BloodBank.create({ name: 'E2E Blood Bank', registrationNumber: 'E2E-001', licenseNumber: 'E2E-LIC', address: '1 E2E', city: 'E2E City', state: 'E2E State', country: 'E2E Country', postalCode: '00001', contactPhone: '+1', contactEmail: 'bb@e2e.com', createdBy: admin._id });
  const bbBranch = await BloodBankBranch.create({ bloodBankId: bb._id, name: 'E2E Branch', branchCode: 'E2E-B1', address: '1 E2E', city: 'E2E', state: 'E2E', country: 'E2E', postalCode: '00001' });
  const staffUser = await User.create({ firstName: 'E2E', lastName: 'Staff', email: 'e2e_staff@example.com', phone: '+1000000002', passwordHash, role: 'STAFF', status: 'ACTIVE', bloodBankId: bb._id, branchId: bbBranch._id });
  await Staff.create({ userId: staffUser._id, employeeId: 'E2E-EMP1', bloodBankId: bb._id, branchId: bbBranch._id, designation: 'Nurse', department: 'Collection' });
  const donorUser = await User.create({ firstName: 'E2E', lastName: 'Donor', email: 'e2e_donor@example.com', phone: '+1000000003', passwordHash, role: 'DONOR', status: 'ACTIVE' });
  await Donor.create({ userId: donorUser._id, donorCode: 'E2E-DON1', dateOfBirth: new Date('1990-01-01'), gender: 'MALE', bloodGroup: 'O_POSITIVE', rhFactor: 'POSITIVE', city: 'E2E City', state: 'E2E State', postalCode: '00001', donorStatus: 'ACTIVE', availabilityStatus: 'AVAILABLE', donorConsent: true, privacyConsent: true });
  const hospitalUser = await User.create({ firstName: 'E2E', lastName: 'Hospital', email: 'e2e_hospital@example.com', phone: '+1000000004', passwordHash, role: 'HOSPITAL', status: 'ACTIVE' });
  await Hospital.create({ userId: hospitalUser._id, hospitalCode: 'E2E-HOS1', legalName: 'E2E Hospital', registrationNumber: 'E2E-HOS1', address: 'E2E', city: 'E2E', state: 'E2E', country: 'E2E', postalCode: '00001', phone: '+1', email: 'hos@e2e.com' });
  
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
