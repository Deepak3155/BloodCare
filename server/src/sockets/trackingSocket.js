const { Server } = require('socket.io');
const jwt = require('jsonwebtoken');
const mongoose = require('mongoose');

let ioInstance = null;

const CLOSED_STATUSES = ['FULFILLED', 'CANCELLED', 'EXPIRED', 'CLOSED', 'REJECTED'];

const PRIVILEGED_ROLES = new Set([
  'ADMIN',
  'SUPER_ADMIN',
  'HOSPITAL',
  'HOSPITAL_ADMIN',
  'BLOOD_BANK',
  'BLOOD_BANK_ADMIN',
  'STAFF',
  'DISPATCHER',
  'COORDINATOR',
]);

const COMPATIBLE_RECIPIENT_GROUPS = {
  O_NEGATIVE: ['O_NEGATIVE', 'O_POSITIVE', 'A_NEGATIVE', 'A_POSITIVE', 'B_NEGATIVE', 'B_POSITIVE', 'AB_NEGATIVE', 'AB_POSITIVE'],
  O_POSITIVE: ['O_POSITIVE', 'A_POSITIVE', 'B_POSITIVE', 'AB_POSITIVE'],
  A_NEGATIVE: ['A_NEGATIVE', 'A_POSITIVE', 'AB_NEGATIVE', 'AB_POSITIVE'],
  A_POSITIVE: ['A_POSITIVE', 'AB_POSITIVE'],
  B_NEGATIVE: ['B_NEGATIVE', 'B_POSITIVE', 'AB_NEGATIVE', 'AB_POSITIVE'],
  B_POSITIVE: ['B_POSITIVE', 'AB_POSITIVE'],
  AB_NEGATIVE: ['AB_NEGATIVE', 'AB_POSITIVE'],
  AB_POSITIVE: ['AB_POSITIVE'],
  'O-': ['O-', 'O+', 'A-', 'A+', 'B-', 'B+', 'AB-', 'AB+'],
  'O+': ['O+', 'A+', 'B+', 'AB+'],
  'A-': ['A-', 'A+', 'AB-', 'AB+'],
  'A+': ['A+', 'AB+'],
  'B-': ['B-', 'B+', 'AB-', 'AB+'],
  'B+': ['B+', 'AB+'],
  'AB-': ['AB-', 'AB+'],
  'AB+': ['AB+'],
};

function parseCookies(cookieHeader = '') {
  return cookieHeader
    .split(';')
    .map((part) => part.trim())
    .filter(Boolean)
    .reduce((acc, item) => {
      const idx = item.indexOf('=');
      if (idx > 0) {
        acc[item.slice(0, idx)] = decodeURIComponent(item.slice(idx + 1));
      }
      return acc;
    }, {});
}

function extractToken(socket) {
  const authToken = socket.handshake?.auth?.token;
  if (authToken) return authToken.replace(/^Bearer\s+/i, '');

  const headerAuth = socket.handshake?.headers?.authorization;
  if (headerAuth && headerAuth.startsWith('Bearer ')) {
    return headerAuth.slice(7);
  }

  const cookies = parseCookies(socket.handshake?.headers?.cookie || '');
  return cookies.accessToken || cookies.token || null;
}

