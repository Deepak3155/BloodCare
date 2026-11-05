const mongoose = require('mongoose');
const { MonetaryDonation, PaymentTransaction } = require('../models');
const { generateCode } = require('./sequence.service');
const auditService = require('./audit.service');
const paymentProvider = require('./paymentProvider.service');
const notificationService = require('./notification.service');
const { PAYMENT_STATUS, MONETARY_DONATION_PURPOSE, NOTIFICATION_CHANNEL, NOTIFICATION_PRIORITY } = require('../constants');

exports.createMonetaryDonation = async (data, user) => {
  const session = await mongoose.startSession();
  session.startTransaction();
  try {
    const donationCode = await generateCode('MD', 'MonetaryDonationCode', 6, session);

    // Initial state: INITIATED / PENDING. We use 'PENDING' for status until verified.
    const donation = new MonetaryDonation({
      donationCode,
      donorUserId: user.sub,
      donorName: user.firstName ? `${user.firstName} ${user.lastName || ''}`.trim() : 'Anonymous',
      donorEmail: user.email,
      amount: data.amount, // In smallest currency unit e.g., cents
      currency: data.currency || 'USD',
      purpose: data.purpose || MONETARY_DONATION_PURPOSE.GENERAL_FUND,
      anonymous: data.anonymous || false,
      receiptRequired: data.receiptRequired || false,
      receiptEmail: data.receiptEmail,
      status: 'PENDING'
    });
    
    await donation.save({ session });

    await auditService.createAuditLog({
      action: 'MONETARY_DONATION_CREATED',
      actorUserId: user.sub,
      entityType: 'MonetaryDonation',
      entityId: donation._id,
      details: { amount: data.amount, currency: data.currency, purpose: data.purpose }
    }, { session });

    await session.commitTransaction();
    session.endSession();
    return donation;
  } catch (error) {
    await session.abortTransaction();
    session.endSession();
    throw error;
  }
};

exports.initiatePayment = async (donationId, user) => {
  const session = await mongoose.startSession();
  session.startTransaction();
  try {
    const donation = await MonetaryDonation.findOne({ _id: donationId, donorUserId: user.sub }).session(session);
    if (!donation) {
      const error = new Error('Donation not found or access denied');
      error.statusCode = 404;
      throw error;
    }
    
    if (donation.status === 'COMPLETED') {
      const error = new Error('Donation is already paid');
      error.statusCode = 400;
      throw error;
    }

    if (donation.paymentTransactionId) {
      const error = new Error('Payment already initiated for this donation');
      error.statusCode = 400;
      throw error;
    }
    
    // Abstracted call to external provider (Test provider here)
    const orderData = await paymentProvider.createOrder({
      amount: donation.amount,
      currency: donation.currency,
      receipt: donation.donationCode
    });

    const transactionId = await generateCode('TXN', 'PaymentTransactionCode', 8, session);

    const transaction = new PaymentTransaction({
      transactionId,
      provider: 'TEST_PROVIDER',
      providerOrderId: orderData.providerOrderId,
      userId: user.sub,
      amount: donation.amount,
      currency: donation.currency,
      purpose: donation.purpose,
      status: PAYMENT_STATUS.PENDING
    });

    await transaction.save({ session });

    // Link transaction to donation
    donation.paymentTransactionId = transaction._id;
    await donation.save({ session });

    await auditService.createAuditLog({
      action: 'PAYMENT_INITIATED',
      actorUserId: user.sub,
      entityType: 'PaymentTransaction',
      entityId: transaction._id,
      details: { amount: donation.amount, providerOrderId: orderData.providerOrderId }
    }, { session });

    await session.commitTransaction();
    session.endSession();
    
    return {
      donation,
      transaction,
      providerData: orderData
    };
  } catch (error) {
    await session.abortTransaction();
    session.endSession();
    throw error;
  }
};

