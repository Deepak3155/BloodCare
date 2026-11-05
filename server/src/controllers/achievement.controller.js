const achievementService = require('../services/achievement.service');
const { createAchievementSchema, updateAchievementSchema } = require('../validators/achievement.validators');
const { successResponse } = require('../utils/response');

exports.createAchievement = async (req, res, next) => {
  try {
    const validatedData = createAchievementSchema.parse(req.body);
    const result = await achievementService.createAchievement(validatedData, req.user);
    return successResponse(res, 201, 'Achievement created', result);
  } catch (error) {
    next(error);
  }
};

exports.updateAchievement = async (req, res, next) => {
  try {
    const validatedData = updateAchievementSchema.parse(req.body);
    const result = await achievementService.updateAchievement(req.params.id, validatedData, req.user);
    return successResponse(res, 200, 'Achievement updated', result);
  } catch (error) {
    next(error);
  }
};

exports.getAchievements = async (req, res, next) => {
  try {
    const page = parseInt(req.query.page, 10) || 1;
    const limit = Math.min(Math.max(parseInt(req.query.limit, 10) || 20, 1), 100);
    const result = await achievementService.getAchievements({}, page, limit);
    return successResponse(res, 200, 'Achievements retrieved', result);
  } catch (error) {
    next(error);
  }
};

exports.getAchievementById = async (req, res, next) => {
  try {
    const result = await achievementService.getAchievementById(req.params.id);
    return successResponse(res, 200, 'Achievement retrieved', result);
  } catch (error) {
    next(error);
  }
};

exports.getDonorAchievements = async (req, res, next) => {
  try {
    const page = parseInt(req.query.page, 10) || 1;
    const limit = Math.min(Math.max(parseInt(req.query.limit, 10) || 20, 1), 100);
    const result = await achievementService.getDonorAchievements(req.user, page, limit);
    return successResponse(res, 200, 'Donor achievements retrieved', result);
  } catch (error) {
    next(error);
  }
};

exports.getDonorRecognitionSummary = async (req, res, next) => {
  try {
    const result = await achievementService.getDonorRecognitionSummary(req.user);
    return successResponse(res, 200, 'Donor recognition summary retrieved', result);
  } catch (error) {
    next(error);
  }
};
