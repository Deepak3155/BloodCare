const request = require('supertest');
const app = require('../src/app');
const { _geocodeCache, _resetCooldown } = require('../src/utils/geolocation');
const { toPublicDTO, toPrivateDTO } = require('../src/services/donor.service');

describe('Geolocation API Endpoints & Security', () => {
  beforeEach(() => {
    _geocodeCache.clear();
    _resetCooldown();
  });

  describe('POST /api/v1/geolocation/reverse-geocode', () => {
    it('returns 200 with structured location and attribution for valid coordinates', async () => {
      const res = await request(app)
        .post('/api/v1/geolocation/reverse-geocode')
        .send({ latitude: 19.0760, longitude: 72.8777 });

      expect(res.status).toBe(200);
      expect(res.body.success).toBe(true);
      expect(res.body.data).toBeDefined();
      expect(res.body.data.latitude).toBeCloseTo(19.0760, 3);
      expect(res.body.data.longitude).toBeCloseTo(72.8777, 3);
      expect(res.body.data.attribution).toContain('OpenStreetMap');
    }, 15000);

    it('returns 400 when coordinates are out of valid range', async () => {
      const res = await request(app)
        .post('/api/v1/geolocation/reverse-geocode')
        .send({ latitude: 95.0, longitude: 72.8777 });

      expect(res.status).toBe(400);
      expect(res.body.success).toBe(false);
    });

    it('returns 400 when body is missing coordinates', async () => {
      const res = await request(app)
        .post('/api/v1/geolocation/reverse-geocode')
        .send({});

      expect(res.status).toBe(400);
      expect(res.body.success).toBe(false);
    });
  });

  describe('POST /api/v1/geolocation/distance', () => {
    it('calculates distance between two coordinate pairs', async () => {
      const res = await request(app)
        .post('/api/v1/geolocation/distance')
        .send({
          lat1: 18.9220,
          lon1: 72.8347,
          lat2: 18.5204,
          lon2: 73.8567
        });

      expect(res.status).toBe(200);
      expect(res.body.success).toBe(true);
      expect(res.body.data.distanceKm).toBeGreaterThan(110);
      expect(res.body.data.distanceKm).toBeLessThan(140);
    });
  });

  describe('Donor Privacy Verification', () => {
    it('strictly ensures toPublicDTO does NOT expose precise latitude or longitude', () => {
      const mockDonor = {
        _id: 'donor123',
        bloodGroup: 'O_POSITIVE',
        rhFactor: 'POSITIVE',
        city: 'Bengaluru',
        state: 'Karnataka',
        postalCode: '560001',
        latitude: 12.9716,
        longitude: 77.5946,
        availabilityStatus: 'AVAILABLE',
        emergencyAvailability: true,
        totalDonations: 5,
        bloodGroupVerified: true
      };
      const mockUser = { firstName: 'Rahul', lastName: 'Sharma' };

      const publicDto = toPublicDTO(mockDonor, mockUser);

      // Public DTO must expose city and general region but NEVER precise GPS coordinates
      expect(publicDto.city).toBe('Bengaluru');
      expect(publicDto.state).toBe('Karnataka');
      expect(publicDto.latitude).toBeUndefined();
      expect(publicDto.longitude).toBeUndefined();
      expect(publicDto.postalCode).toBeUndefined();
    });

    it('returns approximateDistanceKm and distanceBand in public DTO when distance is supplied, without leaking coordinates', () => {
      const mockDonor = {
        _id: 'donor456',
        bloodGroup: 'A_POSITIVE',
        rhFactor: 'POSITIVE',
        city: 'Mumbai',
        latitude: 19.0760,
        longitude: 72.8777
      };
      const mockUser = { firstName: 'Priya', lastName: 'Patel' };

      const publicDto = toPublicDTO(mockDonor, mockUser, 12.4);

      expect(publicDto.approximateDistanceKm).toBe(12);
      expect(publicDto.distanceBand).toBe('10-25 km');
      expect(publicDto.latitude).toBeUndefined();
      expect(publicDto.longitude).toBeUndefined();
    });

    it('allows owner to see their own coordinates in private DTO', () => {
      const mockDonor = {
        _id: 'donor123',
        userId: 'user123',
        donorCode: 'DNR-001',
        bloodGroup: 'O_POSITIVE',
        city: 'Bengaluru',
        state: 'Karnataka',
        postalCode: '560001',
        latitude: 12.9716,
        longitude: 77.5946
      };
      const mockUser = { firstName: 'Rahul', lastName: 'Sharma', email: 'rahul@test.com' };

      const privateDto = toPrivateDTO(mockDonor, mockUser, null, null, true);
      expect(privateDto.latitude).toBe(12.9716);
      expect(privateDto.longitude).toBe(77.5946);
    });
  });

  describe('GET /api/v1/geolocation/network-facilities', () => {
    it('returns 200 with list of facilities and academic disclaimer', async () => {
      const res = await request(app)
        .get('/api/v1/geolocation/network-facilities');

      expect(res.status).toBe(200);
      expect(res.body.success).toBe(true);
      expect(res.body.data).toBeDefined();
      expect(Array.isArray(res.body.data.facilities)).toBe(true);
      expect(res.body.data.disclaimer).toContain('Academic Demonstration');
    });

    it('filters facilities by type when requested', async () => {
      const res = await request(app)
        .get('/api/v1/geolocation/network-facilities?type=blood_bank');

      expect(res.status).toBe(200);
      expect(res.body.success).toBe(true);
      res.body.data.facilities.forEach(fac => {
        expect(fac.type).toBe('BLOOD_BANK');
      });
    });
  });
});
