const certificateService = require('../services/certificate.service');
const { successResponse } = require('../utils/response');

exports.generateCertificate = async (req, res, next) => {
  try {
    const result = await certificateService.generateCertificate(req.params.donationId, req.user);
    return successResponse(res, 201, 'Certificate generated successfully', result);
  } catch (error) {
    next(error);
  }
};

exports.getCertificates = async (req, res, next) => {
  try {
    const page = parseInt(req.query.page, 10) || 1;
    const limit = Math.min(Math.max(parseInt(req.query.limit, 10) || 20, 1), 100);
    const result = await certificateService.getCertificates(req.user, {}, page, limit);
    return successResponse(res, 200, 'Certificates retrieved', result);
  } catch (error) {
    next(error);
  }
};

exports.getCertificateById = async (req, res, next) => {
  try {
    const result = await certificateService.getCertificateById(req.params.id, req.user);
    return successResponse(res, 200, 'Certificate retrieved', result);
  } catch (error) {
    next(error);
  }
};

exports.verifyCertificate = async (req, res, next) => {
  try {
    const result = await certificateService.verifyCertificatePublic(req.params.certificateCode);
    return successResponse(res, 200, 'Certificate verification result', result);
  } catch (error) {
    next(error);
  }
};

exports.revokeCertificate = async (req, res, next) => {
  try {
    const result = await certificateService.revokeCertificate(req.params.id, req.user);
    return successResponse(res, 200, 'Certificate revoked successfully', result);
  } catch (error) {
    next(error);
  }
};
