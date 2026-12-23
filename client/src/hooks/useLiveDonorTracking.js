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

  const stopSharing = useCallback(
    async (reason = 'MANUAL_STOP') => {
      if (watchIdRef.current !== null && navigator.geolocation) {
        navigator.geolocation.clearWatch(watchIdRef.current);
        watchIdRef.current = null;
      }
      abortRef.current?.abort();
      setIsSharing(false);
      setStatus('STOPPED');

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

      onTelemetryStopped?.({ emergencyId, reason });
    },
    [baseUrl, emergencyId, getAuthHeaders, onTelemetryStopped]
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

    setError(null);
    setStatus('STARTING');

    const socket = getTrackingSocket();
    socket.emit('tracking:join', { emergencyId });

    watchIdRef.current = navigator.geolocation.watchPosition(
      async (pos) => {
        const now = Date.now();
        if (now - lastSentAtRef.current < PING_INTERVAL_MS) return;
        lastSentAtRef.current = now;

        try {
          await sendPing(pos.coords);
          setIsSharing(true);
          setStatus('ACTIVE');
        } catch (err) {
          setError(err.message);
          setStatus('ERROR');
        }
      },
      (geoErr) => {
        setError(geoErr.message || 'Location permission denied or unavailable.');
        setStatus('ERROR');
        setIsSharing(false);
      },
      { enableHighAccuracy: true, maximumAge: 5000, timeout: 10000 }
    );
  }, [emergencyId, sendPing]);

  useEffect(() => {
    return () => {
      if (watchIdRef.current !== null && navigator.geolocation) {
        navigator.geolocation.clearWatch(watchIdRef.current);
      }
      abortRef.current?.abort();
    };
  }, []);

  return { isSharing, status, error, lastPing, startSharing, stopSharing };
}