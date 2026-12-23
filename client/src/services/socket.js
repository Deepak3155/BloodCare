import { io } from 'socket.io-client';

let socketInstance = null;

function resolveSocketUrl() {
  if (import.meta.env.VITE_SOCKET_URL) {
    return import.meta.env.VITE_SOCKET_URL;
  }
  const apiUrl = import.meta.env.VITE_API_URL || 'http://localhost:5000/api/v1';
  return apiUrl.replace(/\/api\/v1\/?$/, '');
}

function getAuthToken() {
  try {
    return (
      localStorage.getItem('accessToken') ||
      localStorage.getItem('token') ||
      sessionStorage.getItem('accessToken') ||
      null
    );
  } catch (_err) {
    return null;
  }
}

export function getTrackingSocket(tokenOverride = null) {
  const token = tokenOverride || getAuthToken();
  const url = resolveSocketUrl();

  if (!socketInstance) {
    socketInstance = io(url, {
      path: '/socket.io',
      withCredentials: true,
      autoConnect: false,
      auth: token ? { token } : undefined,
    });
  } else if (token) {
    socketInstance.auth = { token };
  }

  if (!socketInstance.connected) {
    socketInstance.connect();
  }

  return socketInstance;
}

export function disconnectTrackingSocket() {
  if (socketInstance) {
    socketInstance.disconnect();
    socketInstance = null;
  }
}