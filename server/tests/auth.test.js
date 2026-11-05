const mongoose = require('mongoose');
const { MongoMemoryServer } = require('mongodb-memory-server');
const request = require('supertest');
const app = require('../src/app');
const { User, RefreshToken, Session, Donor } = require('../src/models');
const { USER_ROLES, USER_STATUS } = require('../src/constants');

jest.setTimeout(120000);

const { startMongo, stopMongo, clearDatabase } = require('./helpers/mongoTestServer');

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

afterEach(async () => {
  await clearDatabase();
});

describe('Authentication Flow', () => {

  it('should successfully register a donor', async () => {
    const res = await request(app)
      .post('/api/v1/auth/register')
      .send({
        firstName: 'Alice',
        lastName: 'Smith',
        email: 'alice@example.com',
        phone: '1234567890',
        password: 'Password123'
      });

    expect(res.status).toBe(201);
    expect(res.body.success).toBe(true);
    expect(res.body.data.user.email).toBe('alice@example.com');
    expect(res.body.data.user.passwordHash).toBeUndefined();
    expect(res.body.data.user.role).toBe(USER_ROLES.DONOR);

    const user = await User.findOne({ email: 'alice@example.com' });
    expect(user).toBeTruthy();
    
    // Check if donor profile was created
    const donor = await Donor.findOne({ userId: user._id });
    expect(donor).toBeTruthy();
  });

  it('should reject registration with weak password', async () => {
    const res = await request(app)
      .post('/api/v1/auth/register')
      .send({
        firstName: 'Bob',
        lastName: 'Jones',
        email: 'bob@example.com',
        phone: '1234567890',
        password: 'weak'
      });

    expect(res.status).toBe(422);
  });

  it('should login and return access token and cookie', async () => {
    // Setup user
    await request(app)
      .post('/api/v1/auth/register')
      .send({
        firstName: 'Charlie',
        lastName: 'Brown',
        email: 'charlie@example.com',
        phone: '1234567890',
        password: 'Password123'
      });

    // Login
    const res = await request(app)
      .post('/api/v1/auth/login')
      .send({
        email: 'charlie@example.com',
        password: 'Password123'
      });

    if(res.status!==200) console.log(res.body); expect(res.status).toBe(200);
    expect(res.body.data.accessToken).toBeDefined();
    
    // Check cookies
    const cookies = res.headers['set-cookie'];
    expect(cookies).toBeDefined();
    const jwtCookie = cookies.find(c => c.startsWith('jwt='));
    expect(jwtCookie).toBeDefined();
    expect(jwtCookie).toContain('HttpOnly');
  });

  it('should protect routes and allow access with token', async () => {
    const regRes = await request(app)
      .post('/api/v1/auth/register')
      .send({
        firstName: 'Dave',
        lastName: 'Smith',
        email: 'dave@example.com',
        phone: '1234567890',
        password: 'Password123'
      });

    const loginRes = await request(app)
      .post('/api/v1/auth/login')
      .send({
        email: 'dave@example.com',
        password: 'Password123'
      });

    const token = loginRes.body.data.accessToken;

    const meRes = await request(app)
      .get('/api/v1/auth/me')
      .set('Authorization', `Bearer ${token}`);

    expect(meRes.status).toBe(200);
    expect(meRes.body.data.user.email).toBe('dave@example.com');
  });
  
  it('should reject access to protected routes without token', async () => {
    const res = await request(app)
      .get('/api/v1/auth/me');
    expect(res.status).toBe(401);
  });
});
