import test from 'node:test';
import assert from 'node:assert/strict';
import express from 'express';
import { Database } from '../database.js';
import { registerInverterRoutes } from '../inverterRoutes.js';
import { clearWeatherCache } from '../weatherDiagnostics.js';

test('connection requests require ownership and admin review before keyed telemetry ingestion', async (t) => {
  const database = new Database({
    databasePath: ':memory:',
    legacyJsonPath: 'no-legacy-database.json',
    seed: {
      users: [{
        id: 'user-test',
        name: 'Test User',
        email: 'test@example.test',
        passwordHash: 'Testpass1!',
        isVerified: true,
        role: 'customer',
        createdAt: '2026-01-01T00:00:00.000Z',
      }, {
        id: 'another-user',
        name: 'Another User',
        email: 'another@example.test',
        passwordHash: 'Testpass1!',
        isVerified: true,
        role: 'customer',
        createdAt: '2026-01-01T00:00:00.000Z',
      }],
      solarSystems: [],
      serviceRequests: [],
    },
  });
  const system = database.addSolarSystem({ userId: 'user-test', name: 'Home Array', capacityKw: 10 });
  const otherSystem = database.addSolarSystem({ userId: 'another-user', name: 'Other Array', capacityKw: 5 });
  const app = express();
  app.use(express.json());

  const requireAuth = (req, res, next) => {
    const identity = req.get('authorization');
    if (!identity) return res.status(401).json({ success: false });
    req.user = identity === 'admin'
      ? { id: 'admin-test', role: 'admin' }
      : { id: 'user-test', role: 'customer' };
    return next();
  };
  const requireAdmin = (req, res, next) => (
    req.user.role === 'admin' ? next() : res.status(403).json({ success: false })
  );
  const canAccessSystem = (user, currentSystem) => user.role === 'admin' || user.id === currentSystem.userId;
  registerInverterRoutes(app, { db: database, requireAuth, requireAdmin, canAccessSystem });

  const server = app.listen(0, '127.0.0.1');
  await new Promise((resolve) => server.once('listening', resolve));
  const baseUrl = `http://127.0.0.1:${server.address().port}`;
  const originalFetch = globalThis.fetch;
  let simulateWeatherOutage = false;
  globalThis.fetch = async (input, init) => {
    if (String(input).startsWith('https://api.open-meteo.com/')) {
      if (simulateWeatherOutage) return { ok: false };
      return {
        ok: true,
        json: async () => ({ current: { shortwave_radiation: 1000, cloud_cover: 10, weather_code: 0 } }),
      };
    }
    return originalFetch(input, init);
  };
  clearWeatherCache();
  t.after(async () => {
    globalThis.fetch = originalFetch;
    clearWeatherCache();
    await new Promise((resolve, reject) => server.close((error) => error ? reject(error) : resolve()));
    database.close();
  });

  const connectionRequest = {
    inverterBrand: 'Huawei',
    inverterSerial: 'INV-123',
    connectionMethod: 'Live Telemetry Webhook',
    apiKeyOrToken: 'provider-secret',
    latitude: 31.4697,
    longitude: 74.4428,
  };
  const unauthenticated = await originalFetch(`${baseUrl}/api/systems/${system.id}/request-connection`, {
    method: 'PATCH',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(connectionRequest),
  });
  assert.equal(unauthenticated.status, 401);

  const forbiddenOwnerRequest = await originalFetch(`${baseUrl}/api/systems/${otherSystem.id}/request-connection`, {
    method: 'PATCH',
    headers: { Authorization: 'customer', 'Content-Type': 'application/json' },
    body: JSON.stringify(connectionRequest),
  });
  assert.equal(forbiddenOwnerRequest.status, 404);

  const requestResponse = await originalFetch(`${baseUrl}/api/systems/${system.id}/request-connection`, {
    method: 'PATCH',
    headers: { Authorization: 'customer', 'Content-Type': 'application/json' },
    body: JSON.stringify(connectionRequest),
  });
  const requestResult = await requestResponse.json();
  assert.equal(requestResult.system.connectionStatus, 'pending_approval');
  assert.equal('apiKeyOrToken' in requestResult.system, false);

  const clientPendingResponse = await originalFetch(`${baseUrl}/api/admin/systems/pending`, {
    headers: { Authorization: 'customer' },
  });
  assert.equal(clientPendingResponse.status, 403);

  const pendingResponse = await originalFetch(`${baseUrl}/api/admin/systems/pending`, {
    headers: { Authorization: 'admin' },
  });
  const pendingResult = await pendingResponse.json();
  assert.equal(pendingResult.systems[0].owner.email, 'test@example.test');
  assert.equal(pendingResult.systems[0].apiKeyOrToken, 'provider-secret');

  const reviewResponse = await originalFetch(`${baseUrl}/api/admin/systems/${system.id}/review`, {
    method: 'PATCH',
    headers: { Authorization: 'admin', 'Content-Type': 'application/json' },
    body: JSON.stringify({ action: 'approve' }),
  });
  const reviewResult = await reviewResponse.json();
  const webhookKey = reviewResult.system.ingestWebhookKey;
  assert.match(webhookKey, /^sc_live_[0-9a-f]{16}$/);
  assert.equal(reviewResult.system.liveTelemetry.hasReceivedReading, false);

  const invalidIngest = await originalFetch(`${baseUrl}/api/telemetry/ingest`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ systemId: system.id, ingestWebhookKey: 'wrong', acPowerWatts: 8200, dcVoltage: 350, mppt1Watts: 4100, mppt2Watts: 4100 }),
  });
  assert.equal(invalidIngest.status, 403);

  simulateWeatherOutage = true;
  const unavailableWeatherIngest = await originalFetch(`${baseUrl}/api/telemetry/ingest`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ systemId: system.id, ingestWebhookKey: webhookKey, acPowerWatts: 8200, dcVoltage: 350, mppt1Watts: 4100, mppt2Watts: 4100 }),
  });
  assert.equal(unavailableWeatherIngest.status, 200);
  const outageResult = await unavailableWeatherIngest.json();
  assert.equal(outageResult.telemetry.weatherUnavailable, true);
  assert.equal(database.getSolarSystem(system.id).liveTelemetry.hasReceivedReading, true);
  assert.equal(database.getTelemetryHistory(system.id, '24h').length, 1);
  simulateWeatherOutage = false;

  const ingestResponse = await originalFetch(`${baseUrl}/api/telemetry/ingest`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ systemId: system.id, ingestWebhookKey: webhookKey, acPowerWatts: 8200, dcVoltage: 350, mppt1Watts: 4100, mppt2Watts: 4100 }),
  });
  const ingestResult = await ingestResponse.json();
  assert.equal(ingestResult.telemetry.diagnosticStatus, 'Normal');
  assert.equal(ingestResult.telemetry.hasReceivedReading, true);
  assert.equal(database.getSolarSystem(system.id).liveTelemetry.acPowerWatts, 8200);

  const rejectedSystem = database.addSolarSystem({ userId: 'user-test', name: 'Rejected Array', capacityKw: 4 });
  await originalFetch(`${baseUrl}/api/systems/${rejectedSystem.id}/request-connection`, {
    method: 'PATCH',
    headers: { Authorization: 'customer', 'Content-Type': 'application/json' },
    body: JSON.stringify(connectionRequest),
  });
  const rejectResponse = await originalFetch(`${baseUrl}/api/admin/systems/${rejectedSystem.id}/review`, {
    method: 'PATCH',
    headers: { Authorization: 'admin', 'Content-Type': 'application/json' },
    body: JSON.stringify({ action: 'reject', rejectionReason: 'Serial number could not be verified.' }),
  });
  const rejectResult = await rejectResponse.json();
  assert.equal(rejectResult.system.connectionStatus, 'rejected');
  assert.equal(rejectResult.system.adminRejectionReason, 'Serial number could not be verified.');
});
