import fs from 'node:fs';
import path from 'node:path';
import { randomUUID, scryptSync, randomBytes, timingSafeEqual, createHash, createCipheriv, createDecipheriv } from 'node:crypto';
import { fileURLToPath } from 'node:url';
import { DatabaseSync } from 'node:sqlite';
import 'dotenv/config';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const DEFAULT_DATABASE_FILE = path.join(__dirname, 'data', 'solarcare.sqlite');
const LEGACY_JSON_FILE = path.join(__dirname, 'data', 'solarcare_db.json');
const TECHNICIAN_SEED_FILE = path.join(__dirname, 'data', 'technicians.seed.json');
const ALERT_SEED_FILE = path.join(__dirname, 'data', 'alerts.seed.json');
const ENCRYPTION_KEY_FILE = path.join(__dirname, 'data', '.encryption-key');
const SCHEMA_FILE = path.join(__dirname, 'schema.sql');

const initialSeed = {
  users: [
    {
      id: 'usr-001',
      name: 'Farhan khan',
      email: 'farhan@example.com',
      passwordHash: 'solar12345',
      isVerified: true,
      preferredLanguage: 'en',
      createdAt: '2026-01-15T10:00:00Z',
      role: 'customer',
    },
    {
      id: 'usr-002',
      name: 'Admin SolarCare',
      email: 'admin@solarcare.com',
      passwordHash: 'admin12345',
      isVerified: true,
      preferredLanguage: 'en',
      createdAt: '2026-02-01T08:30:00Z',
      role: 'admin',
    },
  ],
  verificationCodes: {},
  solarSystems: [
    {
      id: 'sys-1',
      userId: 'usr-001',
      name: 'GreenHome 10kW Rooftop',
      location: 'Lahore, Punjab (DHA Phase 6)',
      capacityKw: 10,
      latitude: 31.4697,
      longitude: 74.4428,
      inverterBrand: 'Huawei',
      inverterModel: 'SUN2000-10KTL-M1',
      installationDate: '2023-04-15',
      connectionMethod: 'Not connected',
      connectionStatus: 'demo',
      monitoringStatus: 'unlinked',
      panelCount: 18,
      panelType: '585W Monofacial Tier-1 N-Type TOPCon',
    },
    {
      id: 'sys-2',
      userId: 'usr-001',
      name: 'Sunrise Farm 25kW Agrivoltaic',
      location: 'Multan, Punjab (Bosan Road)',
      capacityKw: 25,
      latitude: 30.1575,
      longitude: 71.5249,
      inverterBrand: 'Growatt',
      inverterModel: 'MAX 25KTL3-X',
      installationDate: '2022-11-20',
      connectionMethod: 'Not connected',
      connectionStatus: 'demo',
      monitoringStatus: 'unlinked',
      panelCount: 46,
      panelType: '550W Bifacial Perc Panels',
    },
  ],
  serviceRequests: [
    {
      id: 'REQ-2026-8841',
      userId: 'usr-001',
      systemId: 'sys-1',
      technicianId: 'tech-1',
      technicianName: 'Engr. Tariq Mehmood',
      problemCategory: 'Panel Cleaning & Dust/Soiling Removal',
      description: 'Dust accumulation after rain storm. Midday yield reduced by ~15%.',
      preferredDate: '2026-10-15',
      createdAt: '2026-10-11 15:30',
      status: 'In Progress',
      statusTimeline: [
        { status: 'Requested', timestamp: '2026-10-11 15:30', note: 'Customer logged service request.' },
        { status: 'Accepted', timestamp: '2026-10-11 17:15', note: 'Technician confirmed arrival schedule.' },
        { status: 'In Progress', timestamp: '2026-10-12 09:45', note: 'Technician arrived on-site. Washing underway.' },
      ],
    },
  ],
};

const SYSTEM_FIELDS = new Set([
  'id', 'userId', 'name', 'location', 'capacityKw', 'inverterBrand',
  'inverterModel', 'installationDate', 'connectionMethod', 'connectionStatus',
  'monitoringStatus', 'panelCount', 'panelType', 'batteryCapacityKwh',
  'telemetry', 'createdAt', 'owner', 'latitude', 'longitude',
  'inverterSerial', 'apiKeyOrToken', 'ingestWebhookKey',
  'adminRejectionReason', 'liveTelemetry',
]);
const REQUEST_FIELDS = new Set([
  'id', 'userId', 'systemId', 'technicianId', 'technicianName',
  'problemCategory', 'description', 'preferredDate', 'createdAt', 'status',
  'statusTimeline',
]);

const safeJson = (value, fallback = {}) => {
  if (!value) return fallback;
  try {
    return JSON.parse(value);
  } catch {
    return fallback;
  }
};

