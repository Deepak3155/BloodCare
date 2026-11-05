const reportingService = require('../services/reporting.service');
const { reportFilterSchema } = require('../validators/reporting.validators');
const { successResponse } = require('../utils/response');

const buildHandler = (serviceMethod) => async (req, res, next) => {
  try {
    const filters = reportFilterSchema.parse(req.query);
    const result = await serviceMethod(req.user, filters);
    return successResponse(res, 200, 'Report generated', result);
  } catch (error) {
    next(error);
  }
};

exports.getDashboardSummary = buildHandler(reportingService.getDashboardSummary);
exports.getInventoryReport = buildHandler(reportingService.getInventoryReport);
exports.getDonationReport = buildHandler(reportingService.getDonationReport);
exports.getBloodRequestReport = buildHandler(reportingService.getBloodRequestReport);
exports.getEmergencyRequestReport = buildHandler(reportingService.getEmergencyRequestReport);
exports.getTransferReport = buildHandler(reportingService.getTransferReport);
exports.getDonorReport = buildHandler(reportingService.getDonorReport);
exports.getCampReport = buildHandler(reportingService.getCampReport);
exports.getHospitalReport = buildHandler(reportingService.getHospitalReport);
exports.getMonetaryDonationReport = buildHandler(reportingService.getMonetaryDonationReport);
exports.getAchievementReport = buildHandler(reportingService.getAchievementReport);
