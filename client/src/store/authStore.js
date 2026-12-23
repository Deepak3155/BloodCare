import { create } from 'zustand';
import api from '../services/api';

let initPromise = null;

function teardownSocketSafely() {
  import('../services/socket')
    .then(({ disconnectTrackingSocket }) => {
      disconnectTrackingSocket?.();
    })
    .catch(() => {});
}

const useAuthStore = create((set, get) => ({
  user: null,
  accessToken: null,
  isAuthenticated: false,
  isLoading: false,
  isInitialized: false,

  setAuth: (user, accessToken) =>
    set({
      user,
      accessToken,
      isAuthenticated: !!user,
    }),

  clearAuth: () => {
    teardownSocketSafely();
    set({
      user: null,
      accessToken: null,
      isAuthenticated: false,
    });
  },

  login: async (credentials) => {
    set({ isLoading: true });
    try {
      const { data } = await api.post('/auth/login', credentials);
      const { user, accessToken } = data.data;
      get().setAuth(user, accessToken);
      return { success: true };
    } catch (error) {
      return { success: false, error: error.response?.data?.message || 'Login failed' };
    } finally {
      set({ isLoading: false });
    }
  },

  register: async (userData) => {
    set({ isLoading: true });
    try {
      await api.post('/auth/register', userData);
      return { success: true };
    } catch (error) {
      return { success: false, error: error.response?.data?.message || 'Registration failed' };
    } finally {
      set({ isLoading: false });
    }
  },

  logout: async () => {
    try {
      await api.post('/auth/logout');
    } catch (e) {
      console.error('Logout API failed', e);
    } finally {
      get().clearAuth();
    }
  },

  refreshSession: async () => {
    try {
      const { data } = await api.post('/auth/refresh');
      const { accessToken } = data.data;

      const meRes = await api.get('/auth/me', {
        headers: { Authorization: `Bearer ${accessToken}` },
      });
      get().setAuth(meRes.data.data.user, accessToken);
      return true;
    } catch {
      get().clearAuth();
      return false;
    }
  },

  fetchCurrentUser: async () => {
    try {
      const { data } = await api.get('/auth/me');
      set({ user: data.data.user });
    } catch (error) {
      console.error('Failed to fetch user', error);
    }
  },

  initialize: async () => {
    if (initPromise) return initPromise;
    set({ isInitialized: false });
    initPromise = (async () => {
      try {
        await get().refreshSession();
      } finally {
        set({ isInitialized: true });
        initPromise = null;
      }
    })();
    return initPromise;
  },
}));

export default useAuthStore;