const { z } = require('zod');
const { MONETARY_DONATION_PURPOSE } = require('../constants/payment.constants');

exports.createMonetaryDonationSchema = z.object({
  amount: z.number().int().positive(), // Require integer cents/smallest unit
  currency: z.string().length(3),
  purpose: z.enum(Object.values(MONETARY_DONATION_PURPOSE)).optional(),
  anonymous: z.boolean().optional(),
  receiptRequired: z.boolean().optional(),
  receiptEmail: z.string().email().optional(),
}).strict();

exports.verifyPaymentSchema = z.object({
  providerOrderId: z.string(),
  providerPaymentId: z.string(),
  providerSignature: z.string()
}).strict();
