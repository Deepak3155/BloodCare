const mongoose = require('mongoose');
const { startMongo, stopMongo, clearDatabase } = require('./helpers/mongoTestServer');
const { User, Donor, BloodBank, Donation, BloodRequest, Achievement, BloodUnit } = require('../src/models');
const { USER_ROLES, BLOOD_GROUPS, DONOR_STATUS, DONOR_AVAILABILITY } = require('../src/constants');

jest.setTimeout(120000);

beforeAll(async () => {
  await startMongo();
  await clearDatabase();
  await User.init();
});

afterAll(async () => {
  await stopMongo();
});

afterEach(async () => {
  const collections = mongoose.connection.collections;
  for (const key in collections) {
    const collection = collections[key];
    await collection.deleteMany();
  }
});

describe('Database Models & Validation', () => {
  
  it('should successfully create a User with valid data', async () => {
    const user = new User({
      firstName: 'John',
      lastName: 'Doe',
      email: 'john@example.com',
      phone: '1234567890',
      passwordHash: 'hashedpassword',
      role: USER_ROLES.DONOR
    });
    const savedUser = await user.save();
    expect(savedUser._id).toBeDefined();
    expect(savedUser.email).toBe('john@example.com');
  });

  it('should reject User creation with duplicate email', async () => {
    await User.create({
      firstName: 'John',
      lastName: 'Doe',
      email: 'duplicate@example.com',
      phone: '1234567890',
      passwordHash: 'hash'
    });
    
    const user2 = new User({
      firstName: 'Jane',
      lastName: 'Smith',
      email: 'duplicate@example.com',
      phone: '0987654321',
      passwordHash: 'hash'
    });
    
    await expect(user2.save()).rejects.toThrow(/duplicate key error/);
  });

  it('should reject Donor creation with invalid blood group enum', async () => {
    const user = await User.create({
      firstName: 'Donor',
      lastName: 'User',
      email: 'donor@example.com',
      phone: '123',
      passwordHash: 'hash'
    });

    const donor = new Donor({
      userId: user._id,
      donorCode: 'DON-01',
      dateOfBirth: new Date(),
      gender: 'MALE',
      bloodGroup: 'INVALID_GROUP', // Should fail
      rhFactor: 'POSITIVE',
      city: 'City',
      state: 'State',
      postalCode: '123',
      donorConsent: true,
      privacyConsent: true
    });

    let error;
    try {
      await donor.save();
    } catch (err) {
      error = err;
    }
    expect(error).toBeDefined();
    expect(error.errors['bloodGroup']).toBeDefined();
  });

  it('should create a complete relationship chain: User -> Donor -> Donation -> BloodUnit', async () => {
    const bloodBank = await BloodBank.create({
      name: 'Test BB',
      registrationNumber: 'REG-1',
      address: 'Addr',
      city: 'City',
      state: 'State',
      country: 'Country',
      postalCode: '123',
      contactPhone: '123',
      contactEmail: 'a@a.com'
    });

    const user = await User.create({
      firstName: 'Donor',
      lastName: 'User',
      email: 'donor2@example.com',
      phone: '123',
      passwordHash: 'hash'
    });

    const donor = await Donor.create({
      userId: user._id,
      donorCode: 'DON-02',
      dateOfBirth: new Date(),
      gender: 'MALE',
      bloodGroup: BLOOD_GROUPS.A_POSITIVE,
      rhFactor: 'POSITIVE',
      city: 'City',
      state: 'State',
      postalCode: '123',
      donorConsent: true,
      privacyConsent: true
    });

    const donation = await Donation.create({
      donationCode: 'DONATION-1',
      donorId: donor._id,
      bloodBankId: bloodBank._id,
      branchId: new mongoose.Types.ObjectId(), // Fake branch ID for test
      donationType: 'WHOLE_BLOOD',
      donationDate: new Date()
    });

    const bloodUnit = await BloodUnit.create({
      unitCode: 'BCU-1',
      donationId: donation._id,
      donorId: donor._id,
      bloodBankId: bloodBank._id,
      branchId: new mongoose.Types.ObjectId(),
      bloodGroup: BLOOD_GROUPS.A_POSITIVE,
      rhFactor: 'POSITIVE',
      collectionDate: new Date(),
      volume: 450,
      expiryDate: new Date(),
      currentOwnerType: 'BLOOD_BANK',
      currentOwnerId: bloodBank._id
    });

    expect(bloodUnit.donationId.toString()).toBe(donation._id.toString());
    expect(bloodUnit.donorId.toString()).toBe(donor._id.toString());
    expect(bloodUnit.unitCode).toBe('BCU-1');
  });

  it('should prevent duplicate Achievement awards based on unique index', async () => {
    const { DonorAchievement } = require('../src/models');
    const donorId = new mongoose.Types.ObjectId();
    const achievementId = new mongoose.Types.ObjectId();

    await DonorAchievement.create({ donorId, achievementId });

    const duplicate = new DonorAchievement({ donorId, achievementId });
    await expect(duplicate.save()).rejects.toThrow(/duplicate key error/);
  });
});
