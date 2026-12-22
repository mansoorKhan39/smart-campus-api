const request = require('supertest');
const app = require('../src/app');
const ServiceRequest = require('../src/models/ServiceRequest');
const { connectTestDb, clearDb, disconnectTestDb, createUser, tokenFor } = require('./helpers');

let owner, other, admin;
const auth = (user) => ({ Authorization: `Bearer ${tokenFor(user)}` });
const makeRequest = (extra = {}) =>
  ServiceRequest.create({ createdBy: owner._id, category: 'Library', description: 'Journal access', ...extra });

beforeAll(connectTestDb);
beforeEach(async () => {
  await clearDb();
  owner = await createUser({ email: 'owner@test.edu' });
  other = await createUser({ email: 'other@test.edu' });
  admin = await createUser({ email: 'admin@test.edu', role: 'admin' });
});
afterAll(disconnectTestDb);

test('a student cannot use admin routes', async () => {
  const res = await request(app).get('/api/requests/stats/unresolved-by-category').set(auth(owner));
  expect(res.status).toBe(403);
});

test('a student cannot read another student\'s request', async () => {
  const doc = await makeRequest();
  const res = await request(app).get(`/api/requests/${doc.id}`).set(auth(other));
  expect(res.status).toBe(403);
});

test('a status cannot be skipped', async () => {
  const doc = await makeRequest();
  const res = await request(app).patch(`/api/requests/${doc.id}/status`).set(auth(admin)).send({ status: 'Closed' });
  expect(res.status).toBe(400);
});

test('stats leave out Resolved and Closed requests', async () => {
  await makeRequest();
  await makeRequest({ status: 'Resolved' });
  await makeRequest({ status: 'Closed' });
  const res = await request(app).get('/api/requests/stats/unresolved-by-category').set(auth(admin));
  expect(res.body.data).toEqual([{ category: 'Library', count: 1 }]);
});

test('responses never contain the password hash', async () => {
  const reg = await request(app).post('/api/auth/register')
    .send({ name: 'A', email: 'a@test.edu', password: 'secret123' });
  const login = await request(app).post('/api/auth/login').send({ email: 'a@test.edu', password: 'secret123' });
  const me = await request(app).get('/api/auth/me').set('Authorization', `Bearer ${login.body.token}`);
  for (const res of [reg, login, me]) expect(res.body.user.password).toBeUndefined();
});

test('an invalid id gives 400 without a stack trace', async () => {
  const res = await request(app).get('/api/requests/abc').set(auth(admin));
  expect(res.status).toBe(400);
  expect(res.body.stack).toBeUndefined();
});

test('a too long description gives 400', async () => {
  const res = await request(app).post('/api/requests').set(auth(owner))
    .send({ category: 'Library', description: 'x'.repeat(1001) });
  expect(res.status).toBe(400);
});
