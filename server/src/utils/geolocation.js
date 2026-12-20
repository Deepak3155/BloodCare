/**
 * BloodCare - Geolocation Utilities
 * Provides coordinate validation, Haversine distance calculation,
 * and Nominatim-compliant reverse geocoding with caching, rate throttling, and fallback.
 */

const https = require('https');
const http = require('http');

// In-memory cache for reverse geocoding results (coordinates rounded to 3 decimal places ~110m)
const geocodeCache = new Map();
const CACHE_MAX_SIZE = 500;
const CACHE_TTL_MS = 24 * 60 * 60 * 1000; // 24 hours

// Global rate limiting for upstream geocoding provider (Nominatim policy: max 1 req/sec)
let lastUpstreamRequestTime = 0;
const MIN_UPSTREAM_INTERVAL_MS = 1050; // At least 1.05 seconds between upstream requests
let upstreamCooldownUntil = 0; // Cooldown timestamp for 403 / 429 responses

/**
 * Throttles outgoing upstream requests to ensure strict compliance with Nominatim's 1 req/s policy.
 */
const throttleUpstream = async () => {
  const now = Date.now();
  const timeSinceLast = now - lastUpstreamRequestTime;
  if (timeSinceLast < MIN_UPSTREAM_INTERVAL_MS) {
    const delay = MIN_UPSTREAM_INTERVAL_MS - timeSinceLast;
    await new Promise((resolve) => setTimeout(resolve, delay));
  }
  lastUpstreamRequestTime = Date.now();
};

/**
 * Validates latitude and longitude coordinates.
 * @param {number} latitude 
 * @param {number} longitude 
 * @returns {boolean}
 */
const validateCoordinates = (latitude, longitude) => {
  if (latitude === null || latitude === undefined || longitude === null || longitude === undefined) {
    return false;
  }
  const lat = Number(latitude);
  const lon = Number(longitude);
  if (isNaN(lat) || isNaN(lon)) return false;
  return lat >= -90 && lat <= 90 && lon >= -180 && lon <= 180;
};

/**
 * Calculates great-circle distance between two points on Earth using Haversine formula.
 * @param {number} lat1 
 * @param {number} lon1 
 * @param {number} lat2 
 * @param {number} lon2 
 * @returns {number|null} Distance in kilometers rounded to 1 decimal place, or null if coordinates invalid
 */
const calculateDistanceKm = (lat1, lon1, lat2, lon2) => {
  if (!validateCoordinates(lat1, lon1) || !validateCoordinates(lat2, lon2)) {
    return null;
  }
  const toRad = (deg) => (deg * Math.PI) / 180;
  const R = 6371; // Earth radius in km

  const dLat = toRad(lat2 - lat1);
  const dLon = toRad(lon2 - lon1);

  const a =
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) *
    Math.sin(dLon / 2) * Math.sin(dLon / 2);

  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
  const distance = R * c;

  return Math.round(distance * 10) / 10;
};

/**
 * Performs reverse geocoding with Nominatim compliance:
 * - Identifying custom User-Agent
 * - Global 1 req/sec rate throttling
 * - In-memory coordinate caching
 * - Non-aggressive 403 / 429 backoff
 * - Configurable provider endpoint & API key
 * 
 * @param {number} latitude 
 * @param {number} longitude 
 * @returns {Promise<object>}
 */
