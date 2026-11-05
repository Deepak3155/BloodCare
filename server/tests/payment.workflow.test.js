const mongoose = require('mongoose');
const request = require('supertest');
const app = require('../src/app');
const { User, MonetaryDonation, PaymentTransaction, Sequence, AuditLog, Notification } = require('../src/models');
const { PAYMENT_STATUS } = require('../src/constants');
const bcrypt = require('bcrypt');
const { startMongo, stopMongo, clearDatabase } = require('./helpers/mongoTestServer');
const testProvider = require('../src/services/paymentProvider.service');

jest.setTimeout(120000);

let userAToken, userBToken;
let userA, userB;

const setupData = async () => {
  await clearDatabase();
  await Sequence.create({ _id: 'MonetaryDonationCode', sequence_value: 0 });
  await Sequence.create({ _id: 'PaymentTransactionCode', sequence_value: 0 });
  
  const salt = await bcrypt.genSalt(10);
  const hashedPassword = await bcrypt.hash('Password123', salt);
  
  userA = await User.create({
    firstName: 'User', lastName: 'A', email: 'a@test.com', phone: '111', passwordHash: hashedPassword, role: 'DONOR', status: 'ACTIVE'
  });
  
  userB = await User.create({
    firstName: 'User', lastName: 'B', email: 'b@test.com', phone: '222', passwordHash: hashedPassword, role: 'DONOR', status: 'ACTIVE'
  });
  
  const loginA = await request(app).post('/api/v1/auth/login').send({ email: 'a@test.com', password: 'Password123' });
  userAToken = loginA.body.data.accessToken;

  const loginB = await request(app).post('/api/v1/auth/login').send({ email: 'b@test.com', password: 'Password123' });
  userBToken = loginB.body.data.accessToken;
};

beforeAll(async () => {
  await startMongo();
});

afterAll(async () => {
  await mongoose.disconnect();
  await stopMongo();
});

beforeEach(async () => {
  await setupData();
});