const encryptionKey = () => {
  let configured = process.env.SOLARCARE_ENCRYPTION_KEY || '';
  if (!configured) {
    if (!fs.existsSync(ENCRYPTION_KEY_FILE)) {
      fs.mkdirSync(path.dirname(ENCRYPTION_KEY_FILE), { recursive: true });
      try {
        fs.writeFileSync(ENCRYPTION_KEY_FILE, `${randomBytes(32).toString('hex')}\n`, { encoding: 'utf8', mode: 0o600, flag: 'wx' });
      } catch (error) {
        if (error.code !== 'EEXIST') throw error;
      }
    }
    configured = fs.readFileSync(ENCRYPTION_KEY_FILE, 'utf8').trim();
  }
  if (!/^[\da-f]{64}$/i.test(configured)) {
    throw new Error('SOLARCARE_ENCRYPTION_KEY must be configured as 64 hexadecimal characters to store inverter API tokens.');
  }
  return Buffer.from(configured, 'hex');
};

const encryptSecret = (value) => {
  if (!value) return '';
  if (String(value).startsWith('enc:v1:')) return String(value);
  const iv = randomBytes(12);
  const cipher = createCipheriv('aes-256-gcm', encryptionKey(), iv);
  const ciphertext = Buffer.concat([cipher.update(String(value), 'utf8'), cipher.final()]);
  const authTag = cipher.getAuthTag();
  return `enc:v1:${iv.toString('hex')}:${authTag.toString('hex')}:${ciphertext.toString('hex')}`;
};

const decryptSecret = (value) => {
  if (!value || !String(value).startsWith('enc:v1:')) return value || '';
  const [, version, ivHex, tagHex, ciphertextHex] = String(value).split(':');
  if (version !== 'v1' || !ivHex || !tagHex || !ciphertextHex) {
    throw new Error('Stored inverter token has an invalid encrypted format.');
  }
  const decipher = createDecipheriv('aes-256-gcm', encryptionKey(), Buffer.from(ivHex, 'hex'));
  decipher.setAuthTag(Buffer.from(tagHex, 'hex'));
  return Buffer.concat([
    decipher.update(Buffer.from(ciphertextHex, 'hex')),
    decipher.final(),
  ]).toString('utf8');
};

const scryptHash = (password) => {
  if (typeof password !== 'string' || password.length === 0) return null;
  const salt = randomBytes(16).toString('hex');
  const hash = scryptSync(password, salt, 64).toString('hex');
  return `scrypt$${salt}$${hash}`;
};

const verifyScryptPassword = (password, storedHash) => {
  if (typeof password !== 'string' || typeof storedHash !== 'string') return false;
  const [algorithm, salt, expectedHash] = storedHash.split('$');
  if (algorithm !== 'scrypt' || !salt || !expectedHash) return false;
  const actualHash = scryptSync(password, salt, 64);
  const expected = Buffer.from(expectedHash, 'hex');
  return actualHash.length === expected.length && timingSafeEqual(actualHash, expected);
};

const withoutKnownFields = (value, fields) => Object.fromEntries(
  Object.entries(value).filter(([key]) => !fields.has(key) && key !== 'solax')
);

export class Database {
  constructor({
    databasePath = process.env.SOLARCARE_DATABASE_PATH || DEFAULT_DATABASE_FILE,
    legacyJsonPath = LEGACY_JSON_FILE,
    seed = initialSeed,
  } = {}) {
    fs.mkdirSync(path.dirname(databasePath), { recursive: true });
    this.sqlite = new DatabaseSync(databasePath);
    this.sqlite.exec('PRAGMA foreign_keys = ON; PRAGMA journal_mode = WAL;');
    this.sqlite.exec(fs.readFileSync(SCHEMA_FILE, 'utf8'));
    this.sqlite.prepare("UPDATE solar_systems SET connection_status = 'demo' WHERE connection_status = 'unavailable'").run();
    this.migrateLegacyData(legacyJsonPath, seed);
    this.seedPlatformRecords();
    this.migrateSensitiveTokens();
  }

  insertTelemetryReading(systemId, telemetry, recordedAt, weatherUnavailable = false) {
    const result = this.sqlite.prepare(`
      INSERT INTO telemetry_readings (
        system_id, recorded_at, ac_power_watts, dc_voltage, mppt1_watts, mppt2_watts,
        irradiance_wm2, cloud_cover_pct, weather_condition, diagnostic_status,
        diagnostic_message, weather_unavailable
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `).run(
      systemId,
      recordedAt,
      telemetry.acPowerWatts,
      telemetry.dcVoltage,
      telemetry.mppt1Watts,
      telemetry.mppt2Watts,
      telemetry.irradianceWm2 ?? null,
      telemetry.cloudCoverPct ?? null,
      telemetry.weatherCondition ?? null,
      telemetry.diagnosticStatus,
      telemetry.diagnosticMessage,
      weatherUnavailable ? 1 : 0,
    );
    return Number(result.lastInsertRowid);
  }

