import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { Database } from '../database.js';

const createTestDatabase = () => new Database({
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
    }],
    solarSystems: [],
    serviceRequests: [],
  },
});

test('SQLite persists users with salted password hashes and supports verification codes', () => {
  const database = createTestDatabase();
  try {
    const user = database.findUserByEmail('TEST@example.test');
    assert.ok(user.passwordHash.startsWith('scrypt$'));
    assert.equal(database.verifyPassword(user, 'Testpass1!'), true);
    assert.equal(database.verifyPassword(user, 'wrong-password'), false);

    database.saveVerificationCode(user.email, '123456');
    assert.equal(database.verifyCode(user.email, '123456').success, true);
    assert.equal(database.isEmailVerified(user.email), true);
  } finally {
    database.close();
  }
});

test('SQLite data remains available after reopening the database file', () => {
  const directory = fs.mkdtempSync(path.join(os.tmpdir(), 'solarcare-sqlite-'));
  const databasePath = path.join(directory, 'solarcare.sqlite');
  const seed = {
    users: [{
      id: 'persistent-user',
      name: 'Persistent User',
      email: 'persistent@example.test',
      passwordHash: 'Testpass1!',
      isVerified: true,
      role: 'customer',
      createdAt: '2026-01-01T00:00:00.000Z',
    }],
    solarSystems: [],
    serviceRequests: [],
  };

  try {
    const firstDatabase = new Database({ databasePath, legacyJsonPath: 'no-legacy-database.json', seed });
    firstDatabase.close();

    const reopenedDatabase = new Database({
      databasePath,
      legacyJsonPath: 'no-legacy-database.json',
      seed: { users: [], solarSystems: [], serviceRequests: [] },
    });
    try {
      assert.equal(reopenedDatabase.findUserByEmail('persistent@example.test').name, 'Persistent User');
    } finally {
      reopenedDatabase.close();
    }
  } finally {
    fs.rmSync(directory, { recursive: true, force: true });
  }
});

test('SQLite enforces system ownership and joins admin fleet owners', () => {
  const database = createTestDatabase();
  try {
    const system = database.addSolarSystem({
      userId: 'user-test',
      name: 'Home Array',
      location: 'Lahore',
      capacityKw: 8,
    });
    assert.equal(database.getSolarSystemsForUser('user-test')[0].id, system.id);
    assert.equal(database.getAllSolarSystemsWithOwners()[0].owner.email, 'test@example.test');

    const updated = database.updateSolarSystem(system.id, { capacityKw: 9 });
    assert.equal(updated.capacityKw, 9);
    assert.equal(database.deleteSolarSystem(system.id), true);
    assert.equal(database.getSolarSystem(system.id), null);
  } finally {
    database.close();
  }
});

test('SQLite persists inverter approval and live telemetry fields with coordinate defaults', () => {
  const database = createTestDatabase();
  try {
    const system = database.addSolarSystem({
      userId: 'user-test',
      name: 'Connected Array',
      connectionStatus: 'demo',
    });
    assert.equal(system.latitude, 31.4697);
    assert.equal(system.longitude, 74.4428);

    const updated = database.updateSolarSystem(system.id, {
      connectionStatus: 'connected',
      connectionMethod: 'Live Telemetry Webhook',
      inverterSerial: 'INV-123',
      apiKeyOrToken: 'provider-token',
      ingestWebhookKey: 'sc_live_abcd',
      adminRejectionReason: '',
      liveTelemetry: {
        acPowerWatts: 8200,
        dcVoltage: 350,
        mppt1Watts: 4100,
        mppt2Watts: 4100,
        irradianceWm2: 900,
        cloudCoverPct: 10,
        weatherCondition: 'Clear',
        diagnosticStatus: 'Normal',
        diagnosticMessage: 'Operating normally.',
        lastUpdated: '2026-10-12T12:00:00.000Z',
      },
    });
    assert.equal(updated.connectionStatus, 'connected');
    assert.equal(updated.inverterSerial, 'INV-123');
    assert.equal(updated.apiKeyOrToken, 'provider-token');
    const storedExtra = database.sqlite.prepare('SELECT extra_json FROM solar_systems WHERE id = ?').get(system.id).extra_json;
    assert.equal(storedExtra.includes('provider-token'), false);
    assert.match(JSON.parse(storedExtra).apiKeyOrToken, /^enc:v1:/);
    assert.equal(updated.ingestWebhookKey, 'sc_live_abcd');
    assert.equal(updated.liveTelemetry.acPowerWatts, 8200);
    assert.equal(database.getAllSolarSystemsWithOwners()[0].liveTelemetry.diagnosticStatus, 'Normal');
  } finally {
    database.close();
  }
});

test('SQLite stores service requests and status history transactionally', () => {
  const database = createTestDatabase();
  try {
    const system = database.addSolarSystem({ userId: 'user-test', name: 'Home Array' });
    const request = database.addServiceRequest({
      userId: 'user-test',
      systemId: system.id,
      problemCategory: 'Inspection',
      description: 'Check the inverter warning',
    });
    const updated = database.updateServiceRequestStatus(request.id, 'Accepted', 'Technician assigned.', { userId: 'user-test' });
    assert.equal(updated.status, 'Accepted');
    assert.deepEqual(updated.statusTimeline.map((event) => event.status), ['Requested', 'Accepted']);
    assert.equal(database.getServiceRequestsForUser('user-test')[0].id, request.id);
  } finally {
    database.close();
  }
});

test('SQLite persists hashed sessions and technician updates across database connections', () => {
  const directory = fs.mkdtempSync(path.join(os.tmpdir(), 'solarcare-platform-state-'));
  const databasePath = path.join(directory, 'solarcare.sqlite');
  const seed = {
    users: [{
      id: 'user-test',
      name: 'Test User',
      email: 'test@example.test',
      passwordHash: 'Testpass1!',
      isVerified: true,
      role: 'customer',
      createdAt: '2026-01-01T00:00:00.000Z',
    }],
    solarSystems: [],
    serviceRequests: [],
  };
  try {
    const first = new Database({ databasePath, legacyJsonPath: 'no-legacy-database.json', seed });
    const token = 'session-token-for-persistence-test';
    const expiry = Date.now() + 60_000;
    first.createSession(token, 'user-test', expiry);
    const technician = first.getTechnicians()[0];
    assert.ok(technician);
    first.updateTechnician(technician.id, { availability: 'Booked This Week' });
    first.close();

    const reopened = new Database({ databasePath, legacyJsonPath: 'no-legacy-database.json', seed });
    assert.equal(reopened.getSession(token).userId, 'user-test');
    assert.equal(reopened.getTechnicians().find((item) => item.id === technician.id).availability, 'Booked This Week');
    reopened.close();
  } finally {
    fs.rmSync(directory, { recursive: true, force: true });
  }
});

test('Google OAuth accounts can be created, found, and linked by verified email', () => {
  const database = createTestDatabase();
  try {
    const created = database.createOrLinkGoogleUser({
      sub: 'google-sub-1',
      email: 'google@example.test',
      name: 'Google User',
    });
    assert.equal(created.isVerified, true);
    assert.equal(created.googleSub, 'google-sub-1');
    assert.equal(database.findUserByGoogleSub('google-sub-1').id, created.id);

    const linked = database.createOrLinkGoogleUser({
      sub: 'google-sub-2',
      email: 'test@example.test',
      name: 'Updated Name',
    });
    assert.equal(linked.id, 'user-test');
    assert.equal(linked.googleSub, 'google-sub-2');
  } finally {
    database.close();
  }
});
