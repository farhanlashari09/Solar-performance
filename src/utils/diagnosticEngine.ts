import { DiagnosticResult, SolarSystem, DailyProduction } from '../types';

export function evaluateSystemPerformance(system: SolarSystem, dailyData: DailyProduction[]): DiagnosticResult {
  const telemetryIsLive = Boolean(
    system.telemetry
    && system.telemetry.source === 'Huawei FusionSolar'
    && Number.isFinite(Date.parse(system.telemetry.lastUpdatedAt))
    && [system.telemetry.activePowerKw, system.telemetry.dailyEnergyKwh, system.telemetry.totalEnergyKwh]
      .some((value) => typeof value === 'number' && Number.isFinite(value))
  );
  const hasDatedHistory = dailyData.length > 0;
  const hasEstimatedHistory = hasDatedHistory && dailyData.every((reading) => reading.isEstimated);

  if (!telemetryIsLive && hasEstimatedHistory) {
    return {
      status: 'Insufficient Data',
      performancePct: null,
      deviationPct: null,
      summary: 'Estimated performance profile is available.',
      reasons: ['Production estimates are based on system capacity and typical solar conditions.'],
      recommendations: ['Connect supported inverter monitoring to replace estimates with measured readings.'],
      confidence: 'Inconclusive',
      dataSourceNote: 'Estimated from system capacity and typical solar conditions.',
    };
  }

  if (!telemetryIsLive || !hasDatedHistory) {
    return {
      status: 'Insufficient Data',
      performancePct: null,
      deviationPct: null,
      summary: telemetryIsLive
        ? 'Live readings are available; production history is not available yet.'
        : 'No live readings have been received.',
      reasons: [
        telemetryIsLive
          ? `Current readings were received from ${system.telemetry?.source}.`
          : 'System setup details are available; measured production has not been received.',
        'Performance diagnostics require dated production history, which has not been received.',
      ],
      recommendations: telemetryIsLive
        ? ['Dated production history is required before performance diagnostics can be calculated.']
        : ['Connect an authorized monitoring account to receive live system readings.'],
      confidence: 'Inconclusive',
      dataSourceNote: telemetryIsLive
        ? `${system.telemetry?.source} snapshot · last updated ${system.telemetry?.lastUpdatedAt}`
        : 'No external API readings are used.',
    };
  }

  return {
    status: 'Insufficient Data',
    performancePct: null,
    deviationPct: null,
    summary: 'Historical diagnostics are not available.',
    reasons: ['No supported dated production series is available to compare against a baseline.'],
    recommendations: ['Use saved system readings only; do not infer system health from incomplete data.'],
    confidence: 'Inconclusive',
    dataSourceNote: 'Dated production history is not configured.',
  };
}
