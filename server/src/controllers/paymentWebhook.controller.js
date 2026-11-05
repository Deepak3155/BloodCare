const mongoose = require('mongoose');
const { WebhookEvent, PaymentTransaction, MonetaryDonation } = require('../models');
const paymentProvider = require('../services/paymentProvider.service');
const { PAYMENT_STATUS } = require('../constants');
const auditService = require('../services/audit.service');
const notificationService = require('../services/notification.service');

exports.razorpayWebhook = async (req, res, next) => {
  try {
    const signature = req.headers['x-razorpay-signature'];
    const secret = process.env.PAYMENT_WEBHOOK_SECRET;

    if (!secret) {
      console.error('CRITICAL: PAYMENT_WEBHOOK_SECRET is not configured.');
      return res.status(500).send('Webhook configuration missing');
    }

    if (!signature) {
      return res.status(400).send('Missing signature');
    }

    const isValid = paymentProvider.verifyWebhookSignature(req.rawBody, signature, secret);
    if (!isValid) {
      return res.status(400).send('Invalid signature');
    }

    const payload = req.body;
    const crypto = require('crypto');
    const uniqueEventId = req.headers['x-razorpay-event-id'] || payload.id || crypto.randomUUID();
    const eventType = payload.event;
    
    const eventDoc = new WebhookEvent({
      provider: 'RAZORPAY',
      eventId: uniqueEventId,
      eventType: eventType,
      providerResourceId: payload.payload?.payment?.entity?.id || 'unknown'
    });

    try {
      await eventDoc.save();
    } catch (err) {
      if (err.code === 11000) {
        return res.status(200).send('OK');
      }
      throw err;
    }

    if (eventType === 'payment.captured' || eventType === 'order.paid') {
      const entity = eventType === 'payment.captured' ? payload.payload.payment.entity : payload.payload.order.entity;
      const orderId = entity.order_id || entity.id;
      const paymentId = eventType === 'payment.captured' ? entity.id : undefined;

      const session = await mongoose.startSession();
      session.startTransaction();
      
      try {
        const transaction = await PaymentTransaction.findOne({ providerOrderId: orderId }).session(session);
        
        if (transaction) {
          if (transaction.status !== PAYMENT_STATUS.SUCCESS) {
            transaction.status = PAYMENT_STATUS.SUCCESS;
            if (paymentId) transaction.providerPaymentId = paymentId;
            transaction.verifiedAt = new Date();
            await transaction.save({ session });

            const donation = await MonetaryDonation.findOne({ paymentTransactionId: transaction._id }).session(session);
            if (donation && donation.status !== 'COMPLETED') {
              donation.status = 'COMPLETED';
              await donation.save({ session });
              
              await notificationService.createNotification({
                userId: transaction.userId,
                type: 'PAYMENT_SUCCESS',
                title: 'Payment Successful',
                message: `Your donation was successful. Thank you!`,
                priority: 'NORMAL',
                relatedEntityType: 'MonetaryDonation',
                relatedEntityId: donation._id
              }, { session });
            }

            await auditService.createAuditLog({
              action: 'PAYMENT_VERIFIED_WEBHOOK',
              actorUserId: transaction.userId,
              entityType: 'PaymentTransaction',
              entityId: transaction._id,
              details: { status: 'SUCCESS', providerPaymentId: paymentId }
            }, { session });
          }
        }
        
        eventDoc.status = 'PROCESSED';
        eventDoc.processedAt = new Date();
        await eventDoc.save({ session });

        await session.commitTransaction();
        session.endSession();
      } catch (innerError) {
        await session.abortTransaction();
        session.endSession();
        
        eventDoc.status = 'FAILED';
        eventDoc.errorInformation = innerError.message;
        await eventDoc.save();
        
        throw innerError;
      }
    } else {
      eventDoc.status = 'PROCESSED';
      eventDoc.processedAt = new Date();
      await eventDoc.save();
    }

    return res.status(200).send('OK');
  } catch (error) {
    console.error('Webhook error:', error);
    return res.status(500).send('Internal Server Error');
  }
};
