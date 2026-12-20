/**
 * Donor Eligibility Service
 * 
 * Enforces Indian National Standards for Blood Donor Selection:
 * Reference: Drugs & Cosmetics Rules (Schedule F, Part XII-B) & National Blood Transfusion Council (NBTC) / DGHS, Ministry of Health and Family Welfare.
 * 
 * Criteria:
 * 1. Minimum legal age: 18 years.
 * 2. Maximum age for first-time donation: 60 years.
 * 3. Maximum upper age for repeat donation: 65 years.
 * 4. Deferral registries: Permanent and active temporary deferrals.
 * 5. Inter-donation interval: Must have elapsed (90 days male, 120 days female for whole blood).
 * 6. Account suspension checks.
 * 7. Clinical caveat: Passing registry evaluation qualifies donor for screening; final clearance
 *    remains subject to medical officer screening (weight >= 45 kg, hemoglobin >= 12.5 g/dL, normal vitals).
 */

const { Deferral } = require('../models');

exports.evaluateDonorEligibility = async (donor) => {
  const now = new Date();

  // 1. Check permanent deferrals
  const permanentDeferral = await Deferral.findOne({
    donorId: donor._id,
    permanent: true,
    deletedAt: { $exists: false }
  });

  if (permanentDeferral) {
    return {
      eligible: false,
      status: 'PERMANENTLY_DEFERRED',
      reasonCode: permanentDeferral.reasonCode || 'PERMANENT_DEFERRAL',
      reason: permanentDeferral.reason || 'Donor is permanently deferred from blood donation.',
      nextEligibleDate: null
    };
  }

  // 2. Check active temporary deferrals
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
      reasonCode: activeDeferral.reasonCode || 'TEMPORARY_DEFERRAL',
      reason: activeDeferral.reason || 'Active temporary deferral in effect.',
      nextEligibleDate: activeDeferral.endDate
    };
  }

  // 3. Indian Donor Selection Protocol - Age Boundaries
  if (donor.dateOfBirth) {
    const dob = new Date(donor.dateOfBirth);
    let age = now.getFullYear() - dob.getFullYear();
    const monthDiff = now.getMonth() - dob.getMonth();
    if (monthDiff < 0 || (monthDiff === 0 && now.getDate() < dob.getDate())) {
      age--;
    }

    // Minimum age 18
    if (age < 18) {
      const nextEligible = new Date(dob);
      nextEligible.setFullYear(nextEligible.getFullYear() + 18);
      return {
        eligible: false,
        status: 'UNDERAGE',
        reasonCode: 'AGE_BELOW_MINIMUM',
        reason: `Donor age (${age} years) is below the minimum legal donation age of 18 years.`,
        nextEligibleDate: nextEligible
      };
    }

    const pastDonationsCount = donor.totalDonations !== undefined ? donor.totalDonations : 0;
    const isFirstTime = pastDonationsCount === 0;

    // First-time donor maximum age: 60 years
    if (isFirstTime && age > 60) {
      return {
        eligible: false,
        status: 'EXCEEDS_FIRST_TIME_AGE',
        reasonCode: 'AGE_EXCEEDS_FIRST_TIME_LIMIT',
        reason: `First-time donor age (${age} years) exceeds the maximum allowed age of 60 years under Indian national transfusion guidelines.`,
        nextEligibleDate: null
      };
    }

    // Repeat donor maximum age: 65 years
    if (age > 65) {
      return {
        eligible: false,
        status: 'EXCEEDS_REPEAT_AGE',
        reasonCode: 'AGE_EXCEEDS_REPEAT_LIMIT',
        reason: `Donor age (${age} years) exceeds the upper statutory ceiling of 65 years for blood donation.`,
        nextEligibleDate: null
      };
    }
  }

  // 4. Check inter-donation waiting period
  if (donor.nextEligibleDate && donor.nextEligibleDate > now) {
    return {
      eligible: false,
      status: 'WAITING_PERIOD',
      reasonCode: 'RECENT_DONATION',
      reason: 'Mandatory inter-donation interval has not elapsed.',
      nextEligibleDate: donor.nextEligibleDate
    };
  }

  // 5. Account suspension
  if (donor.donorStatus === 'SUSPENDED') {
    return {
      eligible: false,
      status: 'SUSPENDED',
      reasonCode: 'ACCOUNT_SUSPENDED',
      reason: 'Donor account is suspended.',
      nextEligibleDate: null
    };
  }

  // 6. Registry eligible: subject to final medical officer screening
  return {
    eligible: true,
    status: 'ELIGIBLE',
    reasonCode: 'OK',
    reason: 'Donor meets initial registry criteria. Final clearance remains subject to mandatory Medical Officer clinical screening.',
    nextEligibleDate: now
  };
};
