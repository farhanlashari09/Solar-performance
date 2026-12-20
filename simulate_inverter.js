const [systemId, webhookKey, mode = 'normal'] = process.argv.slice(2);

if (!systemId || !webhookKey || !['normal', 'drop'].includes(mode)) {
  console.error('Usage: node simulate_inverter.js <systemId> <webhookKey> [normal|drop]');
  process.exit(1);
}

const endpoint = process.env.SOLARCARE_INGEST_URL || 'http://localhost:5000/api/telemetry/ingest';
const telemetry = mode === 'drop'
  ? { acPowerWatts: 1800, dcVoltage: 350, mppt1Watts: 1600, mppt2Watts: 200 }
  : { acPowerWatts: 8200, dcVoltage: 350, mppt1Watts: 4100, mppt2Watts: 4100 };

const sendReading = async () => {
  try {
    const response = await fetch(endpoint, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ systemId, ingestWebhookKey: webhookKey, ...telemetry }),
    });
    const result = await response.json();
    if (!response.ok) {
      console.error(`[${new Date().toISOString()}] Ingest failed (${response.status}): ${result.message || 'Request rejected.'}`);
      return;
    }
    console.log(`[${result.telemetry.lastUpdated}] ${result.telemetry.diagnosticStatus}: ${result.telemetry.acPowerWatts} W · ${result.telemetry.weatherCondition}`);
  } catch (error) {
    console.error(`[${new Date().toISOString()}] Could not reach telemetry endpoint: ${error.message}`);
  }
};

console.log(`Sending ${mode} inverter readings for ${systemId} to ${endpoint} every 5 seconds. Press Ctrl+C to stop.`);
void sendReading();
setInterval(() => { void sendReading(); }, 5000);
