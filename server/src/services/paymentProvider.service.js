const crypto = require('crypto');
const Razorpay = require('razorpay');

const safeHexEqual = (expectedHex, providedHex) => {
  if (typeof expectedHex !== 'string' || typeof providedHex !== 'string') return false;
  const a = Buffer.from(expectedHex, 'utf8');
  const b = Buffer.from(providedHex, 'utf8');
  if (a.length !== b.length) return false;
  return crypto.timingSafeEqual(a, b);
};

// Abstraction for a payment provider
class PaymentProvider {
  async createOrder(options) { throw new Error('Not implemented'); }
  verifySignature(options) { throw new Error('Not implemented'); }
  verifyWebhookSignature(rawBody, signature, secret) { throw new Error('Not implemented'); }
}

class TestPaymentProvider extends PaymentProvider {
  async createOrder(options) {
    const { amount, currency, receipt } = options;
    return {
      providerOrderId: `TEST_ORDER_${receipt}`,
      amount,
      currency,
      status: 'created'
    };
  }

  verifySignature({ providerOrderId, providerPaymentId, providerSignature }) {
    const expectedSignature = crypto
      .createHmac('sha256', 'TEST_SECRET')
      .update(providerOrderId + '|' + providerPaymentId)
      .digest('hex');
    return safeHexEqual(expectedSignature, providerSignature);
  }
  
  verifyWebhookSignature(rawBody, signature, secret) {
    const expected = crypto.createHmac('sha256', secret).update(rawBody).digest('hex');
    return safeHexEqual(expected, signature);
  }

  generateTestSignature(providerOrderId, providerPaymentId) {
    return crypto
      .createHmac('sha256', 'TEST_SECRET')
      .update(providerOrderId + '|' + providerPaymentId)
      .digest('hex');
  }
}

class RazorpayPaymentProvider extends PaymentProvider {
  constructor() {
    super();
    if (!process.env.PAYMENT_PROVIDER_KEY_ID || !process.env.PAYMENT_PROVIDER_KEY_SECRET) {
      throw new Error('Razorpay configuration missing: PAYMENT_PROVIDER_KEY_ID and PAYMENT_PROVIDER_KEY_SECRET must be set');
    }
    this.razorpay = new Razorpay({
      key_id: process.env.PAYMENT_PROVIDER_KEY_ID,
      key_secret: process.env.PAYMENT_PROVIDER_KEY_SECRET
    });
  }

  async createOrder(options) {
    const { amount, currency, receipt } = options;
    const razorpayOptions = { amount, currency, receipt };

    const order = await this.razorpay.orders.create(razorpayOptions);
    return {
      providerOrderId: order.id,
      amount: order.amount,
      currency: order.currency,
      status: order.status
    };
  }

  verifySignature({ providerOrderId, providerPaymentId, providerSignature }) {
    if (!process.env.PAYMENT_PROVIDER_KEY_SECRET) {
      throw new Error('Razorpay configuration missing: PAYMENT_PROVIDER_KEY_SECRET must be set');
    }
    const secret = process.env.PAYMENT_PROVIDER_KEY_SECRET;
    const body = providerOrderId + '|' + providerPaymentId;
    const expectedSignature = crypto
      .createHmac('sha256', secret)
      .update(body.toString())
      .digest('hex');
      
    return safeHexEqual(expectedSignature, providerSignature);
  }

  verifyWebhookSignature(rawBody, signature, secret) {
    if (!secret) {
      throw new Error('Razorpay configuration missing: webhook secret must be provided');
    }
    const expectedSignature = crypto
      .createHmac('sha256', secret)
      .update(rawBody)
      .digest('hex');
      
    return safeHexEqual(expectedSignature, signature);
  }
}

const getProvider = () => {
  if (process.env.NODE_ENV === 'production') {
    if (process.env.PAYMENT_PROVIDER !== 'RAZORPAY') {
      throw new Error('Security Violation: TestPaymentProvider cannot be activated in production. PAYMENT_PROVIDER must be RAZORPAY.');
    }
    return new RazorpayPaymentProvider();
  }
  if (process.env.PAYMENT_PROVIDER === 'RAZORPAY') {
    return new RazorpayPaymentProvider();
  }
  return new TestPaymentProvider();
};

module.exports = getProvider();
