const service = require('../services/inventory.service');
const reservationService = require('../services/bloodReservation.service');
const issueService = require('../services/bloodIssue.service');
const { successResponse, errorResponse } = require('../utils/response');

exports.getAvailability = async (req, res, next) => {
  try {
    const result = await service.getAvailability(req.query, req.user);
    return successResponse(res, 200, 'Inventory Availability', result);
  } catch (error) {
    next(error);
  }
};

exports.getInventoryList = async (req, res, next) => {
  try {
    const { page, limit, ...filters } = req.query;
    const safeLimit = Math.min(Math.max(Number(limit) || 50, 1), 100);
    const result = await service.getInventoryList(filters, page, safeLimit, req.user);
    return successResponse(res, 200, 'Inventory List', result);
  } catch (error) {
    next(error);
  }
};

exports.reserveComponent = async (req, res, next) => {
  try {
    // req.body = { componentId }
    const result = await reservationService.reserveInventory(req.params.requestId, req.body, req.user.sub, req.user.hospitalId, req.user);
    return successResponse(res, 201, 'Inventory Reserved', result);
  } catch (error) {
    if (error.statusCode) return errorResponse(res, error.statusCode, error.message);
    next(error);
  }
};

exports.issueComponent = async (req, res, next) => {
  try {
    const result = await issueService.issueBlood(req.body, req.user.sub, req.user);
    return successResponse(res, 201, 'Blood Issued successfully', result);
  } catch (error) {
    if (error.statusCode) return errorResponse(res, error.statusCode, error.message);
    next(error);
  }
};

exports.releaseReservation = async (req, res, next) => {
  try {
    const { reason } = req.body || {};
    const result = await reservationService.releaseReservation(req.params.reservationId, req.user.sub, reason, req.user);
    return successResponse(res, 200, 'Reservation Released', result);
  } catch (error) {
    if (error.statusCode) return errorResponse(res, error.statusCode, error.message);
    next(error);
  }
};