  updateTelemetryReading(id, telemetry, weatherUnavailable = false) {
    this.sqlite.prepare(`
      UPDATE telemetry_readings SET irradiance_wm2 = ?, cloud_cover_pct = ?,
        weather_condition = ?, diagnostic_status = ?, diagnostic_message = ?,
        weather_unavailable = ? WHERE id = ?
    `).run(
      telemetry.irradianceWm2 ?? null,
      telemetry.cloudCoverPct ?? null,
      telemetry.weatherCondition ?? null,
      telemetry.diagnosticStatus,
      telemetry.diagnosticMessage,
      weatherUnavailable ? 1 : 0,
      id,
    );
  }

  getTelemetryHistory(systemId, range = '7d') {
    const rangeDays = { '24h': 1, '7d': 7, '30d': 30 }[range];
    if (!rangeDays) throw new Error('Unsupported telemetry range.');
    const from = new Date(Date.now() - rangeDays * 24 * 60 * 60 * 1000).toISOString();
    const bucketFormat = range === '24h' ? '%Y-%m-%dT%H:00:00Z' : '%Y-%m-%dT00:00:00Z';
    return this.sqlite.prepare(`
      SELECT strftime(?, recorded_at) AS recordedAt,
        AVG(ac_power_watts) AS acPowerWatts,
        AVG(irradiance_wm2) AS irradianceWm2,
        AVG(cloud_cover_pct) AS cloudCoverPct,
        COUNT(*) AS sampleCount,
        MAX(weather_unavailable) AS weatherUnavailable
      FROM telemetry_readings
      WHERE system_id = ? AND recorded_at >= ?
      GROUP BY strftime(?, recorded_at)
      ORDER BY recordedAt
    `).all(bucketFormat, systemId, from, bucketFormat).map((row) => ({
      ...row,
      weatherUnavailable: Boolean(row.weatherUnavailable),
    }));
  }

  transaction(callback) {
    this.sqlite.exec('BEGIN IMMEDIATE');
    try {
      const result = callback();
      this.sqlite.exec('COMMIT');
      return result;
    } catch (error) {
      this.sqlite.exec('ROLLBACK');
      throw error;
    }
  }

  migrateLegacyData(legacyJsonPath, seed) {
    const userCount = this.sqlite.prepare('SELECT COUNT(*) AS count FROM users').get().count;
    if (userCount > 0) return;

    let data = seed;
    if (fs.existsSync(legacyJsonPath)) {
      try {
        data = JSON.parse(fs.readFileSync(legacyJsonPath, 'utf8'));
      } catch (error) {
        console.error('Could not read the legacy JSON database; importing the initial seed instead.', error);
      }
    }

    this.transaction(() => {
      for (const user of data.users || []) this.insertUser(user, true);
      for (const system of data.solarSystems || []) {
        if (system.telemetry?.source === 'SolaX Cloud' || system.connectionMethod === 'SolaX Cloud') {
          const cleaned = { ...system };
          delete cleaned.solax;
          delete cleaned.telemetry;
          cleaned.connectionMethod = 'Not connected';
          cleaned.connectionStatus = 'unavailable';
          cleaned.monitoringStatus = 'unlinked';
          this.insertSystem(cleaned);
        } else {
          this.insertSystem(system);
        }
      }
      for (const request of data.serviceRequests || []) this.insertRequest(request);
      for (const [email, record] of Object.entries(data.verificationCodes || {})) {
        this.sqlite.prepare(`
          INSERT OR REPLACE INTO verification_codes (email, code, expires_at, is_verified)
          VALUES (?, ?, ?, ?)
        `).run(email.toLowerCase().trim(), String(record.code), Number(record.expiresAt), record.isVerified ? 1 : 0);
      }
    });
  }

  migrateSensitiveTokens() {
    const rows = this.sqlite.prepare('SELECT id, extra_json FROM solar_systems').all();
    for (const row of rows) {
      const extra = safeJson(row.extra_json);
      if (typeof extra.apiKeyOrToken === 'string' && extra.apiKeyOrToken && !extra.apiKeyOrToken.startsWith('enc:v1:')) {
        extra.apiKeyOrToken = encryptSecret(extra.apiKeyOrToken);
        this.sqlite.prepare('UPDATE solar_systems SET extra_json = ? WHERE id = ?')
          .run(JSON.stringify(extra), row.id);
      }
    }
  }