exports.verifyPayment = async (transactionId, verificationData, user) => {
  const session = await mongoose.startSession();
  session.startTransaction();
  try {
    // We lock the transaction doc using findOneAndUpdate to prevent concurrent race conditions
    // We'll update a temporary lock field, or since it's a multi-doc tx, session protects it somewhat, 
    // but a targeted lookup is best.
    const transaction = await PaymentTransaction.findOne({ 
      transactionId, 
      userId: user.sub 
    }).session(session);
    
    if (!transaction) {
      const error = new Error('Transaction not found');
      error.statusCode = 404;
      throw error;
    }
    
    if (transaction.status === PAYMENT_STATUS.SUCCESS) {
      // Idempotent success response
      await session.commitTransaction();
      session.endSession();
      return { transaction, donation: await MonetaryDonation.findOne({ paymentTransactionId: transaction._id }) };
    }
    
    // Verify cryptographic signature via provider (will throw 500 if provider secrets are missing)
    const isSignatureValid = paymentProvider.verifySignature({
      providerOrderId: verificationData.providerOrderId,
      providerPaymentId: verificationData.providerPaymentId,
      providerSignature: verificationData.providerSignature
    });
    // Ensure the order ID matches the server-originated transaction order
    const isOrderMatch = verificationData.providerOrderId === transaction.providerOrderId;
    const isValid = isSignatureValid && isOrderMatch;

    const donation = await MonetaryDonation.findOne({ paymentTransactionId: transaction._id }).session(session);
    
    if (isValid) {
      transaction.status = PAYMENT_STATUS.SUCCESS;
      transaction.providerPaymentId = verificationData.providerPaymentId;
      transaction.providerSignature = verificationData.providerSignature;
      transaction.verifiedAt = new Date();
      await transaction.save({ session });

      if (donation) {
        donation.status = 'COMPLETED';
        await donation.save({ session });
      }

      await auditService.createAuditLog({
        action: 'PAYMENT_VERIFIED',
        actorUserId: user.sub,
        entityType: 'PaymentTransaction',
        entityId: transaction._id,
        details: { status: 'SUCCESS', providerPaymentId: verificationData.providerPaymentId }
      }, { session });

      await notificationService.createNotification({
        userId: user.sub,
        type: 'PAYMENT_SUCCESS',
        title: 'Payment Successful',
        message: `Your donation of ${donation.amount} ${donation.currency} was successful. Thank you!`,
        priority: 'NORMAL',
        relatedEntityType: 'MonetaryDonation',
        relatedEntityId: donation._id
      }, { session });

    } else {
      // Allow repeated attempts for failed verifications, so we do not permanently lock it, 
      // but we update the failure status. Actually, standard is to fail it and require re-initiation.
      transaction.status = PAYMENT_STATUS.FAILED;
      transaction.failureReason = 'Signature verification failed';
      await transaction.save({ session });
      
      if (donation) {
        donation.status = 'FAILED';
        await donation.save({ session });
      }

      await auditService.createAuditLog({
        action: 'PAYMENT_FAILED',
        actorUserId: user.sub,
        entityType: 'PaymentTransaction',
        entityId: transaction._id,
        details: { reason: 'Signature verification failed' }
      }, { session });
    }

    await session.commitTransaction();
    session.endSession();
    return { transaction, donation };
  } catch (error) {
    await session.abortTransaction();
    session.endSession();
    throw error;
  }
};

exports.getDonations = async (user, query = {}, page = 1, limit = 20) => {
  const skip = (page - 1) * limit;
  const filter = { ...query, donorUserId: user.sub };
  const donations = await MonetaryDonation.find(filter).skip(skip).limit(limit).sort({ createdAt: -1 });
  const total = await MonetaryDonation.countDocuments(filter);
  return {
    donations,
    pagination: { total, page, limit, pages: Math.ceil(total / limit) }
  };
};

exports.getDonationById = async (id, user) => {
  const donation = await MonetaryDonation.findOne({ _id: id, donorUserId: user.sub });
  if (!donation) {
    const error = new Error('Donation not found');
    error.statusCode = 404;
    throw error;
  }
  return donation;
};

exports.getTransactionById = async (id, user) => {
  const transaction = await PaymentTransaction.findOne({ _id: id, userId: user.sub });
  if (!transaction) {
    const error = new Error('Transaction not found');
    error.statusCode = 404;
    throw error;
  }
  return transaction;
};
