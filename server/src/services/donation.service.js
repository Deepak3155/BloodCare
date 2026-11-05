const mongoose = require('mongoose');
const { Donation, BloodUnit, InventoryTransaction, Appointment, Donor, DonorScreening } = require('../models');
const { COLLECTION_STATUS, BLOOD_UNIT_STATUS, QUALITY_STATUS, APPOINTMENT_STATUS, TRANSACTION_TYPES } = require('../constants');
const auditService = require('./audit.service');

const generateUnitCode = async (session) => {
  const count = await BloodUnit.countDocuments({}, { session });
  return `BCU-${new Date().getFullYear()}-${(count + 1).toString().padStart(6, '0')}`;
};

const generateTxCode = async (session) => {
  const count = await InventoryTransaction.countDocuments({}, { session });
  return `TX-${new Date().getFullYear()}-${(count + 1).toString().padStart(8, '0')}`;
};

exports.completeCollection = async (donationId, data, staffId) => {
  const session = await mongoose.startSession();
  session.startTransaction();

  try {
    const donation = await Donation.findById(donationId).session(session);
    if (!donation) throw Object.assign(new Error('Donation not found'), { statusCode: 404 });
    if (donation.collectionStatus === COLLECTION_STATUS.COLLECTED || donation.collectionStatus === COLLECTION_STATUS.PARTIALLY_COLLECTED) {
      throw Object.assign(new Error('Donation collection already completed or terminated'), { statusCode: 400 }); // Idempotency check
    }
    if (donation.eligibilityStatus !== 'ELIGIBLE') {
      throw Object.assign(new Error('Donor has not been medically cleared or eligible for blood collection'), { statusCode: 400 });
    }

    // Applicable Indian Protocol (NBTC / Schedule F):
    // 1. Minimum donor weight for donation is 45 kg.
    // 2. 350 ml collection: Donor weight 45 kg - 55 kg.
    // 3. 450 ml collection: Donor weight must be strictly more than 55 kg (> 55 kg).
    // Exact 55 kg boundary allows max 350 ml.
    let donorWeight = data.donorWeight;
    if (donorWeight === undefined || donorWeight === null) {
      let screening = null;
      if (donation.donorScreeningId) {
        screening = await DonorScreening.findById(donation.donorScreeningId).session(session);
      }
      if (!screening && donation.appointmentId) {
        screening = await DonorScreening.findOne({ appointmentId: donation.appointmentId }).session(session);
      }
      if (screening?.vitals?.weight) {
        donorWeight = screening.vitals.weight;
      }
    }

    if (donorWeight !== undefined && donorWeight !== null) {
      if (donorWeight < 45) {
        throw Object.assign(
          new Error(`Donor weight (${donorWeight} kg) is below the minimum required 45 kg for blood collection`),
          { statusCode: 400 }
        );
      }
      if (data.collectionVolume > 350 && donorWeight <= 55) {
        throw Object.assign(
          new Error(`Collection volume of ${data.collectionVolume} ml exceeds safety protocol limit. Donors weighing 55 kg or less (donor weight: ${donorWeight} kg) are restricted to a maximum 350 ml collection. 450 ml collection requires weight > 55 kg`),
          { statusCode: 400 }
        );
      }
    }
    
    const donor = await Donor.findById(donation.donorId).session(session);
    if (!donor) {
      throw Object.assign(new Error('Valid donor record is required for blood collection completion'), { statusCode: 400 });
    }

    const endTime = data.collectionEndTime ? new Date(data.collectionEndTime) : new Date();
    const startTime = data.collectionStartTime ? new Date(data.collectionStartTime) : new Date(endTime.getTime() - 15 * 60000);

    // Resolve standard collection target (350ml or 450ml) based on clinical protocol
    let targetVolume = data.targetVolume;
    if (!targetVolume) {
      if (donorWeight !== undefined && donorWeight !== null) {
        targetVolume = donorWeight <= 55 ? 350 : 450;
      } else {
        targetVolume = data.collectionVolume <= 350 ? 350 : 450;
      }
    }

    // A collection is interrupted / partial if:
    // - explicitly flagged via isPartialCollection
    // - an interruption reason is provided
    // - collectionVolume is strictly below the selected standard collection target (350ml or 450ml)
    const isBelowTarget = Number(data.collectionVolume) < targetVolume;
    const isPartialCollection = data.isPartialCollection === true || Boolean(data.interruptionReason) || isBelowTarget;

    const interruptionReason = data.interruptionReason || (isBelowTarget
      ? `Interrupted collection: volume (${data.collectionVolume}ml) below standard collection target (${targetVolume}ml)`
      : (isPartialCollection ? 'Draw interrupted prematurely' : undefined));

    // Unknown Blood Group Handling:
    // Do not invent or assume O_POSITIVE / POSITIVE when donor typing is missing.
    // Preserve unknown typing as undefined until laboratory confirmation.
    const unitBloodGroup = donor.bloodGroup || donation.bloodGroup || undefined;
    const unitRhFactor = donor.rhFactor || donation.rhFactor || undefined;

    // Update Donation
    donation.collectionStatus = isPartialCollection ? COLLECTION_STATUS.PARTIALLY_COLLECTED : COLLECTION_STATUS.COLLECTED;
    donation.collectionVolume = data.collectionVolume;
    donation.collectionUnit = data.collectionUnit || 'ml';
    if (unitBloodGroup) donation.bloodGroup = unitBloodGroup;
    if (unitRhFactor) donation.rhFactor = unitRhFactor;
    donation.startTime = startTime;
    donation.endTime = endTime;
    donation.collectedBy = staffId;
    donation.notes = data.notes
      ? (interruptionReason ? `${data.notes} [Interruption Reason: ${interruptionReason}]` : data.notes)
      : (interruptionReason ? `Interruption Reason: ${interruptionReason}` : undefined);
    await donation.save({ session });

    // Mark Appointment Completed
    if (donation.appointmentId) {
      await Appointment.findByIdAndUpdate(donation.appointmentId, { status: APPOINTMENT_STATUS.COMPLETED }, { session });
    }

    // Determine expiry (e.g., 35 days for Whole Blood)
    const expiry = new Date(endTime);
    expiry.setDate(expiry.getDate() + 35); // Simplified rule for Phase 5

    // Create Blood Unit
    const unitCode = await generateUnitCode(session);
    const bloodUnit = await BloodUnit.create([{
      unitCode,
      donationId: donation._id,
      donorId: donation.donorId,
      bloodBankId: donation.bloodBankId,
      branchId: donation.branchId,
      bloodGroup: unitBloodGroup,
      rhFactor: unitRhFactor,
      collectionDate: endTime,
      collectionTime: endTime,
      volume: data.collectionVolume,
      volumeUnit: data.collectionUnit || 'ml',
      expiryDate: expiry,
      status: BLOOD_UNIT_STATUS.QUARANTINED,
      qualityStatus: isPartialCollection ? QUALITY_STATUS.FAILED : QUALITY_STATUS.PENDING,
      currentOwnerType: 'BLOOD_BANK',
      currentOwnerId: donation.bloodBankId
    }], { session });

    // Create Inventory Transaction
    await InventoryTransaction.create([{
      transactionCode: await generateTxCode(session),
      bloodUnitId: bloodUnit[0]._id,
      bloodBankId: donation.bloodBankId,
      branchId: donation.branchId,
      transactionType: TRANSACTION_TYPES.COLLECTED,
      newStatus: BLOOD_UNIT_STATUS.QUARANTINED,
      performedBy: staffId,
      referenceType: 'DONATION',
      referenceId: donation._id,
      reason: isPartialCollection ? `Partial/interrupted draw (${data.collectionVolume}ml): ${interruptionReason}` : undefined
    }], { session });

    // Update Donor Counters
    if (donor) {
      if (!isPartialCollection) {
        donor.totalDonations = (donor.totalDonations || 0) + 1;
      }
      donor.lastDonationDate = endTime;
      // Next eligible date calculation
      const settingsService = require('./settings.service');
      // Global setting, so bloodBankId is null, defaulting to 56 days
      const intervalDays = await settingsService.getSettingValue('WHOLE_BLOOD_INTERVAL_DAYS', null, 56);
      
      const nextEligible = new Date(endTime);
      nextEligible.setDate(nextEligible.getDate() + intervalDays);
      donor.nextEligibleDate = nextEligible;
      await donor.save({ session });
    }

    await auditService.createAuditLog({
      actorUserId: staffId,
      action: isPartialCollection ? 'DONATION_COLLECTION_PARTIAL' : 'DONATION_COLLECTION_COMPLETED',
      entityType: 'Donation',
      entityId: donation._id,
      newValues: {
        volume: data.collectionVolume,
        collectionStatus: donation.collectionStatus,
        interruptionReason: isPartialCollection ? interruptionReason : undefined
      }
    }, { session });

    if (!isPartialCollection) {
      const achievementService = require('./achievement.service');
      await achievementService.processDonationAchievements(donation, donor, { session });
    }

    await session.commitTransaction();
    session.endSession();

    return { donation, bloodUnit: bloodUnit[0] };
  } catch (error) {
    await session.abortTransaction();
    session.endSession();
    throw error;
  }
};

exports.getDonations = async (filters = {}, page = 1, limit = 50) => {
  const skip = (page - 1) * limit;
  const query = {};
  if (filters.collectionStatus) query.collectionStatus = filters.collectionStatus;
  if (filters.branchId) query.branchId = filters.branchId;
  if (filters.bloodBankId) query.bloodBankId = filters.bloodBankId;
  if (filters.donorId) query.donorId = filters.donorId;

  const [items, total] = await Promise.all([
    Donation.find(query)
      .populate({
        path: 'donorId',
        populate: { path: 'userId', select: 'firstName lastName email' }
      })
      .populate('appointmentId')
      .populate('collectedBy', 'firstName lastName')
      .sort({ createdAt: -1 })
      .skip(skip)
      .limit(limit)
      .lean(),
    Donation.countDocuments(query)
  ]);

  return { items, total, page, limit, totalPages: Math.ceil(total / limit) };
};