  seedPlatformRecords() {
    const technicianCount = this.sqlite.prepare('SELECT COUNT(*) AS count FROM technicians').get().count;
    if (technicianCount === 0 && fs.existsSync(TECHNICIAN_SEED_FILE)) {
      const technicians = JSON.parse(fs.readFileSync(TECHNICIAN_SEED_FILE, 'utf8'));
      for (const technician of technicians) this.saveTechnician(technician);
    }

    const alertCount = this.sqlite.prepare('SELECT COUNT(*) AS count FROM alerts').get().count;
    const seedOwnerExists = this.sqlite.prepare('SELECT 1 FROM users WHERE id = ?').get('usr-001');
    if (alertCount === 0 && seedOwnerExists && fs.existsSync(ALERT_SEED_FILE)) {
      const alerts = JSON.parse(fs.readFileSync(ALERT_SEED_FILE, 'utf8'));
      const insert = this.sqlite.prepare(`
        INSERT INTO alerts (
          id, user_id, system_id, title, category, date, severity,
          explanation, suggested_action, is_read, action_route
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
      `);
      for (const alert of alerts) {
        insert.run(
          alert.id,
          'usr-001',
          alert.systemId || '',
          alert.title,
          alert.category,
          alert.date,
          alert.severity,
          alert.explanation,
          alert.suggestedAction,
          alert.isRead ? 1 : 0,
          alert.actionRoute || null,
        );
      }
    }
  }

  insertUser(user, migratePlaintextPassword = false) {
    const email = String(user.email || '').trim().toLowerCase();
    const password = user.passwordHash || user.password || null;
    const passwordHash = password && (migratePlaintextPassword || !String(password).startsWith('scrypt$'))
      ? scryptHash(String(password))
      : password;
    const userRecord = {
      id: user.id || randomUUID(),
      name: user.name || email.split('@')[0],
      email,
      passwordHash,
      googleSub: user.googleSub || null,
      isVerified: user.isVerified !== false,
      preferredLanguage: user.preferredLanguage || 'en',
      createdAt: user.createdAt || new Date().toISOString(),
      role: user.role === 'admin' ? 'admin' : 'customer',
    };
    this.sqlite.prepare(`
      INSERT INTO users (id, name, email, password_hash, google_sub, is_verified, preferred_language, created_at, role)
      VALUES (@id, @name, @email, @passwordHash, @googleSub, @isVerified, @preferredLanguage, @createdAt, @role)
    `).run({
      ...userRecord,
      isVerified: userRecord.isVerified ? 1 : 0,
    });
    return userRecord;
  }

  mapUser(row) {
    if (!row) return null;
    return {
      id: row.id,
      name: row.name,
      email: row.email,
      passwordHash: row.password_hash,
      googleSub: row.google_sub,
      isVerified: Boolean(row.is_verified),
      preferredLanguage: row.preferred_language,
      createdAt: row.created_at,
      role: row.role,
    };
  }

  getUsers() {
    return this.sqlite.prepare('SELECT * FROM users ORDER BY created_at').all().map((row) => this.mapUser(row));
  }

  createSession(token, userId, expiresAt) {
    const tokenHash = createHash('sha256').update(token).digest('hex');
    this.sqlite.prepare('INSERT INTO sessions (token_hash, user_id, expires_at) VALUES (?, ?, ?)')
      .run(tokenHash, userId, expiresAt);
  }

  getSession(token, now = Date.now()) {
    const tokenHash = createHash('sha256').update(token).digest('hex');
    const row = this.sqlite.prepare('SELECT user_id, expires_at FROM sessions WHERE token_hash = ?').get(tokenHash);
    if (!row) return null;
    if (row.expires_at <= now) {
      this.sqlite.prepare('DELETE FROM sessions WHERE token_hash = ?').run(tokenHash);
      return null;
    }
    return { userId: row.user_id, expiresAt: row.expires_at };
  }

  deleteSession(token) {
    const tokenHash = createHash('sha256').update(token).digest('hex');
    this.sqlite.prepare('DELETE FROM sessions WHERE token_hash = ?').run(tokenHash);
  }

  findUserByEmail(email) {
    if (!email) return null;
    const row = this.sqlite.prepare('SELECT * FROM users WHERE email = ? COLLATE NOCASE').get(String(email).trim());
    return this.mapUser(row);
  }

  findUserByGoogleSub(googleSub) {
    const row = this.sqlite.prepare('SELECT * FROM users WHERE google_sub = ?').get(googleSub);
    return this.mapUser(row);
  }

  verifyPassword(user, password) {
    return verifyScryptPassword(password, user?.passwordHash);
  }

  createUser(userData) {
    const cleanEmail = String(userData.email || '').toLowerCase().trim();
    if (this.findUserByEmail(cleanEmail)) {
      throw new Error('An account already exists with this email address.');
    }
    return this.insertUser({
      ...userData,
      email: cleanEmail,
      isVerified: true,
      createdAt: new Date().toISOString(),
      role: 'customer',
    });
  }

