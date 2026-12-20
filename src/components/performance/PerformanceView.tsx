import React from 'react';
import { useQuery } from '@tanstack/react-query';
import {
  CartesianGrid,
  ComposedChart,
  Line,
  Legend,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { useLanguage } from '../../context/LanguageContext';
import { useSolar } from '../../context/SolarContext';
import { StatusBadge } from '../common/StatusBadge';
import { Activity, ArrowRight, Database, MapPin, ShieldAlert, Sun, Zap } from 'lucide-react';
import { translatePortalText } from '../../i18n/portal';
import { solarSystemsApi } from '../../services/api';

interface PerformanceViewProps {
  onNavigateToMaintenance: () => void;
  onNavigateToTechnicians: () => void;
}

const formatEnergy = (value: number): string => value.toLocaleString(undefined, { maximumFractionDigits: 1 });

export const PerformanceView: React.FC<PerformanceViewProps> = ({
  onNavigateToMaintenance,
  onNavigateToTechnicians,
}) => {
  const { t, language } = useLanguage();
  const {
    activeSystem,
    diagnosticResult,
    performanceSnapshot,
    hasMeasuredData,
    hourlyReadings,
    weeklyReadings,
    monthlyReadings,
  } = useSolar();
  const [range, setRange] = React.useState<'24h' | '7d' | '30d'>('7d');
  const historyQuery = useQuery({
    queryKey: ['telemetry-history', activeSystem.id, range],
    enabled: activeSystem.id !== '__empty__',
    queryFn: async () => {
      const response = await solarSystemsApi.getTelemetryHistory(activeSystem.id, range);
      if (!response.success || !Array.isArray(response.readings)) {
        throw new Error(response.message || 'Could not load telemetry history.');
      }
      return response.readings as {
        recordedAt: string;
        acPowerWatts: number;
        irradianceWm2: number | null;
        cloudCoverPct: number | null;
        sampleCount: number;
        weatherUnavailable: boolean;
      }[];
    },
  });
  const history = historyQuery.data || [];
  const telemetry = activeSystem.telemetry;
  const liveTelemetry = activeSystem.liveTelemetry;
  const hasLiveReading = liveTelemetry?.hasReceivedReading !== false;
  const currentLiveTelemetry = hasLiveReading ? liveTelemetry : undefined;
  const lastUpdatedValue = currentLiveTelemetry?.lastUpdated || telemetry?.lastUpdatedAt;
  const lastUpdated = lastUpdatedValue && Number.isFinite(Date.parse(lastUpdatedValue))
    ? new Date(lastUpdatedValue).toLocaleString()
    : translatePortalText(language, 'No live readings received');

  const weeklyMax = Math.max(...weeklyReadings.flatMap((reading) => [reading.actualKwh, reading.expectedKwh]), 1);
  const weeklyPoints = weeklyReadings.map((reading, index) => ({
    x: weeklyReadings.length > 1 ? 64 + (index * 700) / (weeklyReadings.length - 1) : 414,
    actualY: 190 - (reading.actualKwh / weeklyMax) * 150,
    expectedY: 190 - (reading.expectedKwh / weeklyMax) * 150,
  }));
  const actualLine = weeklyPoints.map(({ x, actualY }) => `${x},${actualY}`).join(' ');
  const expectedLine = weeklyPoints.map(({ x, expectedY }) => `${x},${expectedY}`).join(' ');
  const actualArea = weeklyPoints.length
    ? `64,190 ${actualLine} 764,190`
    : '';
  const hourlyMax = Math.max(...hourlyReadings.map((reading) => reading.expectedKwh), 1);

  return (
    <div className="space-y-6 pb-4">
      <header className="relative overflow-hidden rounded-3xl border border-[#e7e2d6] bg-gradient-to-br from-white via-[#fcfbf7] to-[#f7f1df] p-6 shadow-[0_12px_36px_rgba(35,34,29,0.06)] sm:p-8">
        <div className="absolute -right-10 -top-20 h-56 w-56 rounded-full bg-[#f2d77a]/20 blur-3xl" />
        <div className="relative flex flex-col justify-between gap-5 sm:flex-row sm:items-end">
          <div>
            <p className="text-[10px] font-bold uppercase tracking-[0.2em] text-[#a77b1a]">{translatePortalText(language, 'System analytics')}</p>
            <h1 className="mt-2 text-3xl font-semibold tracking-tight text-[#191d1a]">{t.performance.title}</h1>
            <p className="mt-2 flex flex-wrap items-center gap-x-2 gap-y-1 text-sm text-[#707672]">
              <span className="font-semibold text-[#343832]">{activeSystem.name}</span>
              <span aria-hidden="true">·</span>
              <span>{activeSystem.capacityKw} {translatePortalText(language, 'kW installed capacity')}</span>
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <span className="inline-flex items-center gap-2 rounded-full border border-[#e8dfc7] bg-white/80 px-3.5 py-2 text-xs font-medium text-[#55564e]">
              <MapPin className="h-3.5 w-3.5 text-[#b58a2b]" />
              {translatePortalText(language, activeSystem.location || 'Location not set')}
            </span>
            <span className="inline-flex items-center gap-2 rounded-full border border-[#e8dfc7] bg-white/80 px-3.5 py-2 text-xs font-semibold text-[#665323]">
              <span className="h-1.5 w-1.5 rounded-full bg-[#d6a92c]" />
              {translatePortalText(language, hasMeasuredData ? 'Measured readings' : 'No measured data')}
            </span>
          </div>
        </div>
      </header>

      <section className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {[
          { label: 'Current output', value: performanceSnapshot.currentOutputKw, unit: 'kW', icon: Zap, note: 'Power at this moment' },
          { label: "Today's energy", value: performanceSnapshot.todayEnergyKwh, unit: 'kWh', icon: Sun, note: 'Energy generated today' },
          { label: 'Lifetime energy', value: performanceSnapshot.lifetimeEnergyKwh, unit: 'kWh', icon: Activity, note: 'Total system production' },
        ].map(({ label, value, unit, icon: Icon, note }) => (
          <article key={label} className="group relative overflow-hidden rounded-2xl border border-[#e8e5dd] bg-white p-5 shadow-[0_4px_18px_rgba(35,34,29,0.035)] transition duration-200 hover:-translate-y-0.5 hover:border-[#e2d6b7] hover:shadow-[0_12px_26px_rgba(35,34,29,0.08)]">
            <div className="absolute right-0 top-0 h-20 w-20 rounded-bl-full bg-[#fcf7e8] transition-colors group-hover:bg-[#faf0d2]" />
            <div className="relative flex items-start justify-between">
              <div>
                <span className="text-xs font-semibold text-[#707672]">{translatePortalText(language, label)}</span>
                <p className="mt-3 text-3xl font-semibold tracking-tight text-[#20231f]">
                  {value.toLocaleString(undefined, { maximumFractionDigits: 2 })}
                  <span className="ml-2 text-sm font-medium text-[#85867f]">{unit}</span>
                </p>
                <p className="mt-1.5 text-[11px] text-[#989a93]">{translatePortalText(language, note)}</p>
              </div>
              <span className="flex h-10 w-10 items-center justify-center rounded-xl border border-[#f0e5c4] bg-[#fbf4df] text-[#a77b1a]">
                <Icon className="h-[18px] w-[18px]" strokeWidth={1.8} />
              </span>
            </div>
            <p className="relative mt-4 border-t border-[#f0eee8] pt-3 text-[10px] font-medium text-[#a1a198]">
              {translatePortalText(language, hasMeasuredData ? 'Verified monitoring data' : 'No measured readings received')}
            </p>
          </article>
        ))}
      </section>

      <section className="overflow-hidden rounded-2xl border border-[#e8e5dd] bg-white shadow-[0_4px_18px_rgba(35,34,29,0.035)]">
        <div className="flex flex-col justify-between gap-4 border-b border-[#efede7] px-5 py-5 sm:flex-row sm:items-center sm:px-6">
          <div>
            <p className="text-[10px] font-bold uppercase tracking-[0.16em] text-[#a77b1a]">{translatePortalText(language, 'System health')}</p>
            <div className="mt-2 flex flex-wrap items-center gap-3">
              <h2 className="text-lg font-semibold text-[#20231f]">{translatePortalText(language, currentLiveTelemetry?.diagnosticMessage || diagnosticResult.summary)}</h2>
              <StatusBadge status={currentLiveTelemetry?.diagnosticStatus || diagnosticResult.status} />
            </div>
          </div>
          <div className="rounded-xl border border-[#eeece5] bg-[#faf9f6] px-4 py-3 text-xs text-[#707672]">
            <p>{!hasMeasuredData ? translatePortalText(language, 'No measured data') : `${translatePortalText(language, 'Data source:')} ${currentLiveTelemetry ? translatePortalText(language, 'Live Telemetry Webhook') : telemetry?.source || translatePortalText(language, 'Not connected')}`}</p>
            <p className="mt-1.5 text-[11px] text-[#92938c]">{translatePortalText(language, 'Last updated')}: {lastUpdated}</p>
          </div>
        </div>
        <div className="grid gap-5 p-5 sm:grid-cols-2 sm:p-6">
          <div className="rounded-xl border border-[#efede7] bg-[#fcfbf8] p-4">
            <h3 className="flex items-center gap-2 text-xs font-bold text-[#454840]">
              <ShieldAlert className="h-4 w-4 text-[#b58a2b]" strokeWidth={1.8} />
              {translatePortalText(language, 'What is available')}
            </h3>
            <p className="mt-2 text-xs leading-5 text-[#707672]">
              {currentLiveTelemetry
                ? translatePortalText(language, currentLiveTelemetry.diagnosticMessage)
                : !hasMeasuredData
                ? translatePortalText(language, 'Measured production history will appear after the first inverter reading.')
                : `${translatePortalText(language, 'Measured readings from')} ${telemetry?.source || translatePortalText(language, 'the connected monitoring account')} ${translatePortalText(language, 'are available.')}`}
            </p>
          </div>
          <div className="rounded-xl border border-[#efede7] bg-[#fcfbf8] p-4">
            <h3 className="flex items-center gap-2 text-xs font-bold text-[#454840]">
              <Database className="h-4 w-4 text-[#b58a2b]" strokeWidth={1.8} />
              {translatePortalText(language, 'Data details')}
            </h3>
            <p className="mt-2 text-xs leading-5 text-[#707672]">
              {currentLiveTelemetry
                ? `${translatePortalText(language, 'Live AC power')}: ${currentLiveTelemetry.acPowerWatts} W · ${translatePortalText(language, 'Irradiance')}: ${currentLiveTelemetry.irradianceWm2} W/m² · ${translatePortalText(language, 'Cloud cover')}: ${currentLiveTelemetry.cloudCoverPct}%`
                : !hasMeasuredData
                ? translatePortalText(language, 'No measured inverter readings are available yet.')
                : translatePortalText(language, 'Current values come from the monitoring account linked to this system.')}
            </p>
          </div>
        </div>
        <div className="flex flex-wrap gap-3 border-t border-[#efede7] px-5 py-4 sm:px-6">
          <button
            type="button"
            onClick={onNavigateToMaintenance}
            className="inline-flex items-center gap-2 rounded-xl bg-[#20251f] px-4 py-2.5 text-xs font-semibold text-white transition hover:bg-[#343b32]"
          >
            {translatePortalText(language, 'Request maintenance')} <ArrowRight className="h-3.5 w-3.5 text-[#e8b733]" />
          </button>
          <button
            type="button"
            onClick={onNavigateToTechnicians}
            className="inline-flex items-center gap-2 rounded-xl border border-[#e6e3da] bg-white px-4 py-2.5 text-xs font-semibold text-[#53564f] transition hover:border-[#ddcfaa] hover:bg-[#fcfaf4]"
          >
            {translatePortalText(language, 'Find a technician')} <ArrowRight className="h-3.5 w-3.5 text-[#a77b1a]" />
          </button>
        </div>
      </section>

      {currentLiveTelemetry && (
        <section className="grid gap-3 sm:grid-cols-3" aria-label={translatePortalText(language, 'Live inverter readings')}>
          {[
            { label: 'Live AC power', value: `${currentLiveTelemetry.acPowerWatts.toLocaleString()} W` },
            { label: 'Irradiance', value: `${currentLiveTelemetry.irradianceWm2.toLocaleString()} W/m²` },
            { label: 'Cloud cover', value: `${currentLiveTelemetry.cloudCoverPct}%` },
          ].map(({ label, value }) => (
            <article key={label} className="rounded-xl border border-[#e8e5dd] bg-white p-4">
              <p className="text-xs font-semibold text-[#707672]">{translatePortalText(language, label)}</p>
              <p className="mt-2 text-xl font-semibold text-[#20231f]">{value}</p>
            </article>
          ))}
        </section>
      )}

      <section className="overflow-hidden rounded-2xl border border-[#e8e5dd] bg-white shadow-[0_4px_18px_rgba(35,34,29,0.035)]">
        <div className="flex flex-col justify-between gap-4 border-b border-[#efede7] px-5 py-5 sm:flex-row sm:items-center sm:px-6">
          <div>
            <p className="text-[10px] font-bold uppercase tracking-[0.16em] text-[#a77b1a]">{translatePortalText(language, 'Measured telemetry')}</p>
            <h2 className="mt-1 text-base font-semibold text-[#20231f]">{translatePortalText(language, 'Inverter power and solar irradiance')}</h2>
            <p className="mt-1 text-xs text-[#85867f]">{translatePortalText(language, 'Stored inverter readings, grouped by hour or day')}</p>
          </div>
          <div className="flex gap-2" aria-label={translatePortalText(language, 'Select chart date range')}>
            {(['24h', '7d', '30d'] as const).map((value) => (
              <button
                key={value}
                type="button"
                aria-pressed={range === value}
                onClick={() => setRange(value)}
                className={`min-h-10 rounded-lg border px-3 text-xs font-semibold transition-colors ${range === value ? 'border-[#a77b1a] bg-[#fbf4df] text-[#665323]' : 'border-[#e8e5dd] bg-white text-[#707672] hover:bg-[#fcfbf8]'}`}
              >
                {value}
              </button>
            ))}
          </div>
        </div>
        <div className="h-72 px-3 py-5 sm:px-6" aria-busy={historyQuery.isLoading}>
          {historyQuery.isLoading && <p className="p-6 text-sm text-slate-500">{translatePortalText(language, 'Loading telemetry history')}</p>}
          {historyQuery.isError && <p className="p-6 text-sm text-rose-700" role="alert">{historyQuery.error instanceof Error ? historyQuery.error.message : translatePortalText(language, 'Could not load telemetry history')}</p>}
          {!historyQuery.isLoading && !historyQuery.isError && history.length === 0 && (
            <div className="flex h-full flex-col items-center justify-center text-center">
              <p className="text-sm font-semibold text-[#454840]">{translatePortalText(language, 'No measured history yet')}</p>
              <p className="mt-2 max-w-md text-xs leading-5 text-[#85867f]">{translatePortalText(language, 'Once an approved inverter sends readings, actual AC power and weather measurements will appear here. Estimates are not shown as measured data.')}</p>
            </div>
          )}
          {history.length > 0 && (
            <ResponsiveContainer width="100%" height="100%">
              <ComposedChart data={history} margin={{ top: 8, right: 12, bottom: 8, left: 4 }}>
                <CartesianGrid stroke="#eeece6" strokeDasharray="3 5" />
                <XAxis
                  dataKey="recordedAt"
                  tick={{ fontSize: 10, fill: '#777a72' }}
                  tickFormatter={(value: string) => new Date(value).toLocaleString(language === 'ur' ? 'ur-PK' : undefined, range === '24h'
                    ? { hour: '2-digit', minute: '2-digit' }
                    : { month: 'short', day: 'numeric' })}
                  minTickGap={24}
                />
                <YAxis yAxisId="power" tick={{ fontSize: 10, fill: '#777a72' }} label={{ value: 'AC Power (W)', angle: -90, position: 'insideLeft', fontSize: 10 }} />
                <YAxis yAxisId="irradiance" orientation="right" tick={{ fontSize: 10, fill: '#777a72' }} label={{ value: 'Irradiance (W/m²)', angle: 90, position: 'insideRight', fontSize: 10 }} />
                <Tooltip
                  labelFormatter={(value) => new Date(String(value)).toLocaleString()}
                  formatter={(value, name) => [`${Number(value).toFixed(1)} ${name === 'acPowerWatts' ? 'W' : 'W/m²'}`, name === 'acPowerWatts' ? 'AC power' : 'Irradiance']}
                />
                <Legend formatter={(value) => value === 'acPowerWatts' ? 'AC power' : 'Irradiance'} />
                <Line yAxisId="power" type="monotone" dataKey="acPowerWatts" name="acPowerWatts" stroke="#d4a62b" strokeWidth={2.5} dot={false} activeDot={{ r: 5 }} connectNulls />
                <Line yAxisId="irradiance" type="monotone" dataKey="irradianceWm2" name="irradianceWm2" stroke="#43816d" strokeWidth={2} dot={false} activeDot={{ r: 4 }} connectNulls />
              </ComposedChart>
            </ResponsiveContainer>
          )}
        </div>
      </section>

      {weeklyReadings.length > 0 && (
        <section className="overflow-hidden rounded-2xl border border-[#e8e5dd] bg-white shadow-[0_4px_18px_rgba(35,34,29,0.035)]">
          <div className="flex flex-wrap items-center justify-between gap-3 px-5 pt-5 sm:px-6 sm:pt-6">
            <div>
              <p className="text-[10px] font-bold uppercase tracking-[0.16em] text-[#a77b1a]">{translatePortalText(language, 'Energy trends')}</p>
              <h2 className="mt-1 text-base font-semibold text-[#20231f]">{translatePortalText(language, 'Weekly production')}</h2>
              <p className="mt-1 text-xs text-[#85867f]">{translatePortalText(language, 'Daily energy generated by this system')}</p>
            </div>
            <div className="flex items-center gap-4 text-[10px] font-medium text-[#777a72]">
              <span className="inline-flex items-center gap-1.5"><i className="h-2 w-2 rounded-full bg-[#d9ae38]" /> {translatePortalText(language, hasMeasuredData ? 'Actual' : 'No measured data')}</span>
              <span className="inline-flex items-center gap-1.5"><i className="h-2 w-2 rounded-full bg-[#d8d6cf]" /> {translatePortalText(language, 'Expected')}</span>
            </div>
          </div>
          {!hasMeasuredData && <p className="mx-5 mt-3 w-fit rounded-full bg-[#fbf4df] px-2.5 py-1 text-[10px] font-semibold text-[#886918] sm:mx-6">{translatePortalText(language, 'No measured data')}</p>}
          <div className="px-3 pb-3 pt-4 sm:px-6">
            <div className="overflow-x-auto">
              <svg viewBox="0 0 800 238" role="img" aria-label={translatePortalText(language, 'Weekly solar production chart')} className="min-w-[620px] w-full">
                <defs>
                  <linearGradient id="weekly-production-fill" x1="0" x2="0" y1="0" y2="1">
                    <stop offset="0%" stopColor="#e8b733" stopOpacity=".28" />
                    <stop offset="100%" stopColor="#e8b733" stopOpacity=".015" />
                  </linearGradient>
                </defs>
                {[40, 90, 140, 190].map((y) => (
                  <line key={y} x1="64" x2="764" y1={y} y2={y} stroke="#eeece6" strokeDasharray="3 5" />
                ))}
                {[0, 1, 2, 3].map((index) => (
                  <text key={index} x="54" y={194 - index * 50} textAnchor="end" className="fill-[#999a92] text-[10px]">
                    {formatEnergy((weeklyMax * index) / 3)}
                  </text>
                ))}
                {weeklyPoints.length > 1 && <polygon points={actualArea} fill="url(#weekly-production-fill)" />}
                {weeklyPoints.length > 1 && <polyline points={expectedLine} fill="none" stroke="#d8d6cf" strokeWidth="2" strokeDasharray="5 6" strokeLinecap="round" strokeLinejoin="round" />}
                {weeklyPoints.length > 1 && <polyline points={actualLine} fill="none" stroke="#d4a62b" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" />}
                {weeklyPoints.map((point, index) => (
                  <g key={weeklyReadings[index].date}>
                    <circle cx={point.x} cy={point.actualY} r="5" fill="#fff" stroke="#d4a62b" strokeWidth="3">
                      <title>{`${weeklyReadings[index].actualKwh.toFixed(1)} kWh`}</title>
                    </circle>
                    <text x={point.x} y="222" textAnchor="middle" className="fill-[#777a72] text-[10px]">
                      {new Date(`${weeklyReadings[index].date}T12:00:00`).toLocaleDateString(language === 'ur' ? 'ur-PK' : undefined, { weekday: 'short' })}
                    </text>
                  </g>
                ))}
              </svg>
            </div>
          </div>
        </section>
      )}

      <div className="grid gap-6 xl:grid-cols-2">
        {monthlyReadings.length > 0 && (
          <section className="rounded-2xl border border-[#e8e5dd] bg-white p-5 shadow-[0_4px_18px_rgba(35,34,29,0.035)] sm:p-6">
            <div className="flex items-start justify-between gap-3">
              <div>
                <p className="text-[10px] font-bold uppercase tracking-[0.16em] text-[#a77b1a]">{translatePortalText(language, 'Long-term view')}</p>
                <h2 className="mt-1 text-base font-semibold text-[#20231f]">{translatePortalText(language, 'Monthly production')}</h2>
                <p className="mt-1 text-xs text-[#85867f]">{translatePortalText(language, 'Energy generated compared with expected')}</p>
              </div>
              <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-[#fbf4df] text-[#a77b1a]">
                <Activity className="h-4 w-4" />
              </span>
            </div>
            <div className="mt-6 space-y-4">
              {monthlyReadings.map((reading) => {
                const progress = Math.min(100, (reading.actualKwh / Math.max(reading.expectedKwh, 1)) * 100);
                return (
                  <div key={reading.period} className="grid grid-cols-[4.25rem_1fr_auto] items-center gap-x-3 gap-y-2">
                    <span className="text-[11px] font-semibold text-[#686b63]">{reading.period}</span>
                    <div className="h-2 overflow-hidden rounded-full bg-[#f0eee8]" role="progressbar" aria-label={`${reading.period} ${translatePortalText(language, 'production')}`} aria-valuenow={Math.round(progress)} aria-valuemin={0} aria-valuemax={100}>
                      <div className="h-full rounded-full bg-gradient-to-r from-[#e7c652] to-[#d4a62b]" style={{ width: `${progress}%` }} />
                    </div>
                    <span className="text-right text-[11px] font-semibold tabular-nums text-[#343832]">{formatEnergy(reading.actualKwh)} <span className="font-normal text-[#999a92]">kWh</span></span>
                    <span className="col-start-2 text-[10px] text-[#9a9b94]">{reading.performanceRatio}% {translatePortalText(language, 'of expected')}</span>
                  </div>
                );
              })}
            </div>
          </section>
        )}

        {hourlyReadings.length > 0 && (
          <section className="rounded-2xl border border-[#e8e5dd] bg-white p-5 shadow-[0_4px_18px_rgba(35,34,29,0.035)] sm:p-6">
            <div className="flex items-start justify-between gap-3">
              <div>
                <p className="text-[10px] font-bold uppercase tracking-[0.16em] text-[#a77b1a]">{translatePortalText(language, 'Daily detail')}</p>
                <h2 className="mt-1 text-base font-semibold text-[#20231f]">{translatePortalText(language, "Today's output curve")}</h2>
                <p className="mt-1 text-xs text-[#85867f]">{translatePortalText(language, 'Hourly system profile · kWh')}</p>
              </div>
              <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-[#fbf4df] text-[#a77b1a]">
                <Sun className="h-4 w-4" />
              </span>
            </div>
            <div className="mt-6 flex h-40 items-end gap-1.5 sm:gap-2">
              {hourlyReadings.map((reading) => {
                const height = Math.max(2, (reading.actualKwh / hourlyMax) * 100);
                return (
                  <div key={reading.hour} className="group flex h-full min-w-0 flex-1 flex-col items-center justify-end gap-2">
                    <div className="flex h-32 w-full items-end rounded-t-md bg-[#f5f3ed]">
                      <div
                        className="w-full rounded-t-md bg-gradient-to-t from-[#d4a62b] to-[#f0d777] transition-[height] duration-300 group-hover:from-[#bd8f1b] group-hover:to-[#e8b733]"
                        style={{ height: `${height}%` }}
                        title={`${reading.actualKwh.toFixed(2)} kWh at ${reading.hour}`}
                      />
                    </div>
                    <span className="text-[9px] tabular-nums text-[#85867f]">{reading.hour.slice(0, 2)}</span>
                  </div>
                );
              })}
            </div>
          </section>
        )}
      </div>
    </div>
  );
};
