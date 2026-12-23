const { Server } = require('socket.io');
const jwt = require('jsonwebtoken');

let ioInstance = null;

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

function initTrackingSocket(httpServer, allowedOrigins = []) {
  if (ioInstance) return ioInstance;

  ioInstance = new Server(httpServer, {
    path: '/socket.io',
    cors: {
      origin: allowedOrigins.length > 0 ? allowedOrigins : true,
      credentials: true,
    },
  });

  ioInstance.use((socket, next) => {
    try {
      const token = extractToken(socket);
      if (!token) {
        return next(new Error('UNAUTHORIZED_SOCKET'));
      }
      const secret = process.env.JWT_SECRET || process.env.ACCESS_TOKEN_SECRET;
      if (!secret) {
        return next(new Error('SOCKET_AUTH_MISCONFIGURED'));
      }
      const payload = jwt.verify(token, secret);
      socket.user = {
        id: payload.id || payload._id || payload.sub,
        role: payload.role,
      };
      return next();
    } catch (_err) {
      return next(new Error('INVALID_SOCKET_TOKEN'));
    }
  });

  ioInstance.on('connection', (socket) => {
    socket.on('tracking:join', ({ emergencyId } = {}) => {
      if (!emergencyId) return;
      const room = `emergency:${String(emergencyId)}`;
      socket.join(room);
      socket.emit('tracking:joined', { room, emergencyId: String(emergencyId) });
    });

    socket.on('tracking:leave', ({ emergencyId } = {}) => {
      if (!emergencyId) return;
      const room = `emergency:${String(emergencyId)}`;
      socket.leave(room);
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
