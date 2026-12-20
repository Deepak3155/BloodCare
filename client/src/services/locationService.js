import api from './api';

/**
 * Standard error messages for browser Geolocation API failures.
 */
export const GEOLOCATION_ERRORS = {
  NOT_SUPPORTED: 'Geolocation is not supported by your browser. Please enter your location manually.',
  PERMISSION_DENIED: 'Location permission was denied. Please enable location permissions in your browser or enter your address manually.',
  POSITION_UNAVAILABLE: 'GPS location is currently unavailable. Please check your connection or enter your address manually.',
  TIMEOUT: 'Location detection timed out. Please try again or enter your address manually.',
  UNKNOWN: 'An unexpected error occurred while detecting your location. Please enter manually.'
};

/**
 * Promisified browser Geolocation API getCurrentPosition.
 * @param {object} [options]
 * @returns {Promise<{latitude: number, longitude: number, accuracy: number}>}
 */
export const getBrowserCoordinates = (options = {}) => {
  return new Promise((resolve, reject) => {
    if (typeof window === 'undefined' || !navigator?.geolocation) {
      const err = new Error(GEOLOCATION_ERRORS.NOT_SUPPORTED);
      err.code = 'NOT_SUPPORTED';
      return reject(err);
    }

    const defaultOptions = {
      enableHighAccuracy: true,
      timeout: 10000,
      maximumAge: 60000,
      ...options
    };

    navigator.geolocation.getCurrentPosition(
      (position) => {
        resolve({
          latitude: position.coords.latitude,
          longitude: position.coords.longitude,
          accuracy: position.coords.accuracy
        });
      },
      (error) => {
        let message = GEOLOCATION_ERRORS.UNKNOWN;
        let code = 'UNKNOWN';

        switch (error.code) {
          case 1: // PERMISSION_DENIED
            message = GEOLOCATION_ERRORS.PERMISSION_DENIED;
            code = 'PERMISSION_DENIED';
            break;
          case 2: // POSITION_UNAVAILABLE
            message = GEOLOCATION_ERRORS.POSITION_UNAVAILABLE;
            code = 'POSITION_UNAVAILABLE';
            break;
          case 3: // TIMEOUT
            message = GEOLOCATION_ERRORS.TIMEOUT;
            code = 'TIMEOUT';
            break;
        }

        const customError = new Error(message);
        customError.code = code;
        customError.originalError = error;
        reject(customError);
      },
      defaultOptions
    );
  });
};

/**
 * Calls backend reverse-geocoding service to resolve coordinates into human-readable address.
 * @param {number} latitude 
 * @param {number} longitude 
 * @returns {Promise<{city: string, state: string, country: string, postalCode: string, address: string, formattedAddress: string, latitude: number, longitude: number}>}
 */
export const reverseGeocodeCoordinates = async (latitude, longitude) => {
  const response = await api.post('/geolocation/reverse-geocode', {
    latitude: Number(latitude),
    longitude: Number(longitude)
  });
  return response.data?.data;
};

/**
 * One-click helper: gets coordinates and reverse geocodes them in one call.
 * @param {object} [options]
 * @returns {Promise<object>}
 */
export const detectCurrentLocation = async (options = {}) => {
  const coords = await getBrowserCoordinates(options);
  const location = await reverseGeocodeCoordinates(coords.latitude, coords.longitude);
  return {
    ...location,
    accuracy: coords.accuracy
  };
};

/**
 * Client-side Haversine formula to calculate distance in km.
 * @param {number} lat1 
 * @param {number} lon1 
 * @param {number} lat2 
 * @param {number} lon2 
 * @returns {number|null} Distance in km rounded to 1 decimal place.
 */
export const calculateDistanceKm = (lat1, lon1, lat2, lon2) => {
  if (lat1 == null || lon1 == null || lat2 == null || lon2 == null) return null;
  const numLat1 = Number(lat1);
  const numLon1 = Number(lon1);
  const numLat2 = Number(lat2);
  const numLon2 = Number(lon2);

  if (isNaN(numLat1) || isNaN(numLon1) || isNaN(numLat2) || isNaN(numLon2)) return null;

  const toRad = (deg) => (deg * Math.PI) / 180;
  const R = 6371; // Earth's radius in km

  const dLat = toRad(numLat2 - numLat1);
  const dLon = toRad(numLon2 - numLon1);

  const a =
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos(toRad(numLat1)) * Math.cos(toRad(numLat2)) *
    Math.sin(dLon / 2) * Math.sin(dLon / 2);

  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
  const distance = R * c;

  return Math.round(distance * 10) / 10;
};

/**
 * Formats coordinates into readable representation (e.g., 19.0760° N, 72.8777° E).
 * @param {number} lat 
 * @param {number} lon 
 * @returns {string}
 */
export const formatCoordinates = (lat, lon) => {
  if (lat == null || lon == null || isNaN(lat) || isNaN(lon)) return 'Not set';
  const latDir = lat >= 0 ? 'N' : 'S';
  const lonDir = lon >= 0 ? 'E' : 'W';
  return `${Math.abs(lat).toFixed(4)}° ${latDir}, ${Math.abs(lon).toFixed(4)}° ${lonDir}`;
};

export default {
  getBrowserCoordinates,
  reverseGeocodeCoordinates,
  detectCurrentLocation,
  calculateDistanceKm,
  formatCoordinates,
  GEOLOCATION_ERRORS
};
