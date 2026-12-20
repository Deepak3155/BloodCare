const { 
  validateCoordinates, 
  calculateDistanceKm, 
  reverseGeocode, 
  _geocodeCache,
  _resetCooldown 
} = require('../src/utils/geolocation');

describe('Geolocation Utility & Nominatim Compliance', () => {
  beforeEach(() => {
    _geocodeCache.clear();
    _resetCooldown();
  });

  describe('validateCoordinates', () => {
    it('returns true for valid coordinates', () => {
      expect(validateCoordinates(19.0760, 72.8777)).toBe(true); // Mumbai
      expect(validateCoordinates(-90, -180)).toBe(true);
      expect(validateCoordinates(90, 180)).toBe(true);
      expect(validateCoordinates(0, 0)).toBe(true);
    });

    it('returns false for invalid latitudes or longitudes', () => {
      expect(validateCoordinates(91, 50)).toBe(false);
      expect(validateCoordinates(-91, 50)).toBe(false);
      expect(validateCoordinates(20, 181)).toBe(false);
      expect(validateCoordinates(20, -181)).toBe(false);
      expect(validateCoordinates(null, 50)).toBe(false);
      expect(validateCoordinates(undefined, 50)).toBe(false);
      expect(validateCoordinates('abc', 50)).toBe(false);
      expect(validateCoordinates(NaN, 50)).toBe(false);
    });
  });

  describe('calculateDistanceKm', () => {
    it('calculates accurate distance between known coordinates', () => {
      // Mumbai to Pune is ~120-130 km
      const distance = calculateDistanceKm(18.9220, 72.8347, 18.5204, 73.8567);
      expect(distance).toBeGreaterThan(110);
      expect(distance).toBeLessThan(140);
    });

    it('returns 0 for identical coordinates', () => {
      const distance = calculateDistanceKm(19.0760, 72.8777, 19.0760, 72.8777);
      expect(distance).toBe(0);
    });

    it('returns null if either coordinate pair is invalid', () => {
      expect(calculateDistanceKm(95, 72, 19, 72)).toBeNull();
      expect(calculateDistanceKm(19, 72, null, 72)).toBeNull();
    });
  });

  describe('reverseGeocode and Nominatim Compliance', () => {
    it('returns structured location with attribution', async () => {
      const result = await reverseGeocode(19.0760, 72.8777);
      expect(result).toBeDefined();
      expect(result.latitude).toBeCloseTo(19.0760, 3);
      expect(result.longitude).toBeCloseTo(72.8777, 3);
      expect(result.attribution).toContain('OpenStreetMap');
    }, 15000);

    it('preserves caching for identical nearby coordinates without extra network requests', async () => {
      const first = await reverseGeocode(12.9716, 77.5946);
      expect(first).toBeDefined();

      const second = await reverseGeocode(12.9716, 77.5946);
      expect(second).toBeDefined();
      expect(second.fromCache).toBe(true);
    }, 15000);

    it('rejects with error when coordinates are out of bounds', async () => {
      await expect(reverseGeocode(100, 200)).rejects.toThrow('Invalid coordinates');
    });
  });
});
