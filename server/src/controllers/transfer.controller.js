const transferService = require('../services/bloodTransfer.service');
const { successResponse, errorResponse } = require('../utils/response');

exports.requestTransfer = async (req, res, next) => {
  try {
    const result = await transferService.requestTransfer(req.body, req.user);
    return successResponse(res, 201, 'Transfer requested successfully', result);
  } catch (error) {
    next(error);
  }
};

exports.dispatchTransfer = async (req, res, next) => {
  try {
    const result = await transferService.dispatchTransfer(req.params.id, req.body, req.user);
    return successResponse(res, 200, 'Transfer dispatched successfully', result);
  } catch (error) {
    next(error);
  }
};

exports.receiveTransfer = async (req, res, next) => {
  try {
    const result = await transferService.receiveTransfer(req.params.id, req.body, req.user);
    return successResponse(res, 200, 'Transfer received successfully', result);
  } catch (error) {
    next(error);
  }
};