  createOrLinkGoogleUser({ sub, email, name }) {
    const cleanEmail = String(email).toLowerCase().trim();
    const linkedUser = this.findUserByGoogleSub(sub);
    if (linkedUser) return linkedUser;

    const emailUser = this.findUserByEmail(cleanEmail);
    if (emailUser) {
      if (emailUser.googleSub && emailUser.googleSub !== sub) {
        throw new Error('A different Google account is already linked to this email.');
      }
      this.sqlite.prepare('UPDATE users SET google_sub = ?, is_verified = 1 WHERE id = ?').run(sub, emailUser.id);
      return this.findUserByEmail(cleanEmail);
    }

    return this.insertUser({
      name: name || cleanEmail.split('@')[0],
      email: cleanEmail,
      googleSub: sub,
      isVerified: true,
      preferredLanguage: 'en',
      role: 'customer',
      createdAt: new Date().toISOString(),
    });
  }

  saveVerificationCode(email, code) {
    const clean = String(email).toLowerCase().trim();
    this.sqlite.prepare(`
      INSERT INTO verification_codes (email, code, expires_at, is_verified)
      VALUES (?, ?, ?, 0)
      ON CONFLICT(email) DO UPDATE SET code = excluded.code, expires_at = excluded.expires_at, is_verified = 0
    `).run(clean, String(code), Date.now() + 10 * 60 * 1000);
  }

  verifyCode(email, code) {
    const clean = String(email).toLowerCase().trim();
    const record = this.sqlite.prepare('SELECT * FROM verification_codes WHERE email = ?').get(clean);
    if (!record) {
      return { success: false, errorCode: 'CODE_NOT_REQUESTED', message: 'No verification code was requested for this email.' };
    }
    if (Date.now() > record.expires_at) {
      return { success: false, errorCode: 'CODE_EXPIRED', message: 'Verification code has expired. Please request a new code.' };
    }
    if (record.code !== String(code).trim()) {
      return { success: false, errorCode: 'INCORRECT_CODE', message: 'Incorrect 6-digit verification code.' };
    }
    this.sqlite.prepare('UPDATE verification_codes SET is_verified = 1 WHERE email = ?').run(clean);
    return { success: true };
  }

  isEmailVerified(email) {
    return Boolean(this.sqlite.prepare(`
      SELECT 1 FROM verification_codes WHERE email = ? COLLATE NOCASE AND is_verified = 1 AND expires_at >= ?
    `).get(String(email).toLowerCase().trim(), Date.now()));
  }

  updatePassword(email, newPassword) {
    const clean = String(email).toLowerCase().trim();
    const user = this.findUserByEmail(clean);
    if (!user) throw new Error('Account not found for this email address.');
    this.sqlite.prepare('UPDATE users SET password_hash = ? WHERE id = ?').run(scryptHash(newPassword), user.id);
    this.sqlite.prepare('DELETE FROM verification_codes WHERE email = ? COLLATE NOCASE').run(clean);
    return true;
  }

  mapSystem(row) {
    if (!row) return null;
    const { owner_id: ownerId, owner_name: ownerName, owner_email: ownerEmail, ...system } = row;
    const extras = safeJson(system.extra_json);
    if (extras.apiKeyOrToken) extras.apiKeyOrToken = decryptSecret(extras.apiKeyOrToken);
    return {
      ...extras,
      id: system.id,
      userId: system.user_id,
      name: system.name,
      location: system.location,
      capacityKw: system.capacity_kw,
      inverterBrand: system.inverter_brand,
      inverterModel: system.inverter_model,
      installationDate: system.installation_date,
      connectionMethod: system.connection_method,
      connectionStatus: system.connection_status === 'unavailable' ? 'demo' : system.connection_status || 'demo',
      monitoringStatus: system.monitoring_status,
      panelCount: system.panel_count,
      panelType: system.panel_type,
      batteryCapacityKwh: system.battery_capacity_kwh,
      latitude: extras.latitude !== null && Number.isFinite(Number(extras.latitude)) ? Number(extras.latitude) : 31.4697,
      longitude: extras.longitude !== null && Number.isFinite(Number(extras.longitude)) ? Number(extras.longitude) : 74.4428,
      ...(system.telemetry_json ? { telemetry: safeJson(system.telemetry_json, null) } : {}),
      ...(system.created_at ? { createdAt: system.created_at } : {}),
      ...(ownerId ? { owner: { id: ownerId, name: ownerName, email: ownerEmail } } : {}),
    };
  }

