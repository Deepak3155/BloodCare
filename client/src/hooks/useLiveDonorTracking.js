import { useCallback, useEffect, useRef, useState } from 'react';
import { getTrackingSocket } from '../services/socket';

const PING_INTERVAL_MS = 6000;

function resolveApiBaseUrl(overrideUrl) {
  if (overrideUrl) return overrideUrl;
  const envUrl = import.meta.env.VITE_API_URL;
  if (!envUrl) return '/api/v1';
  return envUrl.endsWith('/api/v1') ? envUrl : `${envUrl.replace(/\/+$/, '')}/api/v1`;
}

export function useLiveDonorTracking({
  emergencyId,
  apiBaseUrl,
  getAuthHeaders,
  onTelemetryUpdate,
  onTelemetryStopped,
}) {
  const [isSharing, setIsSharing] = useState(false);
  const [status, setStatus] = useState('IDLE'); // IDLE | STARTING | ACTIVE | ERROR | STOPPED
  const [error, setError] = useState(null);
  const [lastPing, setLastPing] = useState(null);

  const watchIdRef = useRef(null);
  const abortRef = useRef(null);
  const lastSentAtRef = useRef(0);
  const isSharingRef = useRef(false);
  const socketCleanupRef = useRef(null);
  const baseUrl = resolveApiBaseUrl(apiBaseUrl);

  const sendPing = useCallback(
    async (coords) => {
      if (!emergencyId) return;
      abortRef.current?.abort();
      const controller = new AbortController();
      abortRef.current = controller;

      const headers = {
        'Content-Type': 'application/json',
        ...(getAuthHeaders ? getAuthHeaders() : {}),
      };

      const res = await fetch(`${baseUrl}/geolocation/live/ping`, {
        method: 'POST',
        credentials: 'include',
        headers,
        signal: controller.signal,
        body: JSON.stringify({
          emergencyId,
          longitude: coords.longitude,
          latitude: coords.latitude,
          accuracyMeters: coords.accuracy ?? null,
        }),
      });

      if (res.status === 429) {
        return;
      }

      if (!res.ok) {
        const data = await res.json().catch(() => ({}));
        throw new Error(data.message || `Ping failed (${res.status})`);
      }

      const data = await res.json().catch(() => ({}));
      const meta = {
        coordinates: [coords.longitude, coords.latitude],
        accuracyMeters: coords.accuracy ?? null,
        updatedAt: data.broadcast?.locationUpdatedAt || new Date().toISOString(),
        expiresAt: data.broadcast?.expiresAt || null,
      };
      setLastPing(meta);
      onTelemetryUpdate?.(meta);
    },
    [baseUrl, emergencyId, getAuthHeaders, onTelemetryUpdate]
  );

  const teardownSocketListeners = useCallback(() => {
    if (socketCleanupRef.current) {
      socketCleanupRef.current();
      socketCleanupRef.current = null;
    }
  }, []);

  const stopSharing = useCallback(
    async (reason = 'MANUAL_STOP') => {
      if (watchIdRef.current !== null && navigator.geolocation) {
        navigator.geolocation.clearWatch(watchIdRef.current);
        watchIdRef.current = null;
      }
      abortRef.current?.abort();
      teardownSocketListeners();

      if (emergencyId) {
        try {
          const socket = getTrackingSocket();
          socket.emit('tracking:leave', { emergencyId });
        } catch (_err) {
          // Ignore socket leave errors during teardown
        }
      }

      lastSentAtRef.current = 0;
      isSharingRef.current = false;
      setIsSharing(false);
      setStatus('STOPPED');

      if (emergencyId) {
        try {
          const headers = {
            'Content-Type': 'application/json',
            ...(getAuthHeaders ? getAuthHeaders() : {}),
          };
          await fetch(`${baseUrl}/geolocation/live/stop`, {
            method: 'POST',
            credentials: 'include',
            headers,
            body: JSON.stringify({ emergencyId, reason }),
          });
        } catch (_err) {
          // Ignore teardown network errors
        }
      }

      onTelemetryStopped?.({ emergencyId, reason });
    },
    [baseUrl, emergencyId, getAuthHeaders, onTelemetryStopped, teardownSocketListeners]
  );

  const startSharing = useCallback(() => {
    if (!emergencyId) {
      setError('No active emergency dispatch selected.');
      setStatus('ERROR');
      return;
    }
    if (!navigator.geolocation) {
      setError('Geolocation is not supported in this browser.');
      setStatus('ERROR');
      return;
    }

    // Prevent duplicate watchers if called repeatedly
    if (watchIdRef.current !== null) {
      navigator.geolocation.clearWatch(watchIdRef.current);
      watchIdRef.current = null;
    }
    teardownSocketListeners();

    setError(null);
    setStatus('STARTING');
    lastSentAtRef.current = 0;

    const socket = getTrackingSocket();
    const joinRoom = () => {
      socket.emit('tracking:join', { emergencyId });
    };
    const handleSocketError = (payload) => {
      if (payload?.message) {
        setError(payload.message);
      }
    };

    if (socket.connected) {
      joinRoom();
    }
    socket.on('connect', joinRoom);
    socket.on('tracking:error', handleSocketError);

    socketCleanupRef.current = () => {
      socket.off('connect', joinRoom);
      socket.off('tracking:error', handleSocketError);
    };

    watchIdRef.current = navigator.geolocation.watchPosition(
      async (pos) => {
        const now = Date.now();
        if (lastSentAtRef.current !== 0 && now - lastSentAtRef.current < PING_INTERVAL_MS) {
          return;
        }
        lastSentAtRef.current = now;

        try {
          await sendPing(pos.coords);
          isSharingRef.current = true;
          setIsSharing(true);
          setStatus('ACTIVE');
          setError(null);
        } catch (err) {
          if (err?.name === 'AbortError') return;
          setError(err.message);
          setStatus('ERROR');
        }
      },
      (geoErr) => {
        setError(geoErr.message || 'Location permission denied or unavailable.');
        setStatus('ERROR');
        isSharingRef.current = false;
        setIsSharing(false);
      },
      { enableHighAccuracy: true, maximumAge: 5000, timeout: 10000 }
    );
  }, [emergencyId, sendPing, teardownSocketListeners]);

  useEffect(() => {
    return () => {
      if (watchIdRef.current !== null && navigator.geolocation) {
        navigator.geolocation.clearWatch(watchIdRef.current);
        watchIdRef.current = null;
      }
      abortRef.current?.abort();
      teardownSocketListeners();

      if (isSharingRef.current && emergencyId) {
        isSharingRef.current = false;
        try {
          const socket = getTrackingSocket();
          socket.emit('tracking:leave', { emergencyId });
        } catch (_err) {
          // Ignore teardown errors
        }
        const headers = {
          'Content-Type': 'application/json',
          ...(getAuthHeaders ? getAuthHeaders() : {}),
        };
        fetch(`${baseUrl}/geolocation/live/stop`, {
          method: 'POST',
          credentials: 'include',
          keepalive: true,
          headers,
          body: JSON.stringify({ emergencyId, reason: 'UNMOUNT' }),
        }).catch(() => {});
      }
    };
  }, [baseUrl, emergencyId, getAuthHeaders, teardownSocketListeners]);

  return { isSharing, status, error, lastPing, startSharing, stopSharing };
}