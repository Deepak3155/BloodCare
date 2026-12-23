const mongoose = require('mongoose');
const Donor = require('../models/Donor');
const User = require('../models/User');
require('../models/Hospital');
const EmergencyRequest = require('../models/EmergencyRequest');
const DonorTelemetry = require('../models/donorTelemetry.model');
const {
  emitEmergencyTelemetry,
  emitEmergencyTelemetryStopped,
} = require('../sockets/trackingSocket');

const PING_WINDOW_MS = 4000;
const DEFAULT_TTL_MINUTES = 120;
const CLOSED_STATUSES = ['FULFILLED', 'CANCELLED', 'EXPIRED', 'CLOSED'];

const lastPingByDonor = new Map();

function extractUserId(user) {
  return user?.sub || user?.id || user?._id || null;
}

function isValidCoord(lng, lat) {
  return (
    typeof lng === 'number' &&
    typeof lat === 'number' &&
    Number.isFinite(lng) &&
    Number.isFinite(lat) &&
    lng >= -180 &&
    lng <= 180 &&
    lat >= -90 &&
    lat <= 90
  );
}

function formatDonorDisplayName(userDoc) {
  if (!userDoc) return 'Voluntary Donor';
  const first = userDoc.firstName || '';
  const lastInitial = userDoc.lastName ? `${userDoc.lastName.charAt(0)}.` : '';
  return `${first} ${lastInitial}`.trim() || 'Voluntary Donor';
}

async function pingLiveLocation(req, res) {
  try {
    const userId = extractUserId(req.user);
    const { emergencyId, longitude, latitude, accuracyMeters = null } = req.body || {};

    if (!userId) {
      return res.status(401).json({ success: false, message: 'Unauthorized user.' });
    }

    if (!emergencyId || !mongoose.Types.ObjectId.isValid(emergencyId) || !isValidCoord(longitude, latitude)) {
      return res.status(400).json({
        success: false,
        message: 'Valid emergencyId, longitude, and latitude are required.',
      });
    }

    const donor = await Donor.findOne({ userId });
    if (!donor) {
      return res.status(404).json({ success: false, message: 'Donor profile not found.' });
    }

    if (!donor.donorConsent || !donor.privacyConsent) {
      return res.status(403).json({
        success: false,
        message: 'Explicit donor and privacy consent is required for live tracking.',
      });
    }

    if (donor.cooldownUntil && new Date(donor.cooldownUntil) > new Date()) {
      return res.status(409).json({
        success: false,
        message: 'Donor is currently inside deferral/cooldown window.',
      });
    }

    const now = Date.now();
    const key = `${donor._id}:${emergencyId}`;
    const prevTs = lastPingByDonor.get(key) || 0;
    if (now - prevTs < PING_WINDOW_MS) {
      return res.status(429).json({
        success: false,
        message: 'Live location ping rate limit exceeded.',
      });
    }

    const emergency = await EmergencyRequest.findById(emergencyId).select('status');
    if (!emergency || CLOSED_STATUSES.includes(emergency.status)) {
      return res.status(409).json({
        success: false,
        message: 'Emergency request is not active for live tracking.',
      });
    }

    lastPingByDonor.set(key, now);
    const updatedAt = new Date(now);
    const expiresAt = new Date(now + DEFAULT_TTL_MINUTES * 60 * 1000);

    const [telemetry, userDoc] = await Promise.all([
      DonorTelemetry.findOneAndUpdate(
        { donorId: donor._id, emergencyId },
        {
          $set: {
            liveLocation: { type: 'Point', coordinates: [longitude, latitude] },
            accuracyMeters: typeof accuracyMeters === 'number' ? accuracyMeters : null,
            trackingMode: 'SCOPED_LIVE',
            isActive: true,
            locationUpdatedAt: updatedAt,
            expiresAt,
            stoppedAt: null,
            stopReason: null,
          },
        },
        { upsert: true, new: true, setDefaultsOnInsert: true }
      ),
      User.findById(userId).select('firstName lastName').lean(),
    ]);

    await Donor.updateOne(
      { _id: donor._id },
      { $set: { isLiveSharing: true, lastLocationPingAt: updatedAt } }
    );

    const broadcast = {
      emergencyId: String(emergencyId),
      donorId: String(donor._id),
      displayName: formatDonorDisplayName(userDoc),
      bloodGroup: donor.bloodGroup,
      city: donor.city,
      totalDonations: donor.totalDonations || 0,
      coordinates: [longitude, latitude],
      accuracyMeters: telemetry.accuracyMeters,
      trackingMode: 'SCOPED_LIVE',
      isActive: true,
      status: 'EN_ROUTE',
      locationUpdatedAt: updatedAt.toISOString(),
      expiresAt: expiresAt.toISOString(),
    };

    emitEmergencyTelemetry(emergencyId, broadcast);

    return res.status(200).json({ success: true, telemetry, broadcast });
  } catch (err) {
    return res.status(500).json({
      success: false,
      message: 'Failed to update live telemetry.',
      error: err.message,
    });
  }
}

