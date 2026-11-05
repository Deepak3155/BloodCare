const paymentService = require('../services/payment.service');
const { createMonetaryDonationSchema, verifyPaymentSchema } = require('../validators/monetaryDonation.validators');
const { successResponse } = require('../utils/response');

exports.createDonation = async (req, res, next) => {
  try {
    const validatedData = createMonetaryDonationSchema.parse(req.body);
    const result = await paymentService.createMonetaryDonation(validatedData, req.user);
    return successResponse(res, 201, 'Monetary donation initiated', result);
  } catch (error) {
    console.error('INITIATE ERROR:', error); next(error);
  }
};

exports.initiatePayment = async (req, res, next) => {
  try {
    const result = await paymentService.initiatePayment(req.params.id, req.user);
    return successResponse(res, 200, 'Payment initiated', result);
  } catch (error) {
    console.error('INITIATE ERROR:', error); next(error);
  }
};

exports.verifyPayment = async (req, res, next) => {
  try {
    const validatedData = verifyPaymentSchema.parse(req.body);
    const result = await paymentService.verifyPayment(req.params.transactionId, validatedData, req.user);
    // If failed but verified correctly as failure, still a 200 response with failed status payload
    return successResponse(res, 200, 'Payment verification processed', result);
  } catch (error) {
    console.error('INITIATE ERROR:', error); next(error);
  }
};

exports.getDonations = async (req, res, next) => {
  try {
    const page = parseInt(req.query.page, 10) || 1;
    const limit = Math.min(Math.max(parseInt(req.query.limit, 10) || 20, 1), 100);
    const result = await paymentService.getDonations(req.user, {}, page, limit);
    return successResponse(res, 200, 'Donations retrieved', result);
  } catch (error) {
    console.error('INITIATE ERROR:', error); next(error);
  }
};

exports.getDonationById = async (req, res, next) => {
  try {
    const result = await paymentService.getDonationById(req.params.id, req.user);
    return successResponse(res, 200, 'Donation retrieved', result);
  } catch (error) {
    console.error('INITIATE ERROR:', error); next(error);
  }
};

exports.getTransactionById = async (req, res, next) => {
  try {
    const result = await paymentService.getTransactionById(req.params.id, req.user);
    return successResponse(res, 200, 'Transaction retrieved', result);
  } catch (error) {
    console.error('INITIATE ERROR:', error); next(error);
  }
};