async function canAccessEmergencyRoom(user, emergencyId) {
  if (!user?.id || !emergencyId) return false;

  const role = String(user.role || '').toUpperCase();
  if (PRIVILEGED_ROLES.has(role)) {
    return true;
  }

  const EmergencyModel =
    mongoose.models.EmergencyRequest ||
    require('../models/EmergencyRequest');

  const idStr = String(emergencyId).trim();
  const query = mongoose.Types.ObjectId.isValid(idStr)
    ? { _id: idStr }
    : { emergencyCode: idStr };

  const emergency = await EmergencyModel.findOne(query).lean();
  if (!emergency) return false;

  if (emergency.requestedBy && String(emergency.requestedBy) === String(user.id)) {
    return true;
  }

  if (CLOSED_STATUSES.includes(emergency.status)) {
    return false;
  }

  const DonorModel = mongoose.models.Donor || require('../models/Donor');
  const donor = await DonorModel.findOne({ userId: user.id }).lean();
  if (!donor) return false;

  if (
    donor.donorStatus !== 'ACTIVE' ||
    donor.availabilityStatus !== 'AVAILABLE' ||
    !donor.emergencyAvailability ||
    !donor.donorConsent ||
    !donor.privacyConsent
  ) {
    return false;
  }

  if (donor.cooldownUntil && new Date(donor.cooldownUntil) > new Date()) {
    return false;
  }

  const compatibleGroups =
    COMPATIBLE_RECIPIENT_GROUPS[donor.bloodGroup] ||
    (donor.bloodGroup ? [donor.bloodGroup] : []);

  return compatibleGroups.includes(emergency.bloodGroup);
}

function initTrackingSocket(httpServer, allowedOrigins = []) {
  if (ioInstance) return ioInstance;

  const corsOrigins =
    allowedOrigins.length > 0
      ? allowedOrigins
      : ['http://localhost:5173', 'http://127.0.0.1:5173'];

  ioInstance = new Server(httpServer, {
    path: '/socket.io',
    cors: {
      origin: corsOrigins,
      credentials: true,
    },
  });

  ioInstance.use((socket, next) => {
    try {
      const token = extractToken(socket);
      if (!token) {
        return next(new Error('UNAUTHORIZED_SOCKET'));
      }
      const secret =
        process.env.JWT_ACCESS_SECRET ||
        process.env.JWT_SECRET ||
        process.env.ACCESS_TOKEN_SECRET;
      if (!secret) {
        return next(new Error('SOCKET_AUTH_MISCONFIGURED'));
      }
      const payload = jwt.verify(token, secret);
      socket.user = {
        id: payload.sub || payload.id || payload._id,
        role: payload.role,
      };
      return next();
    } catch (_err) {
      return next(new Error('INVALID_SOCKET_TOKEN'));
    }
  });

  ioInstance.on('connection', (socket) => {
    console.log(`Socket connected: ${socket.id} (user=${socket.user?.id || 'unknown'})`);

    socket.on('tracking:join', async ({ emergencyId } = {}) => {
      if (!emergencyId) return;
      try {
        const authorized = await canAccessEmergencyRoom(socket.user, emergencyId);
        if (!authorized) {
          socket.emit('tracking:error', {
            code: 'FORBIDDEN_ROOM_ACCESS',
            message: 'You are not authorized to join this emergency tracking room.',
          });
          return;
        }
        const room = `emergency:${String(emergencyId)}`;
        socket.join(room);
        socket.emit('tracking:joined', { room, emergencyId: String(emergencyId) });
      } catch (err) {
        console.error('tracking:join error:', err.message);
        socket.emit('tracking:error', {
          code: 'ROOM_JOIN_FAILED',
          message: 'Unable to verify emergency tracking room access.',
        });
      }
    });

    socket.on('tracking:leave', ({ emergencyId } = {}) => {
      if (!emergencyId) return;
      const room = `emergency:${String(emergencyId)}`;
      socket.leave(room);
    });

    socket.on('disconnect', () => {
      console.log(`Socket disconnected: ${socket.id}`);
    });
  });

  return ioInstance;
}

function getTrackingIO() {
  return ioInstance;
}

function emitEmergencyTelemetry(emergencyId, payload) {
  if (!ioInstance || !emergencyId) return;
  ioInstance.to(`emergency:${String(emergencyId)}`).emit('telemetry:update', payload);
}

function emitEmergencyTelemetryStopped(emergencyId, payload) {
  if (!ioInstance || !emergencyId) return;
  ioInstance.to(`emergency:${String(emergencyId)}`).emit('telemetry:stopped', payload);
}

module.exports = {
  initTrackingSocket,
  getTrackingIO,
  emitEmergencyTelemetry,
  emitEmergencyTelemetryStopped,
};