async function stopLiveTracking(req, res) {
  try {
    const userId = extractUserId(req.user);
    const { emergencyId, reason = 'MANUAL_STOP' } = req.body || {};

    if (!userId) {
      return res.status(401).json({ success: false, message: 'Unauthorized user.' });
    }

    const donor = await Donor.findOne({ userId });
    if (!donor) {
      return res.status(404).json({ success: false, message: 'Donor profile not found.' });
    }

    const stoppedAt = new Date();
    const hasValidEmergencyId = emergencyId && mongoose.Types.ObjectId.isValid(emergencyId);
    const filter = hasValidEmergencyId
      ? { donorId: donor._id, emergencyId }
      : { donorId: donor._id, isActive: true };

    await DonorTelemetry.updateMany(filter, {
      $set: { isActive: false, stoppedAt, stopReason: reason },
    });

    await Donor.updateOne({ _id: donor._id }, { $set: { isLiveSharing: false } });

    if (hasValidEmergencyId) {
      emitEmergencyTelemetryStopped(emergencyId, {
        emergencyId: String(emergencyId),
        donorId: String(donor._id),
        stoppedAt: stoppedAt.toISOString(),
        reason,
      });
    }

    return res.status(200).json({
      success: true,
      stoppedAt: stoppedAt.toISOString(),
      reason,
    });
  } catch (err) {
    return res.status(500).json({
      success: false,
      message: 'Failed to stop live tracking.',
      error: err.message,
    });
  }
}

async function getLiveTelemetryForEmergency(req, res) {
  try {
    const { emergencyId } = req.params;
    if (!emergencyId || !mongoose.Types.ObjectId.isValid(emergencyId)) {
      return res.status(400).json({ success: false, message: 'Valid emergencyId is required.' });
    }

    const emergency = await EmergencyRequest.findById(emergencyId)
      .populate('hospitalId', 'displayName legalName address city state latitude longitude')
      .lean();

    if (!emergency) {
      return res.status(404).json({ success: false, message: 'Emergency request not found.' });
    }

    const now = new Date();
    const twoHoursAgo = new Date(now.getTime() - DEFAULT_TTL_MINUTES * 60 * 1000);

    const records = await DonorTelemetry.find({
      emergencyId,
      $or: [
        { isActive: true, expiresAt: { $gt: now } },
        { stopReason: 'ARRIVED', stoppedAt: { $gte: twoHoursAgo } },
      ],
    })
      .populate({
        path: 'donorId',
        select: 'bloodGroup rhFactor city totalDonations userId',
        populate: { path: 'userId', select: 'firstName lastName' },
      })
      .sort({ locationUpdatedAt: -1 })
      .lean();

    const activeDonors = records
      .filter((r) => r.donorId)
      .map((r) => {
        const donor = r.donorId;
        return {
          donorId: String(donor._id),
          displayName: formatDonorDisplayName(donor.userId),
          bloodGroup: donor.bloodGroup,
          city: donor.city || null,
          totalDonations: donor.totalDonations || 0,
          coordinates: r.liveLocation?.coordinates || null,
          accuracyMeters: typeof r.accuracyMeters === 'number' ? r.accuracyMeters : null,
          trackingMode: r.trackingMode || 'SCOPED_LIVE',
          isActive: Boolean(r.isActive),
          status: r.isActive ? 'EN_ROUTE' : r.stopReason === 'ARRIVED' ? 'ARRIVED' : 'STOPPED',
          stopReason: r.stopReason || null,
          stoppedAt: r.stoppedAt ? new Date(r.stoppedAt).toISOString() : null,
          locationUpdatedAt: r.locationUpdatedAt ? new Date(r.locationUpdatedAt).toISOString() : null,
          expiresAt: r.expiresAt ? new Date(r.expiresAt).toISOString() : null,
        };
      });

    const hospital = emergency.hospitalId || {};
    const queuedDonorIds = (emergency.queuedDonors || [])
      .map((entry) => (entry?.donorId ? String(entry.donorId) : null))
      .filter(Boolean);

    return res.status(200).json({
      success: true,
      data: {
        emergency: {
          id: String(emergency._id),
          emergencyCode: emergency.emergencyCode,
          status: emergency.status,
          hospitalName: hospital.displayName || hospital.legalName || null,
          hospitalLocation: emergency.hospitalLocation || hospital.address || null,
          hospitalCity: hospital.city || null,
          hospitalLatitude: typeof hospital.latitude === 'number' ? hospital.latitude : null,
          hospitalLongitude: typeof hospital.longitude === 'number' ? hospital.longitude : null,
        },
        activeDonors,
        queuedDonorIds,
      },
    });
  } catch (err) {
    return res.status(500).json({
      success: false,
      message: 'Failed to retrieve live telemetry snapshot.',
      error: err.message,
    });
  }
}

