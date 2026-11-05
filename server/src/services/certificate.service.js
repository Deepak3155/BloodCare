const mongoose = require('mongoose');
const { Certificate, Donation, Donor, BloodBank, User } = require('../models');
const { generateCode } = require('./sequence.service');
const auditService = require('./audit.service');
const notificationService = require('./notification.service');
const { COLLECTION_STATUS, USER_ROLES } = require('../constants');

exports.generateCertificate = async (donationId, user) => {
  let donorRecord = await Donor.findOne({ userId: user.sub });
  
  // Verify donation exists and fetch it
  const donation = await Donation.findById(donationId).populate('bloodBankId');
  if (!donation) {
    const error = new Error('Donation not found');
    error.statusCode = 404;
    throw error;
  }

  // Check Authorization
  if (user.role === USER_ROLES.DONOR) {
    if (!donorRecord || donation.donorId.toString() !== donorRecord._id.toString()) {
      const error = new Error('Not authorized to access this donation');
      error.statusCode = 403;
      throw error;
    }
  } else if (user.role === USER_ROLES.BLOOD_BANK_ADMIN || user.role === USER_ROLES.STAFF) {
    if (donation.bloodBankId._id.toString() !== user.bloodBankId.toString()) {
      const error = new Error('Not authorized for this blood bank');
      error.statusCode = 403;
      throw error;
    }
  } else if (user.role !== USER_ROLES.SUPER_ADMIN) {
      const error = new Error('Not authorized');
      error.statusCode = 403;
      throw error;
  }

  // Eligibility check
  if (donation.collectionStatus !== COLLECTION_STATUS.COLLECTED) {
    const error = new Error('Donation is not completed/collected');
    error.statusCode = 400;
    throw error;
  }

  const session = await mongoose.startSession();
  session.startTransaction();
  try {
    let certificate = await Certificate.findOne({ donationId, status: 'ACTIVE' }).session(session);
    
    if (certificate) {
      await session.commitTransaction();
      session.endSession();
      return certificate;
    }

    const certificateCode = await generateCode('CERT', 'CertificateCode', 6, session);

    certificate = new Certificate({
      certificateCode,
      donorId: donation.donorId,
      donationId: donation._id,
      certificateType: 'DONATION',
      issueDate: new Date(),
      status: 'ACTIVE'
    });

    await certificate.save({ session });

    await auditService.createAuditLog({
      action: 'CERTIFICATE_CREATED',
      actorUserId: user.sub,
      entityType: 'Certificate',
      entityId: certificate._id,
      details: { certificateCode, donationId }
    }, { session });

    // Send notification to the donor
    const donorUser = await Donor.findById(donation.donorId).select('userId');
    if (donorUser && donorUser.userId) {
      await notificationService.createNotification({
        userId: donorUser.userId,
        type: 'CERTIFICATE_AVAILABLE',
        title: 'Donation Certificate Available',
        message: 'Your blood donation certificate has been generated and is ready to view.',
        priority: 'NORMAL',
        relatedEntityType: 'Certificate',
        relatedEntityId: certificate._id
      }, { session });
    }

    await session.commitTransaction();
    session.endSession();
    return certificate;
  } catch (error) {
    await session.abortTransaction();
    session.endSession();
    // Idempotency concurrent check
    if (error.code === 11000) {
      const existingCert = await Certificate.findOne({ donationId, status: 'ACTIVE' });
      if (existingCert) return existingCert;
    }
    throw error;
  }
};

exports.getCertificates = async (user, query = {}, page = 1, limit = 20) => {
  const skip = (page - 1) * limit;
  let filter = { ...query };

  if (user.role === USER_ROLES.DONOR) {
    const donor = await Donor.findOne({ userId: user.sub });
    if (!donor) return { certificates: [], pagination: { total: 0, page, limit, pages: 0 } };
    filter.donorId = donor._id;
  } else if (user.role === USER_ROLES.BLOOD_BANK_ADMIN || user.role === USER_ROLES.STAFF) {
    // Requires finding certificates for donations in their blood bank
    const donations = await Donation.find({ bloodBankId: user.bloodBankId }).select('_id');
    filter.donationId = { $in: donations.map(d => d._id) };
  }

  const certificates = await Certificate.find(filter)
    .populate({
      path: 'donationId',
      select: 'donationDate donationType bloodBankId',
      populate: { path: 'bloodBankId', select: 'name' }
    })
    .skip(skip)
    .limit(limit)
    .sort({ issueDate: -1 });

  const total = await Certificate.countDocuments(filter);
  
  return {
    certificates,
    pagination: { total, page, limit, pages: Math.ceil(total / limit) }
  };
};

