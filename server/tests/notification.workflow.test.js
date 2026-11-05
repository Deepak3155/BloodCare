const mongoose = require('mongoose');
const request = require('supertest');
const app = require('../src/app');
const { User, Notification, EmergencyRequest, Patient, BloodRequest, Sequence, Hospital } = require('../src/models');
const { NOTIFICATION_PRIORITY, NOTIFICATION_CHANNEL } = require('../src/constants');
const bcrypt = require('bcrypt');
const { startMongo, stopMongo, clearDatabase } = require('./helpers/mongoTestServer');
const notificationService = require('../src/services/notification.service');

jest.setTimeout(120000);

let userAToken, userBToken, adminToken;
let userA, userB, adminUser, hospA, patientA;

const setupData = async () => {
  await clearDatabase();
  await Sequence.create({ _id: 'EmergencyRequest', sequence_value: 0 });
  await Sequence.create({ _id: 'BloodRequest', sequence_value: 0 });
  
  const salt = await bcrypt.genSalt(10);
  const hashedPassword = await bcrypt.hash('Password123', salt);
  
  userA = await User.create({
    firstName: 'User', lastName: 'A', email: 'a@test.com', phone: '111', passwordHash: hashedPassword, role: 'DONOR', status: 'ACTIVE'
  });
  
  userB = await User.create({
    firstName: 'User', lastName: 'B', email: 'b@test.com', phone: '222', passwordHash: hashedPassword, role: 'DONOR', status: 'ACTIVE'
  });
  
  adminUser = await User.create({
    firstName: 'Admin', lastName: 'A', email: 'admin@test.com', phone: '333', passwordHash: hashedPassword, role: 'HOSPITAL', status: 'ACTIVE'
  });

  hospA = await Hospital.create({
    userId: adminUser._id, hospitalCode: 'HOSP-A', legalName: 'Hospital A', registrationNumber: 'REG-A',
    address: '1', city: 'City', state: 'ST', country: 'US', postalCode: '111', phone: '111', email: 'a@hosp.com', status: 'ACTIVE'
  });
  
  patientA = await Patient.create({
    hospitalId: hospA._id, patientCode: 'PAT-A', firstName: 'Pat', lastName: 'A',
    dateOfBirth: new Date('1990-01-01'), gender: 'MALE', bloodGroup: 'O_POSITIVE', rhFactor: 'POSITIVE',
    city: 'C', state: 'S', postalCode: '0'
  });
  
  const loginA = await request(app).post('/api/v1/auth/login').send({ email: 'a@test.com', password: 'Password123' });
  userAToken = loginA.body.data.accessToken;

  const loginB = await request(app).post('/api/v1/auth/login').send({ email: 'b@test.com', password: 'Password123' });
  userBToken = loginB.body.data.accessToken;
  
  const loginAdmin = await request(app).post('/api/v1/auth/login').send({ email: 'admin@test.com', password: 'Password123' });
  adminToken = loginAdmin.body.data.accessToken;
};

beforeAll(async () => {
  await startMongo();
});

afterAll(async () => {
  await mongoose.disconnect();
  await stopMongo();
});

beforeEach(async () => {
  await setupData();
});

