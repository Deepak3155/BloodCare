const mongoose = require('mongoose');
const request = require('supertest');
const crypto = require('crypto');

const { User, MonetaryDonation, PaymentTransaction, Sequence, AuditLog, Notification, WebhookEvent } = require('../src/models');
const { PAYMENT_STATUS } = require('../src/constants');
const bcrypt = require('bcrypt');
const { startMongo, stopMongo, clearDatabase } = require('./helpers/mongoTestServer');

jest.setTimeout(120000);

let mockCreateOrder = jest.fn((opts) => Promise.resolve({
  id: `order_mock_${Math.random().toString(36).substring(7)}`,
  amount: opts.amount,
  currency: opts.currency,
  status: 'created',
  receipt: opts.receipt
}));

process.env.PAYMENT_PROVIDER = 'RAZORPAY';
process.env.PAYMENT_PROVIDER_KEY_ID = 'rzp_mock';
process.env.PAYMENT_PROVIDER_KEY_SECRET = 'rzp_mock_secret';
process.env.PAYMENT_WEBHOOK_SECRET = 'whsec_mock';
const app = require('../src/app');
jest.mock('razorpay', () => {
  return jest.fn().mockImplementation(() => {
    return {
      orders: {
        create: mockCreateOrder
      }
    };
  });
});

let userToken;
let user;

const generateWebhookSignature = (payloadString, secret) => {
  return crypto.createHmac('sha256', secret).update(payloadString).digest('hex');
};

const generateClientSignature = (orderId, paymentId, secret) => {
  return crypto.createHmac('sha256', secret).update(orderId + '|' + paymentId).digest('hex');
};

beforeAll(async () => {
  process.env.PAYMENT_PROVIDER = 'RAZORPAY';
  process.env.PAYMENT_PROVIDER_KEY_ID = 'rzp_test_mock';
  process.env.PAYMENT_PROVIDER_KEY_SECRET = 'rzp_secret_mock';
  process.env.PAYMENT_WEBHOOK_SECRET = 'whsec_mock';

  await startMongo();
});

afterAll(async () => {
  delete process.env.PAYMENT_PROVIDER;
  await stopMongo();
});

beforeEach(async () => {
  await clearDatabase();
  await Sequence.create({ _id: 'MonetaryDonationCode', sequence_value: 0 });
  await Sequence.create({ _id: 'PaymentTransactionCode', sequence_value: 0 });
  
  const salt = await bcrypt.genSalt(10);
  const hashedPassword = await bcrypt.hash('Password123', salt);
  
  user = await User.create({
    firstName: 'Razor', lastName: 'User', email: 'rzp@test.com', phone: '111', passwordHash: hashedPassword, role: 'DONOR', status: 'ACTIVE'
  });
  
  const loginRes = await request(app).post('/api/v1/auth/login').send({ email: 'rzp@test.com', password: 'Password123' });
  if(!loginRes.body.data) console.log(loginRes.body); userToken = loginRes.body.data.accessToken;
  mockCreateOrder.mockClear();
});