describe('Payment and Monetary Donation Workflow (Phase 16)', () => {
  
  it('1. valid monetary donation creation', async () => {
    const res = await request(app).post('/api/v1/monetary-donations').set('Authorization', `Bearer ${userAToken}`).send({
      amount: 5000, // $50.00
      currency: 'USD'
    });
    expect(res.status).toBe(201);
    expect(res.body.data.donationCode).toBeDefined();
    expect(res.body.data.amount).toBe(5000);
    expect(res.body.data.status).toBe('PENDING');
  });

  it('2. invalid amount rejected', async () => {
    const res = await request(app).post('/api/v1/monetary-donations').set('Authorization', `Bearer ${userAToken}`).send({
      amount: -10, currency: 'USD'
    });
    expect(res.status).toBe(400);
  });

  it('3. invalid currency rejected', async () => {
    const res = await request(app).post('/api/v1/monetary-donations').set('Authorization', `Bearer ${userAToken}`).send({
      amount: 1000, currency: 'US' // Requires 3 length
    });
    expect(res.status).toBe(400);
  });

  it('4. donor ownership cannot be injected', async () => {
    const res = await request(app).post('/api/v1/monetary-donations').set('Authorization', `Bearer ${userAToken}`).send({
      amount: 1000, currency: 'USD', donorUserId: userB._id.toString()
    });
    expect(res.status).toBe(400); // Zod blocks extra fields
  });

  it('5. user can access only own donation', async () => {
    const resCreate = await request(app).post('/api/v1/monetary-donations').set('Authorization', `Bearer ${userAToken}`).send({
      amount: 1000, currency: 'USD'
    });
    const donationId = resCreate.body.data._id;
    
    const resGet = await request(app).get(`/api/v1/monetary-donations/${donationId}`).set('Authorization', `Bearer ${userAToken}`);
    expect(resGet.status).toBe(200);
    expect(resGet.body.data.amount).toBe(1000);
  });

  it('6. cross-user donation access rejected', async () => {
    const resCreate = await request(app).post('/api/v1/monetary-donations').set('Authorization', `Bearer ${userAToken}`).send({
      amount: 1000, currency: 'USD'
    });
    const donationId = resCreate.body.data._id;
    
    const resGet = await request(app).get(`/api/v1/monetary-donations/${donationId}`).set('Authorization', `Bearer ${userBToken}`);
    expect(resGet.status).toBe(404);
  });

  it('7. payment initiation creates correct PaymentTransaction', async () => {
    const resCreate = await request(app).post('/api/v1/monetary-donations').set('Authorization', `Bearer ${userAToken}`).send({
      amount: 1000, currency: 'USD'
    });
    const donationId = resCreate.body.data._id;
    
    const resPay = await request(app).post(`/api/v1/monetary-donations/${donationId}/pay`).set('Authorization', `Bearer ${userAToken}`);
    expect(resPay.status).toBe(200);
    expect(resPay.body.data.transaction).toBeDefined();
    expect(resPay.body.data.transaction.status).toBe('PENDING');
    expect(resPay.body.data.donation.paymentTransactionId).toBe(resPay.body.data.transaction._id);
  });

  it('8. payment provider abstraction invoked correctly', async () => {
    const resCreate = await request(app).post('/api/v1/monetary-donations').set('Authorization', `Bearer ${userAToken}`).send({
      amount: 1000, currency: 'USD'
    });
    const donationId = resCreate.body.data._id;
    
    const resPay = await request(app).post(`/api/v1/monetary-donations/${donationId}/pay`).set('Authorization', `Bearer ${userAToken}`);
    expect(resPay.body.data.providerData).toBeDefined();
    expect(resPay.body.data.providerData.providerOrderId).toBeDefined();
  });

  it('9. client cannot force SUCCESS status', async () => {
    const resCreate = await request(app).post('/api/v1/monetary-donations').set('Authorization', `Bearer ${userAToken}`).send({
      amount: 1000, currency: 'USD', status: 'COMPLETED'
    });
    expect(resCreate.status).toBe(400); // Strict Zod schema prevents status injection
  });

  it('10. valid provider verification succeeds', async () => {
    const resCreate = await request(app).post('/api/v1/monetary-donations').set('Authorization', `Bearer ${userAToken}`).send({
      amount: 1000, currency: 'USD'
    });
    const resPay = await request(app).post(`/api/v1/monetary-donations/${resCreate.body.data._id}/pay`).set('Authorization', `Bearer ${userAToken}`);
    
    const providerOrderId = resPay.body.data.providerData.providerOrderId;
    const providerPaymentId = 'PAY_123';
    const providerSignature = testProvider.generateTestSignature(providerOrderId, providerPaymentId);
    
    const txnId = resPay.body.data.transaction.transactionId;
    
    const resVerify = await request(app).post(`/api/v1/payments/${txnId}/verify`).set('Authorization', `Bearer ${userAToken}`).send({
      providerOrderId, providerPaymentId, providerSignature
    });
    
    expect(resVerify.status).toBe(200);
    expect(resVerify.body.data.transaction.status).toBe('SUCCESS');
    expect(resVerify.body.data.donation.status).toBe('COMPLETED');
  });

  it('11. failed provider verification fails safely', async () => {
    const resCreate = await request(app).post('/api/v1/monetary-donations').set('Authorization', `Bearer ${userAToken}`).send({
      amount: 1000, currency: 'USD'
    });
    const resPay = await request(app).post(`/api/v1/monetary-donations/${resCreate.body.data._id}/pay`).set('Authorization', `Bearer ${userAToken}`);
    const txnId = resPay.body.data.transaction.transactionId;
    
    const resVerify = await request(app).post(`/api/v1/payments/${txnId}/verify`).set('Authorization', `Bearer ${userAToken}`).send({
      providerOrderId: 'TEST', providerPaymentId: 'PAY', providerSignature: 'INVALID'
    });
    
    expect(resVerify.status).toBe(200);
    expect(resVerify.body.data.transaction.status).toBe('FAILED');
    expect(resVerify.body.data.donation.status).toBe('FAILED');
  });

  it('12. successful payment updates MonetaryDonation correctly', async () => {
    const resCreate = await request(app).post('/api/v1/monetary-donations').set('Authorization', `Bearer ${userAToken}`).send({
      amount: 1000, currency: 'USD'
    });
    const resPay = await request(app).post(`/api/v1/monetary-donations/${resCreate.body.data._id}/pay`).set('Authorization', `Bearer ${userAToken}`);
    const providerOrderId = resPay.body.data.providerData.providerOrderId;
    const providerPaymentId = 'PAY_123';
    const providerSignature = testProvider.generateTestSignature(providerOrderId, providerPaymentId);
    const txnId = resPay.body.data.transaction.transactionId;
    await request(app).post(`/api/v1/payments/${txnId}/verify`).set('Authorization', `Bearer ${userAToken}`).send({
      providerOrderId, providerPaymentId, providerSignature
    });
    
    const donation = await MonetaryDonation.findById(resCreate.body.data._id);
    expect(donation.status).toBe('COMPLETED');
  });

  it('13. successful payment creates notification', async () => {
    const resCreate = await request(app).post('/api/v1/monetary-donations').set('Authorization', `Bearer ${userAToken}`).send({
      amount: 1000, currency: 'USD'
    });
    const resPay = await request(app).post(`/api/v1/monetary-donations/${resCreate.body.data._id}/pay`).set('Authorization', `Bearer ${userAToken}`);
    const providerOrderId = resPay.body.data.providerData.providerOrderId;
    const providerPaymentId = 'PAY_123';
    const providerSignature = testProvider.generateTestSignature(providerOrderId, providerPaymentId);
    await request(app).post(`/api/v1/payments/${resPay.body.data.transaction.transactionId}/verify`).set('Authorization', `Bearer ${userAToken}`).send({
      providerOrderId, providerPaymentId, providerSignature
    });
    
    const notification = await Notification.findOne({ relatedEntityId: resCreate.body.data._id });
    expect(notification).not.toBeNull();
    expect(notification.type).toBe('PAYMENT_SUCCESS');
  });

  it('14. successful payment creates audit event', async () => {
    const resCreate = await request(app).post('/api/v1/monetary-donations').set('Authorization', `Bearer ${userAToken}`).send({
      amount: 1000, currency: 'USD'
    });
    const resPay = await request(app).post(`/api/v1/monetary-donations/${resCreate.body.data._id}/pay`).set('Authorization', `Bearer ${userAToken}`);
    const providerOrderId = resPay.body.data.providerData.providerOrderId;
    const providerPaymentId = 'PAY_123';
    const providerSignature = testProvider.generateTestSignature(providerOrderId, providerPaymentId);
    await request(app).post(`/api/v1/payments/${resPay.body.data.transaction.transactionId}/verify`).set('Authorization', `Bearer ${userAToken}`).send({
      providerOrderId, providerPaymentId, providerSignature
    });
    
    const audit = await AuditLog.findOne({ action: 'PAYMENT_VERIFIED', entityId: resPay.body.data.transaction._id });
    expect(audit).not.toBeNull();
  });

  it('15. duplicate verification is idempotent', async () => {
    const resCreate = await request(app).post('/api/v1/monetary-donations').set('Authorization', `Bearer ${userAToken}`).send({
      amount: 1000, currency: 'USD'
    });
    const resPay = await request(app).post(`/api/v1/monetary-donations/${resCreate.body.data._id}/pay`).set('Authorization', `Bearer ${userAToken}`);
    const providerOrderId = resPay.body.data.providerData.providerOrderId;
    const providerPaymentId = 'PAY_123';
    const providerSignature = testProvider.generateTestSignature(providerOrderId, providerPaymentId);
    
    await request(app).post(`/api/v1/payments/${resPay.body.data.transaction.transactionId}/verify`).set('Authorization', `Bearer ${userAToken}`).send({
      providerOrderId, providerPaymentId, providerSignature
    });
    
    // Call verify again
    const resVerify2 = await request(app).post(`/api/v1/payments/${resPay.body.data.transaction.transactionId}/verify`).set('Authorization', `Bearer ${userAToken}`).send({
      providerOrderId, providerPaymentId, providerSignature
    });
    
    expect(resVerify2.status).toBe(200);
    expect(resVerify2.body.data.transaction.status).toBe('SUCCESS');
    
    const count = await Notification.countDocuments({ relatedEntityId: resCreate.body.data._id });
    expect(count).toBe(1); // Idempotent side-effects
  });

  it('16. concurrent verification exactly one winner', async () => {
    const resCreate = await request(app).post('/api/v1/monetary-donations').set('Authorization', `Bearer ${userAToken}`).send({
      amount: 1000, currency: 'USD'
    });
    const resPay = await request(app).post(`/api/v1/monetary-donations/${resCreate.body.data._id}/pay`).set('Authorization', `Bearer ${userAToken}`);
    const providerOrderId = resPay.body.data.providerData.providerOrderId;
    const providerPaymentId = 'PAY_123';
    const providerSignature = testProvider.generateTestSignature(providerOrderId, providerPaymentId);
    
    const p1 = request(app).post(`/api/v1/payments/${resPay.body.data.transaction.transactionId}/verify`).set('Authorization', `Bearer ${userAToken}`).send({
      providerOrderId, providerPaymentId, providerSignature
    });
    
    const p2 = request(app).post(`/api/v1/payments/${resPay.body.data.transaction.transactionId}/verify`).set('Authorization', `Bearer ${userAToken}`).send({
      providerOrderId, providerPaymentId, providerSignature
    });
    
    await Promise.all([p1, p2]);
    const count = await Notification.countDocuments({ relatedEntityId: resCreate.body.data._id });
    expect(count).toBe(1);
  });

  it('17. transaction rollback', async () => {
    // If notification fails, the whole verification should rollback
    const notificationService = require('../src/services/notification.service');
    const spy = jest.spyOn(notificationService, 'createNotification').mockRejectedValue(new Error('MOCK_ROLLBACK'));
    
    const resCreate = await request(app).post('/api/v1/monetary-donations').set('Authorization', `Bearer ${userAToken}`).send({
      amount: 1000, currency: 'USD'
    });
    const resPay = await request(app).post(`/api/v1/monetary-donations/${resCreate.body.data._id}/pay`).set('Authorization', `Bearer ${userAToken}`);
    const providerOrderId = resPay.body.data.providerData.providerOrderId;
    const providerPaymentId = 'PAY_123';
    const providerSignature = testProvider.generateTestSignature(providerOrderId, providerPaymentId);
    
    await request(app).post(`/api/v1/payments/${resPay.body.data.transaction.transactionId}/verify`).set('Authorization', `Bearer ${userAToken}`).send({
      providerOrderId, providerPaymentId, providerSignature
    });
    
    const txn = await PaymentTransaction.findById(resPay.body.data.transaction._id);
    expect(txn.status).toBe('PENDING'); // Rolled back from SUCCESS
    spy.mockRestore();
  });

  it('18. payment history isolation', async () => {
    await request(app).post('/api/v1/monetary-donations').set('Authorization', `Bearer ${userAToken}`).send({ amount: 1000, currency: 'USD' });
    await request(app).post('/api/v1/monetary-donations').set('Authorization', `Bearer ${userBToken}`).send({ amount: 2000, currency: 'USD' });
    
    const resA = await request(app).get('/api/v1/monetary-donations').set('Authorization', `Bearer ${userAToken}`);
    expect(resA.body.data.donations.length).toBe(1);
    expect(resA.body.data.donations[0].amount).toBe(1000);
  });

  it('19. payment detail ownership', async () => {
    const resCreate = await request(app).post('/api/v1/monetary-donations').set('Authorization', `Bearer ${userAToken}`).send({ amount: 1000, currency: 'USD' });
    const resPay = await request(app).post(`/api/v1/monetary-donations/${resCreate.body.data._id}/pay`).set('Authorization', `Bearer ${userAToken}`);
    const txnId = resPay.body.data.transaction._id;
    
    const resGet = await request(app).get(`/api/v1/payments/${txnId}`).set('Authorization', `Bearer ${userBToken}`);
    expect(resGet.status).toBe(404);
  });

  it('20. receipt/reference uniqueness if supported', async () => {
    const res1 = await request(app).post('/api/v1/monetary-donations').set('Authorization', `Bearer ${userAToken}`).send({ amount: 1000, currency: 'USD' });
    const res2 = await request(app).post('/api/v1/monetary-donations').set('Authorization', `Bearer ${userAToken}`).send({ amount: 1000, currency: 'USD' });
    expect(res1.body.data.donationCode).not.toBe(res2.body.data.donationCode);
  });

  it('21. payment secret/sensitive data is not exposed', async () => {
    // Audit logs for payment events should not contain credentials
    const audits = await AuditLog.find({ action: { $in: ['PAYMENT_INITIATED', 'PAYMENT_VERIFIED'] } });
    for (let audit of audits) {
      const details = JSON.stringify(audit.details);
      expect(details).not.toMatch(/TEST_SECRET/i);
    }
  });

  it('22. failed payment does not generate a successful receipt', async () => {
    const resCreate = await request(app).post('/api/v1/monetary-donations').set('Authorization', `Bearer ${userAToken}`).send({ amount: 1000, currency: 'USD' });
    const resPay = await request(app).post(`/api/v1/monetary-donations/${resCreate.body.data._id}/pay`).set('Authorization', `Bearer ${userAToken}`);
    const txnId = resPay.body.data.transaction.transactionId;
    
    await request(app).post(`/api/v1/payments/${txnId}/verify`).set('Authorization', `Bearer ${userAToken}`).send({
      providerOrderId: 'TEST', providerPaymentId: 'PAY', providerSignature: 'INVALID'
    });
    
    const donation = await MonetaryDonation.findById(resCreate.body.data._id);
    expect(donation.status).toBe('FAILED');
    expect(donation.receiptRequired).toBe(false);
  });

  it('23. repeated failed verification is safe', async () => {
    const resCreate = await request(app).post('/api/v1/monetary-donations').set('Authorization', `Bearer ${userAToken}`).send({ amount: 1000, currency: 'USD' });
    const resPay = await request(app).post(`/api/v1/monetary-donations/${resCreate.body.data._id}/pay`).set('Authorization', `Bearer ${userAToken}`);
    const txnId = resPay.body.data.transaction.transactionId;
    
    const p1 = request(app).post(`/api/v1/payments/${txnId}/verify`).set('Authorization', `Bearer ${userAToken}`).send({
      providerOrderId: 'TEST', providerPaymentId: 'PAY', providerSignature: 'INVALID'
    });
    const p2 = request(app).post(`/api/v1/payments/${txnId}/verify`).set('Authorization', `Bearer ${userAToken}`).send({
      providerOrderId: 'TEST', providerPaymentId: 'PAY', providerSignature: 'INVALID'
    });
    
    await Promise.all([p1, p2]);
    const txn = await PaymentTransaction.findOne({ transactionId: txnId });
    expect(txn.status).toBe('FAILED');
  });

  it('24. provider reference uniqueness/concurrency', async () => {
    const resCreate = await request(app).post('/api/v1/monetary-donations').set('Authorization', `Bearer ${userAToken}`).send({ amount: 1000, currency: 'USD' });
    const p1 = request(app).post(`/api/v1/monetary-donations/${resCreate.body.data._id}/pay`).set('Authorization', `Bearer ${userAToken}`);
    const p2 = request(app).post(`/api/v1/monetary-donations/${resCreate.body.data._id}/pay`).set('Authorization', `Bearer ${userAToken}`);
    
    // We expect one to succeed and one to fail OR both to be distinct (if they both fire).
    // The requirement says "verify donation is payable".
    const [r1, r2] = await Promise.all([p1, p2]);
    const statuses = [r1.status, r2.status];
    expect(statuses.filter(s => s === 200).length).toBe(1);
    expect(statuses.filter(s => s !== 200).length).toBe(1);
  });

});
