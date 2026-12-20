const WEATHER_CACHE_TTL_MS = 10 * 60 * 1000;
const weatherCache = new Map();

export class WeatherServiceError extends Error {
  constructor(message) {
    super(message);
    this.name = 'WeatherServiceError';
  }
}

const coordinateKey = (latitude, longitude) => `${Number(latitude).toFixed(4)},${Number(longitude).toFixed(4)}`;

const describeWeather = (code, cloudCover) => {
  if (code === 0) return 'Clear';
  if ([1, 2].includes(code)) return 'Partly cloudy';
  if (code === 3 || cloudCover > 75) return 'Cloudy';
  if ([45, 48].includes(code)) return 'Fog';
  if (code >= 51 && code <= 67) return 'Rain';
  if (code >= 71 && code <= 77) return 'Snow';
  if (code >= 80 && code <= 82) return 'Rain showers';
  if (code >= 95) return 'Thunderstorm';
  return 'Unknown';
};

export const clearWeatherCache = () => weatherCache.clear();

export async function getCurrentWeather(latitude, longitude) {
  const key = coordinateKey(latitude, longitude);
  const cached = weatherCache.get(key);
  if (cached && Date.now() - cached.cachedAt < WEATHER_CACHE_TTL_MS) return cached.weather;

  const url = new URL('https://api.open-meteo.com/v1/forecast');
  url.searchParams.set('latitude', String(latitude));
  url.searchParams.set('longitude', String(longitude));
  url.searchParams.set('current', 'shortwave_radiation,cloud_cover,weather_code');

  let response;
  try {
    response = await fetch(url, { signal: AbortSignal.timeout(8000) });
  } catch {
    throw new WeatherServiceError('Weather data is temporarily unavailable.');
  }
  if (!response.ok) throw new WeatherServiceError('Weather data is temporarily unavailable.');

  let payload;
  try {
    payload = await response.json();
  } catch {
    throw new WeatherServiceError('Weather service returned invalid data.');
  }
  const current = payload?.current;
  const irradianceWm2 = Number(current?.shortwave_radiation);
  const cloudCoverPct = Number(current?.cloud_cover);
  const weatherCode = Number(current?.weather_code);
  if (!Number.isFinite(irradianceWm2) || irradianceWm2 < 0
    || !Number.isFinite(cloudCoverPct) || cloudCoverPct < 0 || cloudCoverPct > 100
    || !Number.isFinite(weatherCode)) {
    throw new WeatherServiceError('Weather service returned incomplete data.');
  }

  const weather = {
    irradianceWm2,
    cloudCoverPct,
    weatherCondition: describeWeather(weatherCode, cloudCoverPct),
  };
  weatherCache.set(key, { weather, cachedAt: Date.now() });
  return weather;
}

export async function evaluateSystemHealth(system, incomingTelemetry) {
  const weather = await getCurrentWeather(system.latitude, system.longitude);
  const { irradianceWm2, cloudCoverPct, weatherCondition } = weather;
  const expectedWatts = Number(system.capacityKw) * irradianceWm2 * 0.8;
  let diagnosticStatus = 'Normal';
  let diagnosticMessage = 'System operating at expected efficiency for current weather conditions.';

  if (irradianceWm2 < 25) {
    diagnosticStatus = 'Standby';
    diagnosticMessage = 'Nighttime or low-light standby mode.';
  } else if (incomingTelemetry.acPowerWatts < expectedWatts * 0.75) {
    if (cloudCoverPct > 40 || irradianceWm2 < 300) {
      diagnosticStatus = 'Weather Limited';
      diagnosticMessage = 'Output drop caused by cloud cover or low solar irradiance. No hardware action needed.';
    } else {
      diagnosticStatus = 'Hardware Fault';
      const mpptImbalance = Math.abs(incomingTelemetry.mppt1Watts - incomingTelemetry.mppt2Watts) > expectedWatts * 0.2;
      const inverterTrip = incomingTelemetry.dcVoltage > 200 && incomingTelemetry.acPowerWatts === 0;
      diagnosticMessage = mpptImbalance
        ? 'Clear sky detected, but MPPT strings are imbalanced. Check string shading, wiring, or dust soiling.'
        : inverterTrip
          ? 'Clear sky detected with DC voltage present but no AC output. Check for an inverter or grid trip.'
          : 'Clear sky detected, but generation is below 75%. Check MPPT string shading, dust soiling, or grid trip.';
    }
  }

  return {
    ...incomingTelemetry,
    ...weather,
    diagnosticStatus,
    diagnosticMessage,
  };
}