  insertSystem(system) {
    const cleanSystem = { ...system };
    delete cleanSystem.solax;
    if (cleanSystem.telemetry?.source === 'SolaX Cloud') delete cleanSystem.telemetry;
    const record = {
      id: cleanSystem.id || randomUUID(),
      userId: cleanSystem.userId,
      name: cleanSystem.name || 'Solar System',
      location: cleanSystem.location || '',
      capacityKw: Number(cleanSystem.capacityKw) || 0,
      inverterBrand: cleanSystem.inverterBrand || '',
      inverterModel: cleanSystem.inverterModel || '',
      installationDate: cleanSystem.installationDate || '',
      connectionMethod: cleanSystem.connectionMethod === 'SolaX Cloud' ? 'Not connected' : cleanSystem.connectionMethod || 'Not connected',
      connectionStatus: cleanSystem.connectionStatus === 'unavailable' ? 'demo' : cleanSystem.connectionStatus || 'demo',
      monitoringStatus: cleanSystem.monitoringStatus || 'unlinked',
      panelCount: Number(cleanSystem.panelCount) || 0,
      panelType: cleanSystem.panelType || '',
      batteryCapacityKwh: Number(cleanSystem.batteryCapacityKwh) || 0,
      latitude: Number.isFinite(Number(cleanSystem.latitude)) ? Number(cleanSystem.latitude) : 31.4697,
      longitude: Number.isFinite(Number(cleanSystem.longitude)) ? Number(cleanSystem.longitude) : 74.4428,
      inverterSerial: cleanSystem.inverterSerial || '',
      apiKeyOrToken: cleanSystem.apiKeyOrToken || '',
      ingestWebhookKey: cleanSystem.ingestWebhookKey || '',
      adminRejectionReason: cleanSystem.adminRejectionReason || '',
      liveTelemetry: cleanSystem.liveTelemetry || null,
      telemetry: cleanSystem.telemetry || null,
      createdAt: cleanSystem.createdAt || null,
    };
    record.extraJson = JSON.stringify({
      ...withoutKnownFields(cleanSystem, SYSTEM_FIELDS),
      latitude: record.latitude,
      longitude: record.longitude,
      inverterSerial: record.inverterSerial,
      apiKeyOrToken: encryptSecret(record.apiKeyOrToken),
      ingestWebhookKey: record.ingestWebhookKey,
      adminRejectionReason: record.adminRejectionReason,
      liveTelemetry: record.liveTelemetry,
    });
    const sqlRecord = Object.fromEntries(Object.entries(record).filter(([key]) => ![
      'telemetry', 'latitude', 'longitude', 'inverterSerial', 'apiKeyOrToken',
      'ingestWebhookKey', 'adminRejectionReason', 'liveTelemetry',
    ].includes(key)));
    this.sqlite.prepare(`
      INSERT INTO solar_systems (
        id, user_id, name, location, capacity_kw, inverter_brand, inverter_model,
        installation_date, connection_method, connection_status, monitoring_status,
        panel_count, panel_type, battery_capacity_kwh, telemetry_json, created_at, extra_json
      ) VALUES (
        @id, @userId, @name, @location, @capacityKw, @inverterBrand, @inverterModel,
        @installationDate, @connectionMethod, @connectionStatus, @monitoringStatus,
        @panelCount, @panelType, @batteryCapacityKwh, @telemetryJson, @createdAt, @extraJson
      )
    `).run({ ...sqlRecord, telemetryJson: record.telemetry ? JSON.stringify(record.telemetry) : null });
    return this.getSolarSystem(record.id);
  }

  getSolarSystem(id) {
    return this.mapSystem(this.sqlite.prepare('SELECT * FROM solar_systems WHERE id = ?').get(id));
  }

  getSolarSystemsForUser(userId) {
    return this.sqlite.prepare('SELECT * FROM solar_systems WHERE user_id = ? ORDER BY created_at, name')
      .all(userId).map((row) => this.mapSystem(row));
  }

  getAllSolarSystemsWithOwners() {
    return this.sqlite.prepare(`
      SELECT s.*, u.id AS owner_id, u.name AS owner_name, u.email AS owner_email
      FROM solar_systems s LEFT JOIN users u ON u.id = s.user_id
      ORDER BY s.created_at, s.name
    `).all().map((row) => this.mapSystem(row));
  }

  addSolarSystem(systemData) {
    return this.insertSystem({
      ...systemData,
      id: systemData.id || randomUUID(),
      connectionMethod: 'Not connected',
      connectionStatus: 'unavailable',
      monitoringStatus: 'unlinked',
    });
  }

  updateSolarSystem(id, updates) {
    const fieldMap = {
      name: 'name',
      location: 'location',
      capacityKw: 'capacity_kw',
      inverterBrand: 'inverter_brand',
      inverterModel: 'inverter_model',
      installationDate: 'installation_date',
      connectionMethod: 'connection_method',
      connectionStatus: 'connection_status',
      monitoringStatus: 'monitoring_status',
      panelCount: 'panel_count',
      panelType: 'panel_type',
      batteryCapacityKwh: 'battery_capacity_kwh',
    };
    const fields = Object.keys(fieldMap).filter((key) => Object.hasOwn(updates, key));
    if (fields.length) {
      const assignments = fields.map((key) => `${fieldMap[key]} = @${key}`).join(', ');
      this.sqlite.prepare(`UPDATE solar_systems SET ${assignments} WHERE id = @id`)
        .run({ id, ...Object.fromEntries(fields.map((key) => [key, updates[key]])) });
    }

    const extraFields = [
      'latitude', 'longitude', 'inverterSerial', 'apiKeyOrToken', 'ingestWebhookKey',
      'adminRejectionReason', 'liveTelemetry',
    ].filter((key) => Object.hasOwn(updates, key));
    if (extraFields.length) {
      const row = this.sqlite.prepare('SELECT extra_json FROM solar_systems WHERE id = ?').get(id);
      if (!row) return null;
      const extra = safeJson(row.extra_json);
      for (const key of extraFields) {
        extra[key] = key === 'apiKeyOrToken' ? encryptSecret(updates[key]) : updates[key];
      }
      this.sqlite.prepare('UPDATE solar_systems SET extra_json = ? WHERE id = ?')
        .run(JSON.stringify(extra), id);
    }
    return this.getSolarSystem(id);
  }

