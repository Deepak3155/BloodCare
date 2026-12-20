const mongoose = require('mongoose');
const { MongoMemoryServer } = require('mongodb-memory-server');
const request = require('supertest');
const app = require('../src/app');
const { User, Donor, Deferral } = require('../src/models');
const { USER_ROLES } = require('../src/constants');

jest.setTimeout(120000);

const { startMongo, stopMongo, clearDatabase } = require('./helpers/mongoTestServer');

let authTokens = {};
let users = {};
let donors = {};

beforeAll(async () => {
  await startMongo();
  await clearDatabase();
});

afterAll(async () => {
  await stopMongo();
});

afterEach(async () => {
  await clearDatabase();
});

const registerAndLogin = async (userData) => {
  await request(app).post('/api/v1/auth/register').send(userData);
  const res = await request(app).post('/api/v1/auth/login').send({
    email: userData.email, password: userData.password
  });
  if (!res.body.success) {
    console.error('Login Failed!', res.status, res.body);
  }
  return res.body.data.accessToken;
};

const setupTestUsers = async () => {
  authTokens.donor1 = await registerAndLogin({
    firstName: 'Alice', lastName: 'Smith', email: 'alice@test.com', phone: '1234567890', password: 'Password123'
  });
  
  authTokens.donor2 = await registerAndLogin({
    firstName: 'Bob', lastName: 'Jones', email: 'bob@test.com', phone: '0987654321', password: 'Password123'
  });

  users.alice = await User.findOne({ email: 'alice@test.com' });
  users.bob = await User.findOne({ email: 'bob@test.com' });
  donors.alice = await Donor.findOne({ userId: users.alice._id });
  donors.bob = await Donor.findOne({ userId: users.bob._id });
};