exports.getCertificateById = async (id, user) => {
  const certificate = await Certificate.findById(id).populate({
    path: 'donationId',
    populate: { path: 'bloodBankId', select: 'name' }
  });

  if (!certificate) {
    const error = new Error('Certificate not found');
    error.statusCode = 404;
    throw error;
  }

  // Authorization check
  if (user.role === USER_ROLES.DONOR) {
    const donor = await Donor.findOne({ userId: user.sub });
    if (!donor || certificate.donorId.toString() !== donor._id.toString()) {
      const error = new Error('Not authorized to access this certificate');
      error.statusCode = 403;
      throw error;
    }
  } else if (user.role === USER_ROLES.BLOOD_BANK_ADMIN || user.role === USER_ROLES.STAFF) {
    if (certificate.donationId.bloodBankId._id.toString() !== user.bloodBankId.toString()) {
      const error = new Error('Not authorized to access this certificate');
      error.statusCode = 403;
      throw error;
    }
  }

  return certificate;
};

exports.verifyCertificatePublic = async (certificateCode) => {
  const certificate = await Certificate.findOne({ certificateCode })
    .populate({
      path: 'donationId',
      select: 'donationDate bloodBankId',
      populate: { path: 'bloodBankId', select: 'name' }
    })
    .populate({
      path: 'donorId',
      select: 'userId',
      populate: { path: 'userId', select: 'firstName lastName' }
    });

  if (!certificate) {
    const error = new Error('Certificate not found');
    error.statusCode = 404;
    throw error;
  }

  return {
    valid: certificate.status === 'ACTIVE',
    certificateCode: certificate.certificateCode,
    issueDate: certificate.issueDate,
    status: certificate.status,
    donationDate: certificate.donationId ? certificate.donationId.donationDate : null,
    issuingOrganization: certificate.donationId && certificate.donationId.bloodBankId ? certificate.donationId.bloodBankId.name : 'Unknown',
    donorName: certificate.donorId && certificate.donorId.userId ? 
      `${certificate.donorId.userId.firstName} ${certificate.donorId.userId.lastName || ''}`.trim() : 'Anonymous'
  };
};

exports.revokeCertificate = async (id, user) => {
  // Only STAFF or ADMIN can revoke
  if (user.role === USER_ROLES.DONOR) {
    const error = new Error('Donors cannot revoke certificates');
    error.statusCode = 403;
    throw error;
  }

  const certificate = await Certificate.findById(id).populate('donationId');
  if (!certificate) {
    const error = new Error('Certificate not found');
    error.statusCode = 404;
    throw error;
  }

  if (user.role === USER_ROLES.BLOOD_BANK_ADMIN || user.role === USER_ROLES.STAFF) {
    if (certificate.donationId.bloodBankId.toString() !== user.bloodBankId.toString()) {
      const error = new Error('Not authorized to revoke this certificate');
      error.statusCode = 403;
      throw error;
    }
  }

  const session = await mongoose.startSession();
  session.startTransaction();
  try {
    certificate.status = 'REVOKED';
    await certificate.save({ session });

    await auditService.createAuditLog({
      action: 'CERTIFICATE_REVOKED',
      actorUserId: user.sub,
      entityType: 'Certificate',
      entityId: certificate._id,
      details: { certificateCode: certificate.certificateCode }
    }, { session });

    await session.commitTransaction();
    session.endSession();
    return certificate;
  } catch (error) {
    await session.abortTransaction();
    session.endSession();
    throw error;
  }
};
