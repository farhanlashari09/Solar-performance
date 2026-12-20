import { randomBytes, timingSafeEqual } from 'node:crypto';
import { evaluateSystemHealth, WeatherServiceError } from './weatherDiagnostics.js';

const INVERTER_BRANDS = ['Huawei', 'Inverex', 'Growatt', 'Sungrow', 'Solis', 'Knox', 'GoodWe', 'Fronius'];
const CITIES = ['Lahore', 'Islamabad', 'Karachi', 'Faisalabad', 'Multan'];
const CONNECTION_METHODS = ['Cloud API Token', 'Live Telemetry Webhook'];
const CITY_COORDINATES = {
  Lahore: { latitude: 31.4697, longitude: 74.4428 },
  Islamabad: { latitude: 33.6844, longitude: 73.0479 },
  Karachi: { latitude: 24.8607, longitude: 67.0011 },
  Faisalabad: { latitude: 31.4504, longitude: 73.135 },
  Multan: { latitude: 30.1575, longitude: 71.5249 },
};

export function registerInverterRoutes(app, { db, requireAuth, requireAdmin, canAccessSystem }) {
  app.get('/api/systems/:id/telemetry/current', requireAuth, (req, res) => {
    const system = db.getSolarSystem(req.params.id);
    if (!system || !canAccessSystem(req.user, system)) {
      return res.status(404).json({ success: false, message: 'Solar system not found.' });
    }
    res.json({ success: true, telemetry: system.liveTelemetry || null });
  });

  app.get('/api/systems/:id/telemetry', requireAuth, (req, res) => {
    const system = db.getSolarSystem(req.params.id);
    if (!system || !canAccessSystem(req.user, system)) {
      return res.status(404).json({ success: false, message: 'Solar system not found.' });
    }
    const range = req.query.range || '7d';
    if (!['24h', '7d', '30d'].includes(range)) {
      return res.status(400).json({ success: false, message: 'Range must be 24h, 7d, or 30d.' });
    }
    res.json({ success: true, range, readings: db.getTelemetryHistory(system.id, range) });
  });

  app.patch('/api/systems/:id/request-connection', requireAuth, (req, res) => {
    const system = db.getSolarSystem(req.params.id);
    if (!system || !canAccessSystem(req.user, system)) {
      return res.status(404).json({ success: false, message: 'Solar system not found.' });
    }
    if (system.connectionStatus === 'pending_approval' || system.connectionStatus === 'connected') {
      return res.status(409).json({ success: false, message: 'This system already has a pending or active connection.' });
    }

    const { inverterBrand, inverterSerial, connectionMethod, apiKeyOrToken, city } = req.body;
    const cityCoordinates = typeof city === 'string' ? CITY_COORDINATES[city] : undefined;
    const latitude = req.body.latitude === undefined
      ? (cityCoordinates?.latitude ?? (Number.isFinite(Number(system.latitude)) ? Number(system.latitude) : 31.4697))
      : Number(req.body.latitude);
    const longitude = req.body.longitude === undefined
      ? (cityCoordinates?.longitude ?? (Number.isFinite(Number(system.longitude)) ? Number(system.longitude) : 74.4428))
      : Number(req.body.longitude);
    if (!INVERTER_BRANDS.includes(inverterBrand)
      || typeof inverterSerial !== 'string' || !inverterSerial.trim() || inverterSerial.length > 120
      || !CONNECTION_METHODS.includes(connectionMethod)
      || typeof apiKeyOrToken !== 'string' || !apiKeyOrToken.trim() || apiKeyOrToken.length > 4096
      || (city !== undefined && !CITIES.includes(city))
      || !Number.isFinite(latitude) || latitude < -90 || latitude > 90
      || !Number.isFinite(longitude) || longitude < -180 || longitude > 180) {
      return res.status(400).json({ success: false, message: 'Provide a supported inverter, serial number, connection method, token, and valid coordinates.' });
    }

    const updated = db.updateSolarSystem(system.id, {
      inverterBrand,
      inverterSerial: inverterSerial.trim(),
      connectionMethod,
      apiKeyOrToken: apiKeyOrToken.trim(),
      location: city || system.location,
      latitude,
      longitude,
      connectionStatus: 'pending_approval',
      adminRejectionReason: '',
      ingestWebhookKey: '',
      liveTelemetry: null,
      monitoringStatus: 'unconfigured',
    });
    const safeSystem = { ...updated };
    delete safeSystem.apiKeyOrToken;
    res.json({ success: true, system: safeSystem });
  });

  app.get('/api/admin/systems/pending', requireAuth, requireAdmin, (req, res) => {
    const systems = db.getAllSolarSystemsWithOwners()
      .filter((system) => system.connectionStatus === 'pending_approval');
    res.json({ success: true, systems });
  });

  app.patch('/api/admin/systems/:id/review', requireAuth, requireAdmin, (req, res) => {
    const system = db.getSolarSystem(req.params.id);
    if (!system) return res.status(404).json({ success: false, message: 'Solar system not found.' });
    if (system.connectionStatus !== 'pending_approval') {
      return res.status(409).json({ success: false, message: 'Only pending connection requests can be reviewed.' });
    }

    const { action, rejectionReason } = req.body;
    if (action === 'approve') {
      let ingestWebhookKey;
      do {
        ingestWebhookKey = `sc_live_${randomBytes(8).toString('hex')}`;
      } while (db.getAllSolarSystemsWithOwners().some((entry) => entry.ingestWebhookKey === ingestWebhookKey));

      const liveTelemetry = {
        hasReceivedReading: false,
        acPowerWatts: 0,
        dcVoltage: 0,
        mppt1Watts: 0,
        mppt2Watts: 0,
        irradianceWm2: 0,
        cloudCoverPct: 0,
        weatherCondition: 'Awaiting first reading',
        diagnosticStatus: 'Standby',
        diagnosticMessage: 'Waiting for the first inverter telemetry reading.',
        lastUpdated: new Date().toISOString(),
      };
      const updated = db.updateSolarSystem(system.id, {
        connectionStatus: 'connected',
        monitoringStatus: 'connected',
        adminRejectionReason: '',
        ingestWebhookKey,
        liveTelemetry,
      });
      return res.json({ success: true, system: updated });
    }
    if (action === 'reject') {
      if (typeof rejectionReason !== 'string' || !rejectionReason.trim() || rejectionReason.length > 1000) {
        return res.status(400).json({ success: false, message: 'A rejection reason of up to 1,000 characters is required.' });
      }
      const updated = db.updateSolarSystem(system.id, {
        connectionStatus: 'rejected',
        monitoringStatus: 'unlinked',
        adminRejectionReason: rejectionReason.trim(),
        ingestWebhookKey: '',
      });
      return res.json({ success: true, system: updated });
    }
    return res.status(400).json({ success: false, message: "Action must be 'approve' or 'reject'." });
  });

  app.post('/api/telemetry/ingest', async (req, res) => {
    const { systemId, ingestWebhookKey, acPowerWatts, dcVoltage, mppt1Watts, mppt2Watts } = req.body;
    if (typeof systemId !== 'string' || typeof ingestWebhookKey !== 'string') {
      return res.status(400).json({ success: false, message: 'System ID and webhook key are required.' });
    }
    const system = db.getSolarSystem(systemId);
    const storedKey = system?.ingestWebhookKey;
    const provided = Buffer.from(ingestWebhookKey);
    const expected = typeof storedKey === 'string' ? Buffer.from(storedKey) : Buffer.alloc(0);
    if (!system || system.connectionStatus !== 'connected' || !storedKey
      || provided.length !== expected.length || !timingSafeEqual(provided, expected)) {
      return res.status(403).json({ success: false, message: 'System is not connected or the webhook key is invalid.' });
    }

    const telemetry = { acPowerWatts, dcVoltage, mppt1Watts, mppt2Watts };
    if (Object.values(telemetry).some((value) => !Number.isFinite(value) || value < 0)) {
      return res.status(400).json({ success: false, message: 'Telemetry values must be finite, non-negative numbers.' });
    }

    const receivedAt = new Date().toISOString();
    const readingId = db.insertTelemetryReading(system.id, {
      ...telemetry,
      diagnosticStatus: 'Weather Unavailable',
      diagnosticMessage: 'Inverter reading saved; weather diagnostics are pending or unavailable.',
    }, receivedAt, true);
    const savedWithoutWeather = {
      ...telemetry,
      hasReceivedReading: true,
      irradianceWm2: 0,
      cloudCoverPct: 0,
      weatherCondition: 'Weather unavailable',
      diagnosticStatus: 'Weather Unavailable',
      diagnosticMessage: 'Inverter reading saved, but weather data is temporarily unavailable.',
      weatherUnavailable: true,
      lastUpdated: receivedAt,
    };
    db.updateSolarSystem(system.id, { liveTelemetry: savedWithoutWeather, monitoringStatus: 'connected' });

    try {
      const evaluated = await evaluateSystemHealth(system, telemetry);
      const liveTelemetry = { ...evaluated, hasReceivedReading: true, weatherUnavailable: false, lastUpdated: receivedAt };
      db.updateTelemetryReading(readingId, liveTelemetry, false);
      db.updateSolarSystem(system.id, { liveTelemetry, monitoringStatus: 'connected' });
      return res.json({ success: true, telemetry: liveTelemetry });
    } catch (error) {
      if (error instanceof WeatherServiceError) {
        db.updateTelemetryReading(readingId, savedWithoutWeather, true);
        return res.json({ success: true, telemetry: savedWithoutWeather });
      }
      console.error('Telemetry evaluation failed after persisting the inverter reading:', error);
      return res.status(500).json({
        success: false,
        readingPersisted: true,
        message: 'Inverter reading was saved, but diagnostics could not be completed.',
      });
    }
  });
}
