import test from 'node:test';
import assert from 'node:assert/strict';
import {
  clearWeatherCache,
  evaluateSystemHealth,
  getCurrentWeather,
} from '../weatherDiagnostics.js';

const system = { latitude: 31.4697, longitude: 74.4428, capacityKw: 10 };
const payload = { acPowerWatts: 8200, dcVoltage: 350, mppt1Watts: 4100, mppt2Watts: 4100 };

const withWeather = async (t, current, action) => {
  clearWeatherCache();
  const originalFetch = globalThis.fetch;
  globalThis.fetch = async () => ({
    ok: true,
    json: async () => ({ current }),
  });
  t.after(() => {
    globalThis.fetch = originalFetch;
    clearWeatherCache();
  });
  return action();
};

test('caches weather by coordinate pair for repeated diagnostics', async (t) => {
  let requests = 0;
  clearWeatherCache();
  const originalFetch = globalThis.fetch;
  globalThis.fetch = async () => {
    requests += 1;
    return { ok: true, json: async () => ({ current: { shortwave_radiation: 500, cloud_cover: 10, weather_code: 0 } }) };
  };
  t.after(() => {
    globalThis.fetch = originalFetch;
    clearWeatherCache();
  });

  await getCurrentWeather(system.latitude, system.longitude);
  await getCurrentWeather(system.latitude, system.longitude);
  assert.equal(requests, 1);
});

test('classifies low irradiance as standby before output checks', async (t) => {
  const evaluated = await withWeather(t, {
    shortwave_radiation: 10,
    cloud_cover: 0,
    weather_code: 0,
  }, () => evaluateSystemHealth(system, { ...payload, acPowerWatts: 0 }));
  assert.equal(evaluated.diagnosticStatus, 'Standby');
});

test('classifies cloud or low irradiance output drops as weather limited', async (t) => {
  const evaluated = await withWeather(t, {
    shortwave_radiation: 250,
    cloud_cover: 20,
    weather_code: 1,
  }, () => evaluateSystemHealth(system, { ...payload, acPowerWatts: 1000 }));
  assert.equal(evaluated.diagnosticStatus, 'Weather Limited');
  assert.match(evaluated.diagnosticMessage, /No hardware action needed/);
});

test('checks MPPT imbalance for a low-output clear-sky hardware fault', async (t) => {
  const evaluated = await withWeather(t, {
    shortwave_radiation: 800,
    cloud_cover: 10,
    weather_code: 0,
  }, () => evaluateSystemHealth(system, {
    ...payload,
    acPowerWatts: 1000,
    mppt1Watts: 1600,
    mppt2Watts: 200,
  }));
  assert.equal(evaluated.diagnosticStatus, 'Hardware Fault');
  assert.match(evaluated.diagnosticMessage, /MPPT strings are imbalanced/);
});

test('returns normal status when output meets the weather-adjusted threshold', async (t) => {
  const evaluated = await withWeather(t, {
    shortwave_radiation: 1000,
    cloud_cover: 10,
    weather_code: 0,
  }, () => evaluateSystemHealth(system, payload));
  assert.equal(evaluated.diagnosticStatus, 'Normal');
});