describe('Notification and Communication Management System (Phase 14)', () => {
  
  it('1. authenticated user can retrieve own notifications', async () => {
    await Notification.create({ userId: userA._id, type: 'TEST', title: 'T', message: 'M' });
    const res = await request(app).get('/api/v1/notifications').set('Authorization', `Bearer ${userAToken}`);
    expect(res.status).toBe(200);
    expect(res.body.data.notifications.length).toBe(1);
    expect(res.body.data.notifications[0].title).toBe('T');
  });

  it('2. user cannot retrieve another user\'s notifications', async () => {
    await Notification.create({ userId: userB._id, type: 'TEST', title: 'T', message: 'M' });
    const res = await request(app).get('/api/v1/notifications').set('Authorization', `Bearer ${userAToken}`);
    expect(res.status).toBe(200);
    expect(res.body.data.notifications.length).toBe(0); // Cannot see B's notification
  });

  it('3. notification detail ownership isolation', async () => {
    const notif = await Notification.create({ userId: userB._id, type: 'TEST', title: 'T', message: 'M' });
    const res = await request(app).get(`/api/v1/notifications/${notif._id}`).set('Authorization', `Bearer ${userAToken}`);
    expect(res.status).toBe(404); // Should not find it
  });

  it('4. valid notification marked read', async () => {
    const notif = await Notification.create({ userId: userA._id, type: 'TEST', title: 'T', message: 'M' });
    const res = await request(app).patch(`/api/v1/notifications/${notif._id}/read`).set('Authorization', `Bearer ${userAToken}`);
    expect(res.status).toBe(200);
    expect(res.body.data.read).toBe(true);
    expect(res.body.data.readAt).toBeDefined();
  });

  it('5. marking already-read notification is idempotent', async () => {
    const notif = await Notification.create({ userId: userA._id, type: 'TEST', title: 'T', message: 'M', read: true, readAt: new Date('2020-01-01') });
    const res = await request(app).patch(`/api/v1/notifications/${notif._id}/read`).set('Authorization', `Bearer ${userAToken}`);
    expect(res.status).toBe(200);
    expect(new Date(res.body.data.readAt).getTime()).toBe(notif.readAt.getTime());
  });

  it('6. user cannot mark another user\'s notification read', async () => {
    const notif = await Notification.create({ userId: userB._id, type: 'TEST', title: 'T', message: 'M' });
    const res = await request(app).patch(`/api/v1/notifications/${notif._id}/read`).set('Authorization', `Bearer ${userAToken}`);
    expect(res.status).toBe(404);
  });

  it('7. mark-all-read affects only authenticated user', async () => {
    await Notification.create({ userId: userA._id, type: 'TEST', title: 'T1', message: 'M' });
    await Notification.create({ userId: userB._id, type: 'TEST', title: 'T2', message: 'M' });
    
    const res = await request(app).patch('/api/v1/notifications/read-all').set('Authorization', `Bearer ${userAToken}`);
    expect(res.status).toBe(200);
    
    const unreadA = await Notification.countDocuments({ userId: userA._id, read: false });
    const unreadB = await Notification.countDocuments({ userId: userB._id, read: false });
    expect(unreadA).toBe(0);
    expect(unreadB).toBe(1);
  });

  it('8. unread count is user-scoped', async () => {
    await Notification.create({ userId: userA._id, type: 'TEST', title: 'T1', message: 'M' });
    await Notification.create({ userId: userB._id, type: 'TEST', title: 'T2', message: 'M' });
    await Notification.create({ userId: userB._id, type: 'TEST', title: 'T3', message: 'M' });
    
    const resA = await request(app).get('/api/v1/notifications/unread-count').set('Authorization', `Bearer ${userAToken}`);
    expect(resA.body.data.unreadCount).toBe(1);
    
    const resB = await request(app).get('/api/v1/notifications/unread-count').set('Authorization', `Bearer ${userBToken}`);
    expect(resB.body.data.unreadCount).toBe(2);
  });

  it('9. notification creation through authorized server workflow', async () => {
    const result = await notificationService.createNotification({
      userId: userA._id, type: 'SYS_EVENT', title: 'System Event', message: 'This is internal'
    });
    expect(result._id).toBeDefined();
    expect(result.userId.toString()).toBe(userA._id.toString());
  });

  it('10. client cannot arbitrarily create notifications for another user', async () => {
    // There is no POST endpoint for creating notifications.
    const res = await request(app).post('/api/v1/notifications').set('Authorization', `Bearer ${userAToken}`).send({
      userId: userB._id, type: 'SPAM', title: 'Spam', message: 'Spam'
    });
    expect(res.status).toBe(404);
  });

  it('11. emergency escalation creates expected notification', async () => {
    const created = await request(app).post('/api/v1/emergency-requests').set('Authorization', `Bearer ${adminToken}`).send({
      patientId: patientA._id.toString(), bloodGroup: 'O_POSITIVE', rhFactor: 'POSITIVE', componentType: 'PRBC',
      unitsRequired: 2, severity: 'CRITICAL'
    });
    const id = created.body.data._id;
    
    await request(app).post(`/api/v1/emergency-requests/${id}/escalate`).set('Authorization', `Bearer ${adminToken}`);
    const notification = await Notification.findOne({ relatedEntityId: id });
    expect(notification).not.toBeNull();
    expect(notification.type).toBe('EMERGENCY_ESCALATED');
  });

  it('12. emergency notification rollback', async () => {
    const countBefore = await Notification.countDocuments();
    const created = await request(app).post('/api/v1/emergency-requests').set('Authorization', `Bearer ${adminToken}`).send({
      patientId: patientA._id.toString(), bloodGroup: 'O_POSITIVE', rhFactor: 'POSITIVE', componentType: 'PRBC',
      unitsRequired: 2, severity: 'CRITICAL'
    });
    const id = created.body.data._id;
    
    // Mock the auditService to fail so the transaction rolls back ONLY during escalation
    const auditService = require('../src/services/audit.service');
    const spy = jest.spyOn(auditService, 'createAuditLog').mockRejectedValue(new Error('MOCK_ROLLBACK'));
    
    try {
      // Attempt escalation, should fail due to MOCK_ROLLBACK
      await request(app).post(`/api/v1/emergency-requests/${id}/escalate`).set('Authorization', `Bearer ${adminToken}`);
      
      const countAfter = await Notification.countDocuments();
      expect(countAfter).toBe(countBefore); // No notification saved
    } finally {
      spy.mockRestore();
    }
  });

  it('13. duplicate emergency notification is prevented', async () => {
    const created = await request(app).post('/api/v1/emergency-requests').set('Authorization', `Bearer ${adminToken}`).send({
      patientId: patientA._id.toString(), bloodGroup: 'O_POSITIVE', rhFactor: 'POSITIVE', componentType: 'PRBC',
      unitsRequired: 2, severity: 'CRITICAL'
    });
    const id = created.body.data._id;
    
    await request(app).post(`/api/v1/emergency-requests/${id}/escalate`).set('Authorization', `Bearer ${adminToken}`);
    
    // Emergency escalation endpoint blocks duplicates internally via its own idempotency on alertStatus
    // We can also test the service directly for notification idempotency
    const n1 = await notificationService.createNotification({
      userId: adminUser._id, type: 'EMERGENCY_ESCALATED', title: 'T', message: 'M', relatedEntityId: id
    });
    const n2 = await notificationService.createNotification({
      userId: adminUser._id, type: 'EMERGENCY_ESCALATED', title: 'T', message: 'M', relatedEntityId: id
    });
    expect(n1._id.toString()).toBe(n2._id.toString());
  });

  it('14. concurrent identical notification events do not create duplicates', async () => {
    const id = new mongoose.Types.ObjectId();
    const p1 = notificationService.createNotification({ userId: adminUser._id, type: 'SYNC_EVENT', title: 'T', message: 'M', relatedEntityId: id });
    const p2 = notificationService.createNotification({ userId: adminUser._id, type: 'SYNC_EVENT', title: 'T', message: 'M', relatedEntityId: id });
    const [r1, r2] = await Promise.all([p1, p2]);
    expect(r1._id.toString()).toBe(r2._id.toString());
    const count = await Notification.countDocuments({ relatedEntityId: id });
    expect(count).toBe(1);
  });

  it('15. notification transaction/session behavior', async () => {
    const session = await mongoose.startSession();
    session.startTransaction();
    
    const id = new mongoose.Types.ObjectId();
    await notificationService.createNotification({ userId: adminUser._id, type: 'TX_EVENT', title: 'T', message: 'M', relatedEntityId: id }, { session });
    
    // Should not be visible outside session yet
    let count = await Notification.countDocuments({ relatedEntityId: id });
    expect(count).toBe(0);
    
    await session.commitTransaction();
    session.endSession();
    
    count = await Notification.countDocuments({ relatedEntityId: id });
    expect(count).toBe(1);
  });

  it('16. invalid notification type rejected where applicable', async () => {
    // Schema type is a String without enum, but required.
    // If we omit a required field, it rejects.
    await expect(notificationService.createNotification({
      userId: adminUser._id, title: 'T', message: 'M'
    })).rejects.toThrow(); // missing type
  });

  it('17. notification pagination/list behavior', async () => {
    const notifs = Array.from({ length: 25 }, (_, i) => ({ userId: userA._id, type: 'T', title: `T${i}`, message: 'M' }));
    await Notification.insertMany(notifs);
    
    const res = await request(app).get('/api/v1/notifications?page=2&limit=10').set('Authorization', `Bearer ${userAToken}`);
    expect(res.status).toBe(200);
    expect(res.body.data.notifications.length).toBe(10);
    expect(res.body.data.pagination.page).toBe(2);
    expect(res.body.data.pagination.pages).toBe(3);
    expect(res.body.data.pagination.total).toBe(25);
  });

  it('18. role/authorization isolation', async () => {
    // Both donor and hospital staff can use the same notification endpoint, but isolated to themselves
    await Notification.create({ userId: adminUser._id, type: 'TEST', title: 'Hosp', message: 'M' });
    await Notification.create({ userId: userA._id, type: 'TEST', title: 'Donor', message: 'M' });
    
    const resAdmin = await request(app).get('/api/v1/notifications').set('Authorization', `Bearer ${adminToken}`);
    const resDonor = await request(app).get('/api/v1/notifications').set('Authorization', `Bearer ${userAToken}`);
    
    expect(resAdmin.body.data.notifications[0].title).toBe('Hosp');
    expect(resDonor.body.data.notifications[0].title).toBe('Donor');
  });

});
