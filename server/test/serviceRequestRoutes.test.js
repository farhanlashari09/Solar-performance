import test from 'node:test';
import assert from 'node:assert/strict';
import express from 'express';
import { Database } from '../database.js';
import { registerServiceRequestRoutes } from '../serviceRequestRoutes.js';

test('service request routes enforce authentication, ownership, and admin-only updates', async (t) => {
  const database = new Database({
    databasePath: ':memory:',
    legacyJsonPath: 'no-legacy-database.json',
    seed: {
      users: [
        { id: 'owner', name: 'Owner', email: 'owner@example.test', passwordHash: 'secret', role: 'customer', isVerified: true },
        { id: 'other', name: 'Other', email: 'other@example.test', passwordHash: 'secret', role: 'customer', isVerified: true },
        { id: 'admin', name: 'Admin', email: 'admin@example.test', passwordHash: 'secret', role: 'admin', isVerified: true },
      ],
      solarSystems: [],
      serviceRequests: [],
    },
  });
  const system = database.addSolarSystem({ userId: 'owner', name: 'Owner array' });
  const otherSystem = database.addSolarSystem({ userId: 'other', name: 'Other array' });
  const users = {
    owner: { id: 'owner', role: 'customer' },
    other: { id: 'other', role: 'customer' },
    admin: { id: 'admin', role: 'admin' },
  };
  const requireAuth = (req, res, next) => {
    const identity = req.get('authorization');
    if (!identity || !users[identity]) return res.status(401).json({ success: false });
    req.user = users[identity];
    next();
  };
  const requireAdmin = (req, res, next) => (
    req.user.role === 'admin' ? next() : res.status(403).json({ success: false })
  );
  const app = express();
  app.use(express.json());
  registerServiceRequestRoutes(app, { db: database, requireAuth, requireAdmin });
  const server = app.listen(0, '127.0.0.1');
  await new Promise((resolve) => server.once('listening', resolve));
  const baseUrl = `http://127.0.0.1:${server.address().port}`;
  t.after(async () => {
    await new Promise((resolve, reject) => server.close((error) => error ? reject(error) : resolve()));
    database.close();
  });

  const unauthenticated = await fetch(`${baseUrl}/api/requests/user/owner`);
  assert.equal(unauthenticated.status, 401);

  const crossAccountRead = await fetch(`${baseUrl}/api/requests/user/other`, {
    headers: { Authorization: 'owner' },
  });
  assert.equal(crossAccountRead.status, 403);

  const crossSystemCreate = await fetch(`${baseUrl}/api/requests`, {
    method: 'POST',
    headers: { Authorization: 'owner', 'Content-Type': 'application/json' },
    body: JSON.stringify({ userId: 'other', systemId: otherSystem.id, problemCategory: 'Inspection' }),
  });
  assert.equal(crossSystemCreate.status, 404);

  const createdResponse = await fetch(`${baseUrl}/api/requests`, {
    method: 'POST',
    headers: { Authorization: 'owner', 'Content-Type': 'application/json' },
    body: JSON.stringify({ userId: 'other', systemId: system.id, problemCategory: 'Inspection' }),
  });
  const created = await createdResponse.json();
  assert.equal(created.request.userId, 'owner');

  const customerUpdate = await fetch(`${baseUrl}/api/requests/${created.request.id}`, {
    method: 'PATCH',
    headers: { Authorization: 'owner', 'Content-Type': 'application/json' },
    body: JSON.stringify({ status: 'Completed' }),
  });
  assert.equal(customerUpdate.status, 403);

  const adminUpdate = await fetch(`${baseUrl}/api/requests/${created.request.id}`, {
    method: 'PATCH',
    headers: { Authorization: 'admin', 'Content-Type': 'application/json' },
    body: JSON.stringify({ status: 'Accepted' }),
  });
  assert.equal(adminUpdate.status, 200);
  assert.equal(database.getServiceRequestsForUser('owner')[0].status, 'Accepted');
});