const reverseGeocode = async (latitude, longitude) => {
  if (!validateCoordinates(latitude, longitude)) {
    throw Object.assign(new Error('Invalid coordinates: latitude must be between -90 and 90, longitude between -180 and 180'), {
      statusCode: 400
    });
  }

  const lat = Number(Number(latitude).toFixed(4));
  const lon = Number(Number(longitude).toFixed(4));
  const cacheKey = `${lat.toFixed(3)},${lon.toFixed(3)}`;

  // 1. Check in-memory cache first to avoid redundant network hits
  const cached = geocodeCache.get(cacheKey);
  if (cached && (Date.now() - cached.timestamp < CACHE_TTL_MS)) {
    return { ...cached.data, latitude: lat, longitude: lon, fromCache: true };
  }

  // Safe fallback if upstream is down, cooling down, or times out
  const makeFallback = (isCooldown = false) => ({
    city: 'Detected City',
    state: 'Detected State',
    country: 'India',
    postalCode: '',
    address: `${lat.toFixed(4)}° N, ${lon.toFixed(4)}° E`,
    formattedAddress: `Coordinates: ${lat.toFixed(4)}, ${lon.toFixed(4)}`,
    latitude: lat,
    longitude: lon,
    attribution: 'Data © OpenStreetMap contributors',
    isFallback: true,
    isCooldown
  });

  // 2. If in cooldown from a previous 403/429 response, do NOT harass upstream provider
  if (Date.now() < upstreamCooldownUntil) {
    return makeFallback(true);
  }

  // 3. Throttle requests to enforce <= 1 req/sec upstream
  await throttleUpstream();

  try {
    const providerBase = process.env.GEOCODING_PROVIDER_URL || 'https://nominatim.openstreetmap.org/reverse';
    const apiKey = process.env.GEOCODING_API_KEY ? `&key=${encodeURIComponent(process.env.GEOCODING_API_KEY)}` : '';
    const contactEmail = process.env.GEOCODING_CONTACT_EMAIL || process.env.CONTACT_EMAIL || 'contact@bloodcare.local';
    const userAgent = process.env.GEOCODING_USER_AGENT || `BloodCare/1.0 (${contactEmail})`;

    const separator = providerBase.includes('?') ? '&' : '?';
    const requestUrl = `${providerBase}${separator}format=json&lat=${lat}&lon=${lon}&addressdetails=1&zoom=18${apiKey}`;
    
    const parsedUrl = new URL(requestUrl);
    const transport = parsedUrl.protocol === 'https:' ? https : http;

    const fetchPromise = new Promise((resolve, reject) => {
      const req = transport.get(requestUrl, {
        headers: {
          'User-Agent': userAgent,
          'Accept': 'application/json'
        },
        timeout: 4500
      }, (res) => {
        let rawData = '';
        res.on('data', chunk => { rawData += chunk; });
        res.on('end', () => {
          if (res.statusCode >= 200 && res.statusCode < 300) {
            try {
              resolve(JSON.parse(rawData));
            } catch (e) {
              reject(e);
            }
          } else if (res.statusCode === 403 || res.statusCode === 429) {
            // Apply 60-second backoff cooldown without retrying
            upstreamCooldownUntil = Date.now() + 60000;
            reject(new Error(`Upstream geocoding rate-limited or forbidden (HTTP ${res.statusCode}). Entering 60s cooldown.`));
          } else {
            reject(new Error(`Upstream geocoding returned status ${res.statusCode}`));
          }
        });
      });

      req.on('error', reject);
      req.on('timeout', () => {
        req.destroy();
        reject(new Error('Geocoding request timed out'));
      });
    });

    const data = await fetchPromise;
    const addr = data.address || {};

    const city = addr.city || addr.town || addr.village || addr.suburb || addr.municipality || addr.county || 'Detected Area';
    const state = addr.state || addr.state_district || addr.region || 'Detected Region';
    const country = addr.country || 'India';
    const postalCode = addr.postcode || '';
    const formattedAddress = data.display_name || `${city}, ${state}, ${country}`;

    const result = {
      city,
      state,
      country,
      postalCode,
      address: [addr.road, addr.suburb, city].filter(Boolean).join(', ') || formattedAddress,
      formattedAddress,
      latitude: lat,
      longitude: lon,
      attribution: 'Data © OpenStreetMap contributors',
      isFallback: false
    };

    // Store in cache
    if (geocodeCache.size >= CACHE_MAX_SIZE) {
      const oldestKey = geocodeCache.keys().next().value;
      geocodeCache.delete(oldestKey);
    }
    geocodeCache.set(cacheKey, { data: result, timestamp: Date.now() });

    return result;
  } catch (error) {
    // Upstream error or timeout -> safe fallback
    return makeFallback();
  }
};

module.exports = {
  validateCoordinates,
  calculateDistanceKm,
  reverseGeocode,
  _geocodeCache: geocodeCache,
  _resetCooldown: () => { upstreamCooldownUntil = 0; }
};
