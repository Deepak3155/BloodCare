import { io } from 'socket.io-client';
import useAuthStore from '../store/authStore';

let socketInstance = null;

function resolveSocketUrl() {
  if (import.meta.env.VITE_SOCKET_URL) {
    return import.meta.env.VITE_SOCKET_URL;
  }
  const apiUrl = import.meta.env.VITE_API_URL;
  if (apiUrl && /^https?:\/\//i.test(apiUrl)) {
    return apiUrl.replace(/\/api\/v1\/?$/, '');
  }
  // undefined => same-origin (uses Vite /socket.io proxy in local dev)
  return undefined;
}

function getAuthToken() {
  try {
    const storeToken = useAuthStore.getState().accessToken;
    if (storeToken) return storeToken;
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
  } else if (token && socketInstance.auth?.token !== token) {
    socketInstance.auth = { token };
    if (socketInstance.connected) {
      socketInstance.disconnect().connect();
      return socketInstance;
    }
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