  deleteSolarSystem(id) {
    return this.sqlite.prepare('DELETE FROM solar_systems WHERE id = ?').run(id).changes > 0;
  }

  mapRequest(row) {
    if (!row) return null;
    const timeline = this.sqlite.prepare(`
      SELECT status, timestamp, note FROM service_request_status_events WHERE request_id = ? ORDER BY id
    `).all(row.id);
    return {
      ...safeJson(row.extra_json),
      id: row.id,
      userId: row.user_id,
      systemId: row.system_id,
      technicianId: row.technician_id,
      technicianName: row.technician_name,
      problemCategory: row.problem_category,
      description: row.description,
      preferredDate: row.preferred_date,
      createdAt: row.created_at,
      status: row.status,
      statusTimeline: timeline,
    };
  }

  insertRequest(request) {
    const record = {
      id: request.id || `REQ-${new Date().getFullYear()}-${randomBytes(3).toString('hex').toUpperCase()}`,
      userId: request.userId || null,
      systemId: request.systemId || null,
      technicianId: request.technicianId || null,
      technicianName: request.technicianName || null,
      problemCategory: request.problemCategory || '',
      description: request.description || '',
      preferredDate: request.preferredDate || '',
      createdAt: request.createdAt || new Date().toISOString().replace('T', ' ').slice(0, 16),
      status: request.status || 'Requested',
      extraJson: JSON.stringify(withoutKnownFields(request, REQUEST_FIELDS)),
    };
    this.sqlite.prepare(`
      INSERT INTO service_requests (
        id, user_id, system_id, technician_id, technician_name, problem_category,
        description, preferred_date, status, created_at, extra_json
      ) VALUES (
        @id, @userId, @systemId, @technicianId, @technicianName, @problemCategory,
        @description, @preferredDate, @status, @createdAt, @extraJson
      )
    `).run(record);

    const timeline = request.statusTimeline?.length
      ? request.statusTimeline
      : [{ status: record.status, timestamp: record.createdAt, note: '' }];
    const insertEvent = this.sqlite.prepare(`
      INSERT INTO service_request_status_events (request_id, status, timestamp, note)
      VALUES (?, ?, ?, ?)
    `);
    for (const event of timeline) {
      insertEvent.run(record.id, event.status, event.timestamp, event.note || '');
    }
    return this.mapRequest(this.sqlite.prepare('SELECT * FROM service_requests WHERE id = ?').get(record.id));
  }

  getServiceRequestsForUser(userId) {
    return this.sqlite.prepare(`
      SELECT * FROM service_requests
      WHERE user_id = ?
      ORDER BY created_at DESC
    `).all(userId).map((row) => this.mapRequest(row));
  }

  getAllServiceRequests() {
    return this.sqlite.prepare('SELECT * FROM service_requests ORDER BY created_at DESC')
      .all().map((row) => this.mapRequest(row));
  }

  addServiceRequest(requestData) {
    const createdAt = new Date().toISOString().replace('T', ' ').slice(0, 16);
    return this.insertRequest({
      ...requestData,
      id: `REQ-${new Date().getFullYear()}-${randomBytes(3).toString('hex').toUpperCase()}`,
      createdAt,
      status: 'Requested',
      statusTimeline: [{
        status: 'Requested',
        timestamp: createdAt,
        note: 'Customer logged service request in SolarCare database.',
      }],
    });
  }

  updateServiceRequestStatus(id, newStatus, note = '', { userId, isAdmin = false } = {}) {
    const row = isAdmin
      ? this.sqlite.prepare('SELECT * FROM service_requests WHERE id = ?').get(id)
      : this.sqlite.prepare('SELECT * FROM service_requests WHERE id = ? AND user_id = ?').get(id, userId);
    if (!row) return null;
    const timestamp = new Date().toISOString().replace('T', ' ').slice(0, 16);
    this.transaction(() => {
      this.sqlite.prepare('UPDATE service_requests SET status = ? WHERE id = ?').run(newStatus, id);
      this.sqlite.prepare(`
        INSERT INTO service_request_status_events (request_id, status, timestamp, note)
        VALUES (?, ?, ?, ?)
      `).run(id, newStatus, timestamp, note || `Status updated to ${newStatus}`);
    });
    return this.mapRequest(this.sqlite.prepare('SELECT * FROM service_requests WHERE id = ?').get(id));
  }

