const mongoose = require('mongoose');
const { Achievement, DonorAchievement, Donor, Donation } = require('../models');
const notificationService = require('./notification.service');
const auditService = require('./audit.service');

// Evaluates all achievements for a donor when a donation completes.
// Must be called within the active donation collection transaction.
exports.processDonationAchievements = async (donation, donor, { session }) => {
  // Idempotency constraint - pointsAwarded acts as our flag
  if (donation.pointsAwarded) return;

  // Configuration - a simple fixed points policy per whole blood donation
  const pointsPerDonation = 50; 
  
  // Award points
  donor.totalPoints = (donor.totalPoints || 0) + pointsPerDonation;
  await donor.save({ session });
  
  donation.pointsAwarded = true;
  await donation.save({ session });

  await auditService.createAuditLog({
    action: 'DONOR_POINTS_AWARDED',
    actorUserId: donation.collectedBy || donor.userId, // fallback if self-service, though collectedBy should exist
    entityType: 'Donor',
    entityId: donor._id,
    details: { points: pointsPerDonation, donationId: donation._id, totalPoints: donor.totalPoints }
  }, { session });

  // Evaluate achievements
  const activeAchievements = await Achievement.find({ active: true }).session(session);
  const existingRecords = await DonorAchievement.find({ donorId: donor._id }).session(session);
  const earnedAchievementIds = existingRecords.map(r => r.achievementId.toString());

  for (const achievement of activeAchievements) {
    if (earnedAchievementIds.includes(achievement._id.toString())) continue;
    
    let isEarned = false;
    
    // Evaluate based on requirement type
    if (achievement.requirementType === 'DONATION_COUNT') {
      if (donor.totalDonations >= achievement.requirementValue) isEarned = true;
    } else if (achievement.requirementType === 'POINTS') {
      if (donor.totalPoints >= achievement.requirementValue) isEarned = true;
    }
    
    if (isEarned) {
      const donorAchievement = new DonorAchievement({
        donorId: donor._id,
        achievementId: achievement._id,
        awardedAt: new Date(),
        progress: 100
      });
      await donorAchievement.save({ session });
      
      await notificationService.createNotification({
        userId: donor.userId,
        type: 'ACHIEVEMENT_UNLOCKED',
        title: 'Achievement Unlocked!',
        message: `Congratulations! You unlocked the '${achievement.name}' achievement.`,
        priority: 'NORMAL',
        relatedEntityType: 'Achievement',
        relatedEntityId: achievement._id
      }, { session });
      
      await auditService.createAuditLog({
        action: 'DONOR_ACHIEVEMENT_EARNED',
        actorUserId: donation.collectedBy || donor.userId,
        entityType: 'DonorAchievement',
        entityId: donorAchievement._id,
        details: { achievementId: achievement._id }
      }, { session });
    }
  }
};

exports.createAchievement = async (data, user) => {
  const session = await mongoose.startSession();
  session.startTransaction();
  try {
    const achievement = new Achievement(data);
    await achievement.save({ session });
    
    await auditService.createAuditLog({
      action: 'ACHIEVEMENT_CREATED',
      actorUserId: user.sub,
      entityType: 'Achievement',
      entityId: achievement._id,
      details: { code: achievement.code, name: achievement.name }
    }, { session });
    
    await session.commitTransaction();
    session.endSession();
    return achievement;
  } catch (error) {
    await session.abortTransaction();
    session.endSession();
    throw error;
  }
};

exports.updateAchievement = async (id, data, user) => {
  const session = await mongoose.startSession();
  session.startTransaction();
  try {
    const achievement = await Achievement.findByIdAndUpdate(id, data, { new: true, session });
    if (!achievement) {
      const error = new Error('Achievement not found');
      error.statusCode = 404;
      throw error;
    }
    
    await auditService.createAuditLog({
      action: 'ACHIEVEMENT_UPDATED',
      actorUserId: user.sub,
      entityType: 'Achievement',
      entityId: achievement._id,
      details: { name: achievement.name }
    }, { session });
    
    await session.commitTransaction();
    session.endSession();
    return achievement;
  } catch (error) {
    await session.abortTransaction();
    session.endSession();
    throw error;
  }
};

exports.getAchievements = async (query = {}, page = 1, limit = 20) => {
  const skip = (page - 1) * limit;
  const achievements = await Achievement.find(query).skip(skip).limit(limit).sort({ createdAt: -1 });
  const total = await Achievement.countDocuments(query);
  return {
    achievements,
    pagination: { total, page, limit, pages: Math.ceil(total / limit) }
  };
};

exports.getAchievementById = async (id) => {
  const achievement = await Achievement.findById(id);
  if (!achievement) {
    const error = new Error('Achievement not found');
    error.statusCode = 404;
    throw error;
  }
  return achievement;
};

exports.getDonorAchievements = async (user, page = 1, limit = 20) => {
  const donor = await Donor.findOne({ userId: user.sub });
  if (!donor) {
    const error = new Error('Donor profile not found');
    error.statusCode = 404;
    throw error;
  }
  
  const skip = (page - 1) * limit;
  const donorAchievements = await DonorAchievement.find({ donorId: donor._id })
    .populate('achievementId')
    .skip(skip)
    .limit(limit)
    .sort({ awardedAt: -1 });
    
  const total = await DonorAchievement.countDocuments({ donorId: donor._id });
  
  return {
    donorAchievements,
    pagination: { total, page, limit, pages: Math.ceil(total / limit) }
  };
};

exports.getDonorRecognitionSummary = async (user) => {
  const donor = await Donor.findOne({ userId: user.sub });
  if (!donor) {
    const error = new Error('Donor profile not found');
    error.statusCode = 404;
    throw error;
  }
  
  const earnedCount = await DonorAchievement.countDocuments({ donorId: donor._id });
  const nextMilestone = await Achievement.findOne({ 
    active: true, 
    requirementType: 'DONATION_COUNT', 
    requirementValue: { $gt: donor.totalDonations } 
  }).sort({ requirementValue: 1 });
  
  return {
    totalPoints: donor.totalPoints || 0,
    totalDonations: donor.totalDonations || 0,
    earnedAchievementsCount: earnedCount,
    nextMilestone: nextMilestone ? {
      name: nextMilestone.name,
      donationsNeeded: nextMilestone.requirementValue - donor.totalDonations
    } : null
  };
};