describe('Razorpay Provider Integration & Webhook Hardening (Phase 22 Iteration 3)', () => {

  it('1. Razorpay provider creates a sandbox order originating strictly from authoritative MonetaryDonation amount', async () => {
    const donRes = await request(app)
      .post('/api/v1/monetary-donations')
      .set('Authorization', `Bearer ${userToken}`)
      .send({ amount: 50000, currency: 'USD', currency: 'USD', purpose: 'GENERAL_FUND' });
if(!donRes.body.data) console.log('DONRES ERROR', donRes.body);

      
    const initiateRes = await request(app)
      .post(`/api/v1/monetary-donations/${donRes.body.data?._id}/pay`)
      .set('Authorization', `Bearer ${userToken}`)
      .send({ amount: 1 }); 
      
    expect(initiateRes.status).toBe(200);
    expect(initiateRes.body.data.providerData.providerOrderId).toMatch(/^order_mock_/);
    
    expect(mockCreateOrder).toHaveBeenCalledWith(expect.objectContaining({
      amount: 50000,
      currency: 'USD'
    }));
  });

  it('2. Critical Failure Case: Processing failure rolls back transaction & safely allows retry', async () => {
    const donRes = await request(app)
      .post('/api/v1/monetary-donations')
      .set('Authorization', `Bearer ${userToken}`)
      .send({ amount: 50000, currency: 'USD' });
if(!donRes.body.data) console.log('DONRES ERROR', donRes.body);

      
    const initRes = await request(app)
      .post(`/api/v1/monetary-donations/${donRes.body.data?._id}/pay`)
      .set('Authorization', `Bearer ${userToken}`);
      
    const orderId = initRes.body.data.providerData.providerOrderId;
    const paymentId = 'pay_mock_fail_retry';
    
    const payloadStr = JSON.stringify({
      event: 'payment.captured',
      payload: { payment: { entity: { id: paymentId, order_id: orderId } } }
    });
    const signature = generateWebhookSignature(payloadStr, 'whsec_mock');
    
    const saveSpy = jest.spyOn(PaymentTransaction.prototype, 'save').mockImplementationOnce(() => {
      throw new Error('Simulated Database Failure');
    });

    const whResFail = await request(app)
      .post('/api/v1/payments/webhooks/razorpay')
      .set('x-razorpay-signature', signature)
      .set('x-razorpay-event-id', 'event_fail_retry')
      .set('Content-Type', 'application/json')
      .send(payloadStr); 
      
    expect(whResFail.status).toBe(500); 
    saveSpy.mockRestore();

    let whEvent = await WebhookEvent.findOne({ eventId: 'event_fail_retry' });
    expect(whEvent.status).toBe('FAILED');
    expect(whEvent.errorInformation).toBe('Simulated Database Failure');
    
    let txn = await PaymentTransaction.findOne({ transactionId: initRes.body.data.transaction.transactionId });
    expect(txn.status).toBe('PENDING');

    const whResSuccess = await request(app)
      .post('/api/v1/payments/webhooks/razorpay')
      .set('x-razorpay-signature', signature)
      .set('x-razorpay-event-id', 'event_fail_retry_2') 
      .set('Content-Type', 'application/json')
      .send(payloadStr);
      
    expect(whResSuccess.status).toBe(200);
    
    txn = await PaymentTransaction.findOne({ transactionId: initRes.body.data.transaction.transactionId });
    expect(txn.status).toBe('SUCCESS');
    
    const audits = await AuditLog.countDocuments({ entityId: txn._id, action: 'PAYMENT_VERIFIED_WEBHOOK' });
    expect(audits).toBe(1);
  });

  it('3. Duplicate webhook sequential and concurrent delivery', async () => {
    const donRes = await request(app)
      .post('/api/v1/monetary-donations')
      .set('Authorization', `Bearer ${userToken}`)
      .send({ amount: 50000, currency: 'USD' });
if(!donRes.body.data) console.log('DONRES ERROR', donRes.body);

      
    const initRes = await request(app)
      .post(`/api/v1/monetary-donations/${donRes.body.data?._id}/pay`)
      .set('Authorization', `Bearer ${userToken}`);
      
    const orderId = initRes.body.data.providerData.providerOrderId;
    const paymentId = 'pay_mock_dup';
    
    const payloadStr = JSON.stringify({
      event: 'payment.captured',
      payload: { payment: { entity: { id: paymentId, order_id: orderId } } }
    });
    const signature = generateWebhookSignature(payloadStr, 'whsec_mock');
    
    const req1 = request(app).post('/api/v1/payments/webhooks/razorpay')
      .set('x-razorpay-signature', signature).set('x-razorpay-event-id', 'event_dup_concurrent').set('Content-Type', 'application/json').send(payloadStr);
    const req2 = request(app).post('/api/v1/payments/webhooks/razorpay')
      .set('x-razorpay-signature', signature).set('x-razorpay-event-id', 'event_dup_concurrent').set('Content-Type', 'application/json').send(payloadStr);
      
    const [res1, res2] = await Promise.all([req1, req2]);
    expect([res1.status, res2.status]).toContain(200);
    
    const txn = await PaymentTransaction.findOne({ transactionId: initRes.body.data.transaction.transactionId });
    expect(txn.status).toBe('SUCCESS');
    
    const audits = await AuditLog.countDocuments({ entityId: txn._id, action: 'PAYMENT_VERIFIED_WEBHOOK' });
    expect(audits).toBe(1);
    
    const notifications = await Notification.countDocuments({ relatedEntityId: donRes.body.data._id, type: 'PAYMENT_SUCCESS' });
    if(notifications !== 1) { console.log('TXN:', await PaymentTransaction.findOne({ providerOrderId: orderId })); console.log('DON:', await MonetaryDonation.findOne({ _id: donRes.body.data._id })); console.log('RES1', res1.status, res1.text); }
expect(notifications).toBe(1);
    
    const res3 = await request(app).post('/api/v1/payments/webhooks/razorpay')
      .set('x-razorpay-signature', signature).set('x-razorpay-event-id', 'event_dup_concurrent').set('Content-Type', 'application/json').send(payloadStr);
    expect(res3.status).toBe(200);
    
    const auditsAfter = await AuditLog.countDocuments({ entityId: txn._id, action: 'PAYMENT_VERIFIED_WEBHOOK' });
    expect(auditsAfter).toBe(1);
  });

  it('4. API Verification vs Webhook Race', async () => {
    const donRes = await request(app)
      .post('/api/v1/monetary-donations')
      .set('Authorization', `Bearer ${userToken}`)
      .send({ amount: 50000, currency: 'USD' });
if(!donRes.body.data) console.log('DONRES ERROR', donRes.body);

      
    const initRes = await request(app)
      .post(`/api/v1/monetary-donations/${donRes.body.data?._id}/pay`)
      .set('Authorization', `Bearer ${userToken}`);
      
    const orderId = initRes.body.data.providerData.providerOrderId;
    const paymentId = 'pay_mock_race';
    
    const clientSig = generateClientSignature(orderId, paymentId, 'rzp_secret_mock');
    const payloadStr = JSON.stringify({
      event: 'payment.captured',
      payload: { payment: { entity: { id: paymentId, order_id: orderId } } }
    });
    const whSig = generateWebhookSignature(payloadStr, 'whsec_mock');
    
    const apiReq = request(app)
      .post(`/api/v1/payments/${initRes.body.data.transaction.transactionId}/verify`)
      .set('Authorization', `Bearer ${userToken}`)
      .send({ providerOrderId: orderId, providerPaymentId: paymentId, providerSignature: clientSig });
      
    const whReq = request(app)
      .post('/api/v1/payments/webhooks/razorpay')
      .set('x-razorpay-signature', whSig)
      .set('x-razorpay-event-id', 'event_race')
      .set('Content-Type', 'application/json')
      .send(payloadStr);
      
    await Promise.all([apiReq, whReq]);
    
    const txn = await PaymentTransaction.findOne({ transactionId: initRes.body.data.transaction.transactionId });
    expect(txn.status).toBe('SUCCESS');
    
    const don = await MonetaryDonation.findOne({ _id: donRes.body.data._id });
    expect(don.status).toBe('COMPLETED');
    
    const auditsAPI = await AuditLog.countDocuments({ entityId: txn._id, action: 'PAYMENT_VERIFIED' });
    const auditsWH = await AuditLog.countDocuments({ entityId: txn._id, action: 'PAYMENT_VERIFIED_WEBHOOK' });
    expect(auditsAPI + auditsWH).toBe(1);
  });

  it('5. JSON formatting / re-serialization validation & Modified Payload Rejection', async () => {
    const payloadObj = { event: 'payment.captured', payload: { a: 1 } };
    const payloadStr = JSON.stringify(payloadObj);
    const signature = generateWebhookSignature(payloadStr, 'whsec_mock');
    
    const maliciousStr = `{  "event": "payment.captured", "payload": { "a": 1 }  }`;
    
    const res = await request(app)
      .post('/api/v1/payments/webhooks/razorpay')
      .set('x-razorpay-signature', signature)
      .set('x-razorpay-event-id', 'event_format')
      .set('Content-Type', 'application/json')
      .send(maliciousStr);
      
    if(res.status===401) console.log('401 BODY:', res.body); expect(res.status).toBe(400);
    expect(res.text).toBe('Invalid signature');
    
    const resSig = await request(app)
      .post('/api/v1/payments/webhooks/razorpay')
      .set('x-razorpay-signature', 'invalid_sig')
      .set('x-razorpay-event-id', 'event_format_2')
      .set('Content-Type', 'application/json')
      .send(payloadStr);
      
    expect(resSig.status).toBe(400);
  });

  it('6. Unknown provider reference does not mutate or crash', async () => {
    const payloadStr = JSON.stringify({
      event: 'payment.captured',
      payload: { payment: { entity: { id: 'unknown_pay', order_id: 'unknown_order' } } }
    });
    const signature = generateWebhookSignature(payloadStr, 'whsec_mock');
    
    const whRes = await request(app)
      .post('/api/v1/payments/webhooks/razorpay')
      .set('x-razorpay-signature', signature)
      .set('x-razorpay-event-id', 'event_mock_unknown')
      .set('Content-Type', 'application/json')
      .send(payloadStr);
      
    expect(whRes.status).toBe(200);
    const event = await WebhookEvent.findOne({ eventId: 'event_mock_unknown' });
    expect(event.status).toBe('PROCESSED');
    
    const count = await PaymentTransaction.countDocuments({ providerOrderId: 'unknown_order' });
    expect(count).toBe(0);
  });

  it('7. No Secret / Information Leakage on Error', async () => {
    const payloadStr = JSON.stringify({ event: 'payment.captured' });
    const signature = generateWebhookSignature(payloadStr, 'whsec_mock');
    
    const saveSpy = jest.spyOn(WebhookEvent.prototype, 'save').mockImplementationOnce(() => {
      throw new Error('Secret DB Error with credentials: test_pass');
    });

    const res = await request(app)
      .post('/api/v1/payments/webhooks/razorpay')
      .set('x-razorpay-signature', signature)
      .set('x-razorpay-event-id', 'event_leak')
      .set('Content-Type', 'application/json')
      .send(payloadStr);
      
    expect(res.status).toBe(500);
    expect(res.text).toBe('Internal Server Error');
    expect(res.text).not.toContain('test_pass');
    expect(res.text).not.toContain('Secret DB Error');
    
    saveSpy.mockRestore();
  });

  it('8. Missing Razorpay webhook secret rejects gracefully', async () => {
    delete process.env.PAYMENT_WEBHOOK_SECRET; 
    const payloadStr = JSON.stringify({ event: 'payment.captured' });
    const res = await request(app).post('/api/v1/payments/webhooks/razorpay').set('x-razorpay-signature', 'some_sig').set('x-razorpay-event-id', 'ev8').set('Content-Type', 'application/json').send(payloadStr);
    expect(res.status).toBe(500);
    expect(res.text).toBe('Webhook configuration missing');
    process.env.PAYMENT_WEBHOOK_SECRET = 'whsec_mock';
  });

  it('9. Missing Razorpay API secret rejects signature verification', async () => {
    delete process.env.PAYMENT_PROVIDER_KEY_SECRET; 
    const don = await request(app).post('/api/v1/monetary-donations').set('Authorization', `Bearer ${userToken}`).send({ amount: 50000, currency: 'USD' });
const init = await request(app).post(`/api/v1/monetary-donations/${don.body.data._id}/pay`).set('Authorization', `Bearer ${userToken}`);
const txnId = init.body.data.transaction.transactionId;
const res = await request(app).post(`/api/v1/payments/${txnId}/verify`).set('Authorization', `Bearer ${userToken}`).send({ providerOrderId: 'order_1', providerPaymentId: 'pay_1', providerSignature: 'sig_1' });
    expect(res.status).toBe(500);
    expect(res.body.message).toContain('Razorpay configuration missing'); 
    process.env.PAYMENT_PROVIDER_KEY_SECRET = 'rzp_secret_mock';
  });

});