async function queueDonorAlertsForEmergency(req, res) {
  try {
    const { emergencyId } = req.params;
    const actorUserId = extractUserId(req.user);

    if (!emergencyId || !mongoose.Types.ObjectId.isValid(emergencyId)) {
      return res.status(400).json({ success: false, message: 'Valid emergencyId is required.' });
    }

    const rawIds = Array.isArray(req.body?.donorIds)
      ? req.body.donorIds
      : req.body?.donorId
      ? [req.body.donorId]
      : [];

    const validDonorIds = Array.from(
      new Set(
        rawIds
          .map((id) => String(id).trim())
          .filter((id) => mongoose.Types.ObjectId.isValid(id))
      )
    );

    if (validDonorIds.length === 0) {
      return res.status(400).json({ success: false, message: 'At least one valid donorId is required.' });
    }

    const emergency = await EmergencyRequest.findById(emergencyId);
    if (!emergency) {
      return res.status(404).json({ success: false, message: 'Emergency request not found.' });
    }

    if (CLOSED_STATUSES.includes(emergency.status)) {
      return res.status(409).json({
        success: false,
        message: 'Cannot queue donor alerts for a closed emergency request.',
      });
    }

    if (!Array.isArray(emergency.queuedDonors)) {
      emergency.queuedDonors = [];
    }

    const existingSet = new Set(emergency.queuedDonors.map((entry) => String(entry.donorId)));
    const queuedAt = new Date();
    const validActorId = actorUserId && mongoose.Types.ObjectId.isValid(actorUserId)
      ? actorUserId
      : undefined;

    let addedCount = 0;
    validDonorIds.forEach((donorId) => {
      if (!existingSet.has(donorId)) {
        emergency.queuedDonors.push({
          donorId,
          queuedAt,
          queuedBy: validActorId,
        });
        existingSet.add(donorId);
        addedCount += 1;
      }
    });

    if (addedCount > 0) {
      await emergency.save();
    }

    const queuedDonorIds = emergency.queuedDonors.map((entry) => String(entry.donorId));

    return res.status(200).json({
      success: true,
      data: {
        emergencyId: String(emergency._id),
        addedCount,
        queuedDonorIds,
      },
    });
  } catch (err) {
    return res.status(500).json({
      success: false,
      message: 'Failed to queue donor alerts.',
      error: err.message,
    });
  }
}

async function stopTelemetryForEmergency(emergencyId, reason = 'REQUEST_CLOSED') {
  if (!emergencyId) return;
  const stoppedAt = new Date();
  const activeRecords = await DonorTelemetry.find({ emergencyId, isActive: true }).select('donorId');
  if (!activeRecords.length) return;

  const donorIds = activeRecords.map((r) => r.donorId);

  await DonorTelemetry.updateMany(
    { emergencyId, isActive: true },
    { $set: { isActive: false, stoppedAt, stopReason: reason } }
  );

  await Donor.updateMany(
    { _id: { $in: donorIds } },
    { $set: { isLiveSharing: false } }
  );

  emitEmergencyTelemetryStopped(emergencyId, {
    emergencyId: String(emergencyId),
    stoppedAt: stoppedAt.toISOString(),
    reason,
  });
}

module.exports = {
  pingLiveLocation,
  stopLiveTracking,
  getLiveTelemetryForEmergency,
  queueDonorAlertsForEmergency,
  stopTelemetryForEmergency,
};