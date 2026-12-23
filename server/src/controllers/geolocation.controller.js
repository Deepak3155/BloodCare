const Donor = require('../models/Donor');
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

async function pingLiveLocation(req, res) {
  try {
    const userId = req.user?.id || req.user?._id;
    const { emergencyId, longitude, latitude, accuracyMeters = null } = req.body || {};

    if (!emergencyId || !isValidCoord(longitude, latitude)) {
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

    const telemetry = await DonorTelemetry.findOneAndUpdate(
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
    );

    await Donor.updateOne(
      { _id: donor._id },
      { $set: { isLiveSharing: true, lastLocationPingAt: updatedAt } }
    );

    const broadcast = {
      emergencyId: String(emergencyId),
      donorId: String(donor._id),
      coordinates: [longitude, latitude],
      accuracyMeters: telemetry.accuracyMeters,
      trackingMode: 'SCOPED_LIVE',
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
    const userId = req.user?.id || req.user?._id;
    const { emergencyId, reason = 'MANUAL_STOP' } = req.body || {};

    const donor = await Donor.findOne({ userId });
    if (!donor) {
      return res.status(404).json({ success: false, message: 'Donor profile not found.' });
    }

    const stoppedAt = new Date();
    const filter = emergencyId
      ? { donorId: donor._id, emergencyId }
      : { donorId: donor._id, isActive: true };

    await DonorTelemetry.updateMany(filter, {
      $set: { isActive: false, stoppedAt, stopReason: reason },
    });

    await Donor.updateOne({ _id: donor._id }, { $set: { isLiveSharing: false } });

    if (emergencyId) {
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
  stopTelemetryForEmergency,
};
