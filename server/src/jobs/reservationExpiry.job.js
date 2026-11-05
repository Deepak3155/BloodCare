const mongoose = require('mongoose');
const { BloodReservation, BloodComponent, BloodUnit, InventoryTransaction, BloodRequest } = require('../models');
const { RESERVATION_STATUS, BLOOD_UNIT_STATUS, TRANSACTION_TYPES, REQUEST_STATUS } = require('../constants');
const auditService = require('../services/audit.service');

/**
 * Idempotent job to expire reservations that have passed their expiresAt date
 * and return components/units to AVAILABLE.
 */
exports.expireReservations = async () => {
  const expiredReservations = await BloodReservation.find({
    status: RESERVATION_STATUS.ACTIVE,
    expiresAt: { $lt: new Date() }
  });

  for (const reservation of expiredReservations) {
    const session = await mongoose.startSession();
    session.startTransaction();
    try {
      // Find and update reservation atomically (ensures idempotency against concurrent runs)
      const res = await BloodReservation.findOneAndUpdate(
        { _id: reservation._id, status: RESERVATION_STATUS.ACTIVE },
        { status: RESERVATION_STATUS.EXPIRED, releaseReason: 'AUTO_EXPIRED' },
        { new: true, session }
      );

      if (!res) {
        // Already processed by another worker or fulfilled
        await session.abortTransaction();
        session.endSession();
        continue;
      }

      // Revert Component or Unit to AVAILABLE
      if (res.componentId) {
        await BloodComponent.updateOne({ _id: res.componentId }, { status: BLOOD_UNIT_STATUS.AVAILABLE }, { session });
        await InventoryTransaction.create([{
          componentId: res.componentId,
          transactionType: TRANSACTION_TYPES.EXPIRED,
          notes: 'Reservation expired, returned to AVAILABLE',
          referenceModel: 'BloodReservation',
          referenceId: res._id
        }], { session });
      } else if (res.bloodUnitId) {
        await BloodUnit.updateOne({ _id: res.bloodUnitId }, { status: BLOOD_UNIT_STATUS.AVAILABLE }, { session });
        await InventoryTransaction.create([{
          bloodUnitId: res.bloodUnitId,
          transactionType: TRANSACTION_TYPES.EXPIRED,
          notes: 'Reservation expired, returned to AVAILABLE',
          referenceModel: 'BloodReservation',
          referenceId: res._id
        }], { session });
      }

      await auditService.logEvent('RESERVATION_EXPIRED', null, { reservationId: res._id }, 'Reservation auto-expired', { session });

      await session.commitTransaction();
    } catch (err) {
      await session.abortTransaction();
      console.error(`Failed to expire reservation ${reservation._id}:`, err);
    } finally {
      session.endSession();
    }
  }
};
