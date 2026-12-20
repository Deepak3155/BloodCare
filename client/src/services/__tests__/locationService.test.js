import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { 
  getBrowserCoordinates, 
  reverseGeocodeCoordinates, 
  detectCurrentLocation, 
  calculateDistanceKm, 
  formatCoordinates, 
  GEOLOCATION_ERRORS 
} from '../locationService';
import api from '../api';

vi.mock('../api', () => ({
  default: {
    post: vi.fn()
  }
}));

describe('Frontend Location Service', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  describe('calculateDistanceKm', () => {
    it('calculates accurate Haversine distance between coordinates', () => {
      // Mumbai to Pune ~120 km
      const distance = calculateDistanceKm(18.9220, 72.8347, 18.5204, 73.8567);
      expect(distance).toBeGreaterThan(110);
      expect(distance).toBeLessThan(140);
    });

    it('returns 0 for identical coordinates', () => {
      expect(calculateDistanceKm(12.9716, 77.5946, 12.9716, 77.5946)).toBe(0);
    });

    it('returns null if coordinates are null, undefined or NaN', () => {
      expect(calculateDistanceKm(null, 77.5946, 12.9716, 77.5946)).toBeNull();
      expect(calculateDistanceKm(12.9716, undefined, 12.9716, 77.5946)).toBeNull();
      expect(calculateDistanceKm('invalid', 77.5946, 12.9716, 77.5946)).toBeNull();
    });
  });

  describe('formatCoordinates', () => {
    it('formats northern and eastern coordinates correctly', () => {
      expect(formatCoordinates(19.0760, 72.8777)).toBe('19.0760° N, 72.8777° E');
    });

    it('formats southern and western coordinates correctly', () => {
      expect(formatCoordinates(-33.8688, -151.2093)).toBe('33.8688° S, 151.2093° W');
    });

    it('returns "Not set" for null, undefined, or NaN', () => {
      expect(formatCoordinates(null, null)).toBe('Not set');
      expect(formatCoordinates(undefined, 72)).toBe('Not set');
      expect(formatCoordinates(NaN, 72)).toBe('Not set');
    });
  });

  describe('getBrowserCoordinates', () => {
    const originalGeolocation = navigator.geolocation;

    afterEach(() => {
      Object.defineProperty(navigator, 'geolocation', {
        value: originalGeolocation,
        configurable: true
      });
    });

    it('resolves coordinates when permission is granted', async () => {
      const mockPosition = {
        coords: {
          latitude: 12.9716,
          longitude: 77.5946,
          accuracy: 15
        }
      };

      Object.defineProperty(navigator, 'geolocation', {
        value: {
          getCurrentPosition: vi.fn((success) => success(mockPosition))
        },
        configurable: true
      });

      const coords = await getBrowserCoordinates();
      expect(coords.latitude).toBe(12.9716);
      expect(coords.longitude).toBe(77.5946);
      expect(coords.accuracy).toBe(15);
    });

    it('rejects with PERMISSION_DENIED when user denies permission', async () => {
      const mockError = { code: 1, message: 'User denied Geolocation' };

      Object.defineProperty(navigator, 'geolocation', {
        value: {
          getCurrentPosition: vi.fn((success, error) => error(mockError))
        },
        configurable: true
      });

      await expect(getBrowserCoordinates()).rejects.toThrow(GEOLOCATION_ERRORS.PERMISSION_DENIED);
    });

    it('rejects with POSITION_UNAVAILABLE when GPS is unavailable', async () => {
      const mockError = { code: 2, message: 'Position unavailable' };

      Object.defineProperty(navigator, 'geolocation', {
        value: {
          getCurrentPosition: vi.fn((success, error) => error(mockError))
        },
        configurable: true
      });

      await expect(getBrowserCoordinates()).rejects.toThrow(GEOLOCATION_ERRORS.POSITION_UNAVAILABLE);
    });

    it('rejects with TIMEOUT when request times out', async () => {
      const mockError = { code: 3, message: 'Timeout' };

      Object.defineProperty(navigator, 'geolocation', {
        value: {
          getCurrentPosition: vi.fn((success, error) => error(mockError))
        },
        configurable: true
      });

      await expect(getBrowserCoordinates()).rejects.toThrow(GEOLOCATION_ERRORS.TIMEOUT);
    });
  });

  describe('reverseGeocodeCoordinates & detectCurrentLocation', () => {
    it('calls backend API and returns structured address', async () => {
      const mockBackendResponse = {
        data: {
          data: {
            city: 'Bengaluru',
            state: 'Karnataka',
            country: 'India',
            postalCode: '560001',
            address: 'MG Road, Bengaluru',
            formattedAddress: 'MG Road, Bengaluru, Karnataka, India',
            latitude: 12.9716,
            longitude: 77.5946
          }
        }
      };
      api.post.mockResolvedValueOnce(mockBackendResponse);

      const result = await reverseGeocodeCoordinates(12.9716, 77.5946);
      expect(api.post).toHaveBeenCalledWith('/geolocation/reverse-geocode', {
        latitude: 12.9716,
        longitude: 77.5946
      });
      expect(result.city).toBe('Bengaluru');
      expect(result.postalCode).toBe('560001');
    });

    it('detectCurrentLocation integrates browser GPS and backend reverse geocoding', async () => {
      const mockPosition = {
        coords: {
          latitude: 19.0760,
          longitude: 72.8777,
          accuracy: 10
        }
      };

      Object.defineProperty(navigator, 'geolocation', {
        value: {
          getCurrentPosition: vi.fn((success) => success(mockPosition))
        },
        configurable: true
      });

      api.post.mockResolvedValueOnce({
        data: {
          data: {
            city: 'Mumbai',
            state: 'Maharashtra',
            country: 'India',
            postalCode: '400001',
            formattedAddress: 'Marine Drive, Mumbai',
            latitude: 19.0760,
            longitude: 72.8777
          }
        }
      });

      const location = await detectCurrentLocation();
      expect(location.city).toBe('Mumbai');
      expect(location.state).toBe('Maharashtra');
      expect(location.accuracy).toBe(10);
    });
  });
});