  mapTechnician(row) {
    return row ? { ...safeJson(row.data_json), id: row.id, name: row.name } : null;
  }

  getTechnicians() {
    return this.sqlite.prepare('SELECT * FROM technicians ORDER BY name')
      .all().map((row) => this.mapTechnician(row));
  }

  saveTechnician(technician) {
    const record = {
      ...technician,
      id: technician.id || `tech-${randomUUID()}`,
      name: String(technician.name || '').trim(),
    };
    if (!record.name) throw new Error('Technician name is required.');
    const { id, name, ...data } = record;
    this.sqlite.prepare(`
      INSERT INTO technicians (id, name, data_json) VALUES (?, ?, ?)
      ON CONFLICT(id) DO UPDATE SET name = excluded.name, data_json = excluded.data_json
    `).run(id, name, JSON.stringify(data));
    return this.mapTechnician(this.sqlite.prepare('SELECT * FROM technicians WHERE id = ?').get(id));
  }

  updateTechnician(id, updates) {
    const existing = this.sqlite.prepare('SELECT * FROM technicians WHERE id = ?').get(id);
    if (!existing) return null;
    return this.saveTechnician({ ...this.mapTechnician(existing), ...updates, id });
  }

  deleteTechnician(id) {
    return this.sqlite.prepare('DELETE FROM technicians WHERE id = ?').run(id).changes > 0;
  }

  resetTechnicians() {
    if (!fs.existsSync(TECHNICIAN_SEED_FILE)) {
      throw new Error('Technician seed data is unavailable.');
    }
    const technicians = JSON.parse(fs.readFileSync(TECHNICIAN_SEED_FILE, 'utf8'));
    this.transaction(() => {
      this.sqlite.prepare('DELETE FROM technicians').run();
      for (const technician of technicians) this.saveTechnician(technician);
    });
    return this.getTechnicians();
  }

  mapAlert(row) {
    return row ? {
      id: row.id,
      userId: row.user_id,
      systemId: row.system_id,
      title: row.title,
      category: row.category,
      date: row.date,
      severity: row.severity,
      explanation: row.explanation,
      suggestedAction: row.suggested_action,
      isRead: Boolean(row.is_read),
      actionRoute: row.action_route,
    } : null;
  }

  getAlertsForUser(userId) {
    return this.sqlite.prepare('SELECT * FROM alerts WHERE user_id = ? ORDER BY date DESC')
      .all(userId).map((row) => this.mapAlert(row));
  }

  updateAlertReadState(userId, id, isRead) {
    const result = this.sqlite.prepare('UPDATE alerts SET is_read = ? WHERE user_id = ? AND id = ?')
      .run(isRead ? 1 : 0, userId, id);
    return result.changes ? this.mapAlert(this.sqlite.prepare('SELECT * FROM alerts WHERE user_id = ? AND id = ?').get(userId, id)) : null;
  }

  markAllAlertsAsRead(userId) {
    this.sqlite.prepare('UPDATE alerts SET is_read = 1 WHERE user_id = ?').run(userId);
    return this.getAlertsForUser(userId);
  }

  getDatabaseOverview() {
    const count = (table) => this.sqlite.prepare(`SELECT COUNT(*) AS count FROM ${table}`).get().count;
    const users = this.sqlite.prepare('SELECT id, name, email, created_at FROM users ORDER BY created_at').all();
    return {
      stats: {
        totalUsers: count('users'),
        totalSolarSystems: count('solar_systems'),
        totalServiceRequests: count('service_requests'),
        registeredEmails: users.map((user) => ({ email: user.email, name: user.name, createdAt: user.created_at })),
      },
      raw: {
        users: users.map((user) => ({ id: user.id, name: user.name, email: user.email, createdAt: user.created_at })),
        systemsCount: count('solar_systems'),
        requestsCount: count('service_requests'),
      },
    };
  }

  resetDatabase() {
    this.transaction(() => {
      this.sqlite.exec(`
        DELETE FROM service_request_status_events;
        DELETE FROM service_requests;
        DELETE FROM solar_systems;
        DELETE FROM verification_codes;
        DELETE FROM users;
      `);
      for (const user of initialSeed.users) this.insertUser(user, true);
      for (const system of initialSeed.solarSystems) this.insertSystem(system);
      for (const request of initialSeed.serviceRequests) this.insertRequest(request);
    });
    return this.getDatabaseOverview();
  }

  close() {
    this.sqlite.close();
  }
}

export const db = new Database();