describe('Donor Management API', () => {

  it('1. Donor can access own profile', async () => {
    await setupTestUsers();
    const res = await request(app)
      .get('/api/v1/donors/me')
      .set('Authorization', `Bearer ${authTokens.donor1}`);
    
    expect(res.status).toBe(200);
    expect(res.body.data.profile.user.email).toBe('alice@test.com');
  });

  it('3. Donor can update allowed fields', async () => {
    await setupTestUsers();
    const res = await request(app)
      .patch('/api/v1/donors/me')
      .set('Authorization', `Bearer ${authTokens.donor1}`)
      .send({ city: 'NewCity' });
    
    expect(res.status).toBe(200);
    expect(res.body.data.profile.city).toBe('NewCity');
  });

  it('4. Donor cannot change bloodGroup', async () => {
    await setupTestUsers();
    const res = await request(app)
      .patch('/api/v1/donors/me')
      .set('Authorization', `Bearer ${authTokens.donor1}`)
      .send({ bloodGroup: 'AB_POSITIVE' });
    
    expect(res.status).toBe(200); // the field is stripped by Zod
    const check = await request(app).get('/api/v1/donors/me').set('Authorization', `Bearer ${authTokens.donor1}`);
    expect(check.body.data.profile.bloodGroup).not.toBe('AB_POSITIVE');
  });

  it('13. Public search returns only safe fields', async () => {
    await setupTestUsers();
    // Update Bob's profile to be discoverable
    await Donor.findByIdAndUpdate(donors.bob._id, { city: 'TestCity', bloodGroup: 'O_POSITIVE' });

    const res = await request(app).get('/api/v1/donors/search?city=TestCity');
    
    expect(res.status).toBe(200);
    expect(res.body.data.items.length).toBeGreaterThan(0);
    
    const bobPublic = res.body.data.items.find(d => d.id === donors.bob._id.toString());
    expect(bobPublic.displayName).toBe('Bob J.');
    expect(bobPublic.bloodGroup).toBe('O_POSITIVE');
    
    // Test exact donor address never returned publicly
    expect(bobPublic.user).toBeUndefined();
    expect(bobPublic.email).toBeUndefined();
    expect(bobPublic.phone).toBeUndefined();
    expect(bobPublic.dateOfBirth).toBeUndefined();
    expect(bobPublic.notes).toBeUndefined();
  });
  
  it('7. Donor can change availability', async () => {
    await setupTestUsers();
    const res = await request(app)
      .patch('/api/v1/donors/me/availability')
      .set('Authorization', `Bearer ${authTokens.donor1}`)
      .send({ availabilityStatus: 'UNAVAILABLE' });
    
    expect(res.status).toBe(200);
    expect(res.body.data.availabilityStatus).toBe('UNAVAILABLE');
  });

  describe('Find Blood Donors Server-Side Search & Pagination Suite', () => {
    beforeEach(async () => {
      await setupTestUsers();
      // Setup Alice: A_POSITIVE, Delhi, emergencyAvailability: true, totalDonations: 5
      await Donor.findByIdAndUpdate(donors.alice._id, {
        bloodGroup: 'A_POSITIVE',
        city: 'Delhi',
        emergencyAvailability: true,
        availabilityStatus: 'AVAILABLE',
        totalDonations: 5
      });
      // Setup Bob: O_POSITIVE, Mumbai, emergencyAvailability: false, totalDonations: 2
      await Donor.findByIdAndUpdate(donors.bob._id, {
        bloodGroup: 'O_POSITIVE',
        city: 'Mumbai',
        emergencyAvailability: false,
        availabilityStatus: 'UNAVAILABLE',
        totalDonations: 2
      });
    });

    it('1 & 2. Safe parsing of boolean query and rejection of invalid boolean', async () => {
      // Valid true string
      const resTrue = await request(app).get('/api/v1/donors/search?emergencyAvailability=true');
      expect(resTrue.status).toBe(200);
      expect(resTrue.body.data.items.length).toBe(1);
      expect(resTrue.body.data.items[0].emergencyAvailability).toBe(true);

      // Valid false string
      const resFalse = await request(app).get('/api/v1/donors/search?emergencyAvailability=false');
      expect(resFalse.status).toBe(200);
      expect(resFalse.body.data.items.length).toBe(1);
      expect(resFalse.body.data.items[0].emergencyAvailability).toBe(false);

      // Invalid string rejection (422)
      const resInvalid = await request(app).get('/api/v1/donors/search?emergencyAvailability=invalid');
      expect(resInvalid.status).toBe(422);
    });

    it('3. Blood group filtering matches only selected group', async () => {
      const res = await request(app).get('/api/v1/donors/search?bloodGroup=A_POSITIVE');
      expect(res.status).toBe(200);
      expect(res.body.data.items.every(d => d.bloodGroup === 'A_POSITIVE')).toBe(true);
      expect(res.body.data.items.length).toBe(1);
    });

    it('4. City filtering performs case-insensitive search', async () => {
      const res = await request(app).get('/api/v1/donors/search?city=delhi');
      expect(res.status).toBe(200);
      expect(res.body.data.items.length).toBe(1);
      expect(res.body.data.items[0].city).toBe('Delhi');
    });

    it('5. Emergency availability filtering across pagination', async () => {
      const res = await request(app).get('/api/v1/donors/search?emergencyAvailability=true&page=1&limit=10');
      expect(res.status).toBe(200);
      expect(res.body.data.pagination.total).toBe(1);
      expect(res.body.data.items[0].emergencyAvailability).toBe(true);
    });

    it('6. Availability status filtering across pagination', async () => {
      const resAvailable = await request(app).get('/api/v1/donors/search?availabilityStatus=AVAILABLE');
      expect(resAvailable.status).toBe(200);
      expect(resAvailable.body.data.items.every(d => d.availabilityStatus === 'AVAILABLE')).toBe(true);

      const resUnavailable = await request(app).get('/api/v1/donors/search?availabilityStatus=UNAVAILABLE');
      expect(resUnavailable.status).toBe(200);
      expect(resUnavailable.body.data.items.every(d => d.availabilityStatus === 'UNAVAILABLE')).toBe(true);
    });

    it('7 & 8. Accurate total counts and pagination boundaries', async () => {
      // Query with limit=1 to test page boundaries
      const resPage1 = await request(app).get('/api/v1/donors/search?limit=1&page=1');
      expect(resPage1.status).toBe(200);
      expect(resPage1.body.data.items.length).toBe(1);
      expect(resPage1.body.data.pagination.total).toBe(2);
      expect(resPage1.body.data.pagination.pages).toBe(2);
      expect(resPage1.body.data.pagination.page).toBe(1);

      const resPage2 = await request(app).get('/api/v1/donors/search?limit=1&page=2');
      expect(resPage2.status).toBe(200);
      expect(resPage2.body.data.items.length).toBe(1);
      expect(resPage2.body.data.pagination.page).toBe(2);
      // Ensure different donor on page 2 (deterministic sort)
      expect(resPage2.body.data.items[0].id).not.toBe(resPage1.body.data.items[0].id);
    });

    it('9. Filter combinations return exact database count', async () => {
      // Combine bloodGroup and emergencyAvailability
      const res = await request(app).get('/api/v1/donors/search?bloodGroup=A_POSITIVE&emergencyAvailability=true');
      expect(res.status).toBe(200);
      expect(res.body.data.pagination.total).toBe(1);
      expect(res.body.data.items[0].bloodGroup).toBe('A_POSITIVE');
      expect(res.body.data.items[0].emergencyAvailability).toBe(true);

      // When no donor matches combined criteria
      const resEmpty = await request(app).get('/api/v1/donors/search?bloodGroup=O_POSITIVE&emergencyAvailability=true');
      expect(resEmpty.status).toBe(200);
      expect(resEmpty.body.data.pagination.total).toBe(0);
      expect(resEmpty.body.data.items.length).toBe(0);
    });

    it('10. Public DTO privacy protection holds across filtered queries', async () => {
      const res = await request(app).get('/api/v1/donors/search?emergencyAvailability=true');
      expect(res.status).toBe(200);
      const donor = res.body.data.items[0];
      expect(donor).toBeDefined();
      expect(donor.phone).toBeUndefined();
      expect(donor.email).toBeUndefined();
      expect(donor.user).toBeUndefined();
      expect(donor.dateOfBirth).toBeUndefined();
      expect(donor.postalCode).toBeUndefined();
    });

    it('11. GPS coordinate search calculates distance, sorts by proximity, and protects donor coordinates', async () => {
      // Set coordinates for bob (Mumbai) and alice (Pune, ~120km away)
      await Donor.findByIdAndUpdate(donors.bob._id, { latitude: 19.0760, longitude: 72.8777, city: 'Mumbai' });
      await Donor.findByIdAndUpdate(donors.alice._id, { latitude: 18.5204, longitude: 73.8567, city: 'Pune' });

      // User searches from Mumbai coordinates
      const res = await request(app).get('/api/v1/donors/search?latitude=19.0760&longitude=72.8777&sortBy=distance');
      expect(res.status).toBe(200);
      expect(res.body.success).toBe(true);

      const items = res.body.data.items;
      expect(items.length).toBeGreaterThanOrEqual(2);

      const bobResult = items.find(d => d.id === donors.bob._id.toString());
      const aliceResult = items.find(d => d.id === donors.alice._id.toString());

      expect(bobResult).toBeDefined();
      expect(aliceResult).toBeDefined();

      // Bob in Mumbai should be ~1 km, Alice in Pune ~120 km
      expect(bobResult.approximateDistanceKm).toBeLessThan(10);
      expect(aliceResult.approximateDistanceKm).toBeGreaterThan(100);

      // Distance band
      expect(bobResult.distanceBand).toBeDefined();
      expect(aliceResult.distanceBand).toBeDefined();

      // Ensure donor private coordinates are NEVER leaked in public search items
      expect(bobResult.latitude).toBeUndefined();
      expect(bobResult.longitude).toBeUndefined();
      expect(aliceResult.latitude).toBeUndefined();
      expect(aliceResult.longitude).toBeUndefined();
    });

    it('12. Rejects out-of-bounds coordinates with 422', async () => {
      const res = await request(app).get('/api/v1/donors/search?latitude=95.0&longitude=72.8777');
      expect(res.status).toBe(422);
      expect(res.body.success).toBe(false);
    });
  });

});
