const { Deferral } = require('../models');

exports.evaluateDonorEligibility = async (donor) => {
  const now = new Date();

  // Check permanent deferrals
  const permanentDeferral = await Deferral.findOne({
    donorId: donor._id,
    permanent: true,
    deletedAt: { $exists: false }
  });

  if (permanentDeferral) {
    return {
      eligible: false,
      status: 'PERMANENTLY_DEFERRED',
      reasonCode: permanentDeferral.reasonCode,
      reason: permanentDeferral.reason,
      nextEligibleDate: null
    };
  }

  // Check active temporary deferrals
  const activeDeferral = await Deferral.findOne({
    donorId: donor._id,
    permanent: false,
    startDate: { $lte: now },
    endDate: { $gte: now },
    deletedAt: { $exists: false }
  });

  if (activeDeferral) {
    return {
      eligible: false,
      status: 'TEMPORARILY_DEFERRED',
      reasonCode: activeDeferral.reasonCode,
      reason: activeDeferral.reason,
      nextEligibleDate: activeDeferral.endDate
    };
  }

  // Check next eligible date from last donation
  if (donor.nextEligibleDate && donor.nextEligibleDate > now) {
    return {
      eligible: false,
      status: 'WAITING_PERIOD',
      reasonCode: 'RECENT_DONATION',
      reason: 'Wait period between donations has not elapsed.',
      nextEligibleDate: donor.nextEligibleDate
    };
  }

  if (donor.donorStatus === 'SUSPENDED') {
    return {
      eligible: false,
      status: 'SUSPENDED',
      reasonCode: 'ACCOUNT_SUSPENDED',
      reason: 'Donor account is suspended.',
      nextEligibleDate: null
    };
  }

  return {
    eligible: true,
    status: 'ELIGIBLE',
    reasonCode: 'OK',
    reason: 'Donor is currently eligible based on records.',
    nextEligibleDate: now
  };
};