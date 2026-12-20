import React, { useState } from 'react';
import { useLanguage } from '../../context/LanguageContext';
import { useSolar } from '../../context/SolarContext';
import { useMaintenance } from '../../context/MaintenanceContext';
import { useAuth } from '../../context/AuthContext';
import { StatusBadge } from '../common/StatusBadge';
import { SystemWeatherCard } from '../weather/SystemWeatherCard';
import { translatePortalText } from '../../i18n/portal';
import {
  Activity,
  AlertTriangle,
  ArrowRight,
  CloudSun,
  MapPin,
  RefreshCw,
  ShieldCheck,
  Sun,
  Wrench,
  Zap,
} from 'lucide-react';

interface DashboardViewProps {
  onNavigate: (route: string) => void;
  onNavigateToTechnicians: (inverterBrand: string) => void;
  onOpenAssistant: () => void;
  onOpenNewServiceRequest: () => void;
}

export const DashboardView: React.FC<DashboardViewProps> = ({
  onNavigate,
  onNavigateToTechnicians,
  onOpenAssistant,
  onOpenNewServiceRequest,
}) => {
  const { t, isRtl, language } = useLanguage();
  const {
    activeSystem,
    diagnosticResult,
    alerts,
    refreshMonitoring,
    performanceSnapshot,
    hasMeasuredData,
    weeklyReadings,
    telemetrySyncError,
  } = useSolar();
  const { serviceRequests } = useMaintenance();
  const { currentUser } = useAuth();
  const [isRefreshing, setIsRefreshing] = useState(false);
  const [refreshMessage, setRefreshMessage] = useState('');
  const telemetry = activeSystem.telemetry;
  const liveTelemetry = activeSystem.liveTelemetry;
  const hasLiveReading = liveTelemetry?.hasReceivedReading !== false;
  const recentAlerts = alerts.filter((alert) => alert.systemId === activeSystem.id).slice(0, 2);
  const recentMaintenance = serviceRequests.filter((request) => request.systemId === activeSystem.id).slice(0, 2);
  const status = activeSystem.monitoringStatus || (activeSystem.connectionStatus === 'connected' ? 'connected' : 'unlinked');
  const statusText = translatePortalText(language, !hasMeasuredData
    ? 'No measured data'
    : ({ connected: 'Connected', unlinked: 'Not connected', unconfigured: 'Not connected', error: 'Unavailable' }[status]));
  const lastUpdatedValue = liveTelemetry?.hasReceivedReading === false ? undefined : liveTelemetry?.lastUpdated || telemetry?.lastUpdatedAt;
  const lastUpdated = lastUpdatedValue && Number.isFinite(Date.parse(lastUpdatedValue))
    ? new Date(lastUpdatedValue).toLocaleString()
    : translatePortalText(language, 'No measured readings received');
  const maxDailyProduction = Math.max(...weeklyReadings.map((reading) => reading.expectedKwh), 1);
  const liveDiagnosticStyle = liveTelemetry?.diagnosticStatus === 'Hardware Fault'
    ? 'border-rose-200 bg-rose-50 text-rose-900'
    : liveTelemetry?.diagnosticStatus === 'Weather Limited'
      ? 'border-amber-200 bg-amber-50 text-amber-950'
      : liveTelemetry?.diagnosticStatus === 'Normal'
        ? 'border-emerald-200 bg-emerald-50 text-emerald-950'
        : 'border-slate-200 bg-slate-50 text-slate-800';

  const handleRefresh = async () => {
    setIsRefreshing(true);
    setRefreshMessage('');
    try {
      const message = await refreshMonitoring();
      setRefreshMessage(message || translatePortalText(language, 'Live readings updated.'));
    } finally {
      setIsRefreshing(false);
    }
  };

  return (
    <div className="space-y-6">
      <section className="relative overflow-hidden rounded-2xl bg-gradient-to-br from-[#163c31] via-[#1f5946] to-[#285f49] p-6 text-white shadow-lg sm:p-8">
        <div className="relative z-10 flex flex-col justify-between gap-6 lg:flex-row lg:items-center">
          <div className="max-w-2xl space-y-3">
            <div className="inline-flex items-center gap-2 rounded-full border border-white/15 bg-white/10 px-3 py-1 text-xs font-semibold text-emerald-100">
              <Activity className="h-3.5 w-3.5" />
              {statusText}
            </div>
            <div>
              <h1 className="text-2xl font-bold tracking-tight sm:text-3xl">
                {t.dashboard.welcome}, {currentUser?.name || 'Homeowner'}
              </h1>
              <p className="mt-2 text-sm text-white/75">
                {activeSystem.name} · {activeSystem.capacityKw} kW · {activeSystem.inverterBrand || 'Inverter not specified'}
              </p>
              <p className="mt-1 flex items-center gap-1.5 text-xs text-white/65">
                <MapPin className="h-3.5 w-3.5" />
                {translatePortalText(language, activeSystem.location || 'Location not set')}
              </p>
            </div>
          </div>
          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              onClick={handleRefresh}
              disabled={isRefreshing}
              className="inline-flex items-center gap-2 rounded-xl border border-white/20 bg-white/10 px-4 py-2.5 text-xs font-semibold text-white transition hover:bg-white/20 disabled:cursor-not-allowed disabled:opacity-50"
            >
              <RefreshCw className={`h-4 w-4 ${isRefreshing ? 'animate-spin' : ''}`} />
              {translatePortalText(language, 'Refresh profile')}
            </button>
            <button
              type="button"
              onClick={onOpenNewServiceRequest}
              className="inline-flex items-center gap-2 rounded-xl bg-[#e5b548] px-4 py-2.5 text-xs font-bold text-[#20372c] transition hover:bg-[#f1c764]"
            >
              <Wrench className="h-4 w-4" />
              {t.dashboard.actionRequestMaint}
            </button>
            <button
              type="button"
              onClick={onOpenAssistant}
              className="inline-flex items-center gap-2 rounded-xl border border-white/20 bg-white/10 px-4 py-2.5 text-xs font-semibold text-white transition hover:bg-white/20"
            >
              <ShieldCheck className="h-4 w-4" />
              {t.dashboard.actionAskAssistant}
            </button>
          </div>
        </div>
      </section>

      {activeSystem.connectionStatus === 'connected' && liveTelemetry && hasLiveReading && (
        <section className="space-y-4" aria-labelledby="live-diagnostics-title">
          <div className="grid gap-3 sm:grid-cols-3">
            {[
              { label: 'Live AC power', value: `${liveTelemetry.acPowerWatts.toLocaleString()} W` },
              { label: 'Irradiance', value: `${liveTelemetry.irradianceWm2.toLocaleString()} W/m²` },
              { label: 'Cloud cover', value: `${liveTelemetry.cloudCoverPct}%` },
            ].map(({ label, value }) => (
              <article key={label} className="rounded-xl border border-slate-200 bg-white p-4">
                <p className="text-xs font-semibold text-slate-500">{translatePortalText(language, label)}</p>
                <p className="mt-2 text-xl font-bold text-slate-900">{value}</p>
              </article>
            ))}
          </div>
          <article className={`rounded-2xl border p-5 ${liveDiagnosticStyle}`} aria-live="polite">
            <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-start">
              <div>
                <h2 id="live-diagnostics-title" className="flex items-center gap-2 text-base font-bold">
                  <CloudSun className="h-5 w-5" />
                  {translatePortalText(language, 'AI Weather & Health Diagnostic')} · {translatePortalText(language, liveTelemetry.diagnosticStatus)}
                </h2>
                <p className="mt-2 text-sm leading-6">{translatePortalText(language, liveTelemetry.diagnosticMessage)}</p>
                {(liveTelemetry.diagnosticStatus === 'Weather Limited' || liveTelemetry.diagnosticStatus === 'Hardware Fault') && (
                  <p className="mt-2 text-xs font-medium">
                    {translatePortalText(language, 'Cloud cover')}: {liveTelemetry.cloudCoverPct}% · {translatePortalText(language, 'Irradiance')}: {liveTelemetry.irradianceWm2} W/m²
                  </p>
                )}
              </div>
              {liveTelemetry.diagnosticStatus === 'Hardware Fault' && (
                <button
                  type="button"
                  onClick={() => onNavigateToTechnicians(activeSystem.inverterBrand)}
                  className="shrink-0 rounded-xl bg-rose-700 px-4 py-2.5 text-xs font-bold text-white transition-colors hover:bg-rose-800"
                >
                  {translatePortalText(language, 'Book Verified Technician')}
                </button>
              )}
            </div>
          </article>
        </section>
      )}
      {activeSystem.connectionStatus === 'connected' && (!liveTelemetry || !hasLiveReading) && (
        <p className="rounded-xl border border-slate-200 bg-white px-4 py-3 text-xs text-slate-600">
          {translatePortalText(language, 'No live inverter readings have been received yet.')}
        </p>
      )}
      {telemetrySyncError && activeSystem.connectionStatus === 'connected' && (
        <p role="status" className="rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-xs text-amber-900">
          {translatePortalText(language, telemetrySyncError)}
        </p>
      )}

      <section className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4" aria-label={translatePortalText(language, 'Solar system performance summary')}>
        {[
          { label: translatePortalText(language, 'Today’s energy'), value: performanceSnapshot.todayEnergyKwh, unit: 'kWh', icon: Zap, accent: 'text-[#a77b1a] bg-[#fbf4df]' },
          { label: translatePortalText(language, 'Current output'), value: performanceSnapshot.currentOutputKw, unit: 'kW', icon: Sun, accent: 'text-[#2e7158] bg-[#e9f4ed]' },
          { label: translatePortalText(language, 'Lifetime energy'), value: performanceSnapshot.lifetimeEnergyKwh, unit: 'kWh', icon: Activity, accent: 'text-[#477b74] bg-[#eaf4f3]' },
        ].map(({ label, value, unit, icon: Icon, accent }) => (
          <article key={label} className="solar-card rounded-2xl bg-white p-5">
            <div className="flex items-center justify-between">
              <span className="text-xs font-semibold text-slate-500">{label}</span>
              <span className={`flex h-9 w-9 items-center justify-center rounded-xl ${accent}`}><Icon className="h-4 w-4" /></span>
            </div>
            <p className="mt-4 text-3xl font-bold tracking-tight text-slate-900">
              {value.toLocaleString(undefined, { maximumFractionDigits: 2 })}
              <span className="ml-2 text-sm font-medium text-slate-500">{unit}</span>
            </p>
            <p className="mt-2 text-[11px] text-slate-400">
              {translatePortalText(language, hasMeasuredData ? 'Measured system reading' : 'No measured readings received')}
            </p>
          </article>
        ))}

        <article className="solar-card rounded-2xl bg-white p-5">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold text-slate-500">{t.dashboard.systemHealth}</span>
            <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-slate-100 text-slate-600"><ShieldCheck className="h-4 w-4" /></span>
          </div>
          <div className="mt-4"><StatusBadge status={diagnosticResult.status} /></div>
          <p className="mt-2 text-[11px] text-slate-500">{translatePortalText(language, diagnosticResult.summary)}</p>
        </article>
      </section>

      <section className="grid grid-cols-1 gap-6 lg:grid-cols-3">
        <article className="solar-card rounded-2xl bg-white p-6 lg:col-span-2">
          <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-start">
            <div>
              <h2 className="text-base font-bold text-slate-900">{translatePortalText(language, 'Production overview')}</h2>
              <p className="mt-1 text-xs text-slate-500">{translatePortalText(language, 'Daily production for')} {activeSystem.name}</p>
            </div>
            <span className={`inline-flex w-fit items-center gap-2 rounded-full px-3 py-1 text-[11px] font-semibold ${status === 'connected' ? 'bg-[#e9f4ed] text-[#2e7158]' : 'bg-slate-100 text-slate-600'}`}>
              <span className={`h-1.5 w-1.5 rounded-full ${status === 'connected' ? 'bg-emerald-600' : 'bg-slate-400'}`} />
              {statusText}
            </span>
          </div>
          {weeklyReadings.length > 0 ? (
            <div className="mt-6 rounded-xl border border-slate-200 bg-[#f7f8f6] p-4">
              <div className="mb-3 flex items-center justify-between gap-3">
                <span className="text-xs font-semibold text-slate-700">{translatePortalText(language, 'Last 7 days · kWh')}</span>
                {!hasMeasuredData && <span className="rounded-full bg-[#e9eee4] px-2.5 py-1 text-[10px] font-semibold text-[#2e5f49]">{translatePortalText(language, 'No measured data')}</span>}
              </div>
              <div className="flex h-36 items-end gap-2">
                {weeklyReadings.map((reading) => {
                  const percentage = Math.max(4, reading.actualKwh / maxDailyProduction * 100);
                  const dayLabel = new Date(`${reading.date}T12:00:00`).toLocaleDateString(undefined, { weekday: 'short' });
                  return (
                    <div
                      key={reading.date}
                      role="group"
                      tabIndex={0}
                      aria-label={`${dayLabel}: ${reading.actualKwh.toFixed(1)} kWh${!hasMeasuredData ? `, ${translatePortalText(language, 'No measured data')}` : ''}`}
                      className="group/day relative flex h-full min-w-0 flex-1 flex-col items-center justify-end gap-2 outline-none focus-visible:ring-2 focus-visible:ring-[#cca52f] focus-visible:ring-offset-2"
                    >
                      <span className="rounded-full px-1.5 py-0.5 text-[9px] font-semibold text-slate-600 transition-[color,background-color,transform] duration-200 ease-out group-hover/day:-translate-y-1 group-hover/day:bg-[#fbf4df] group-hover/day:text-[#83661f] group-focus-visible/day:-translate-y-1 group-focus-visible/day:bg-[#fbf4df] group-focus-visible/day:text-[#83661f] motion-reduce:transform-none motion-reduce:transition-none">
                        {reading.actualKwh.toFixed(1)} kWh
                      </span>
                      <div className="flex h-24 w-full items-end rounded-t-md bg-[#e5e9e3]">
                        <div
                          className="w-full origin-bottom rounded-t-md bg-[#477b61] shadow-sm transition-[transform,background-color,box-shadow] duration-300 ease-out group-hover/day:scale-y-110 group-hover/day:bg-[#cca52f] group-hover/day:shadow-md group-focus-visible/day:scale-y-110 group-focus-visible/day:bg-[#cca52f] group-focus-visible/day:shadow-md motion-reduce:transform-none motion-reduce:transition-none"
                          style={{ height: `${percentage}%` }}
                        />
                      </div>
                      <span className="text-[9px] text-slate-500">{dayLabel}</span>
                    </div>
                  );
                })}
              </div>
            </div>
          ) : (
            <div className="mt-6 flex min-h-56 flex-col items-center justify-center rounded-xl border border-dashed border-slate-200 bg-[#f8faf8] px-6 text-center">
              <Activity className="h-8 w-8 text-[#4c8066]" strokeWidth={1.7} />
              <p className="mt-3 text-sm font-semibold text-slate-700">{translatePortalText(language, 'Historical production is not available yet')}</p>
              <p className="mt-1 max-w-md text-xs leading-5 text-slate-500">{translatePortalText(language, 'A supported monitoring connection is needed for measured production history.')}</p>
              <p className="mt-3 text-[11px] text-slate-400">{translatePortalText(language, 'Last updated')}: {lastUpdated}</p>
            </div>
          )}
          {refreshMessage && <p role="status" className="mt-3 text-xs text-slate-500">{refreshMessage}</p>}
        </article>

        <article className="solar-card flex flex-col justify-between rounded-2xl bg-white p-6">
          <div>
            <div className="flex items-center justify-between">
              <h2 className="text-base font-bold text-slate-900">{translatePortalText(language, 'Connection details')}</h2>
              <CloudSun className="h-5 w-5 text-[#b58a2b]" strokeWidth={1.7} />
            </div>
            <div className="mt-4 rounded-xl border border-[#e4e9e2] bg-[#f8faf8] p-4">
              <p className="text-xs font-semibold text-slate-700">{translatePortalText(language, activeSystem.connectionMethod || 'Not connected')}</p>
              <p className="mt-1 text-[11px] leading-5 text-slate-500">
                {activeSystem.monitoringError || (!hasMeasuredData
                  ? translatePortalText(language, 'Measured production history will appear after the first inverter reading.')
                  : translatePortalText(language, 'Measured readings are provided by the connected monitoring account.'))}
              </p>
              {hasMeasuredData && <p className="mt-3 text-[11px] text-slate-400">{translatePortalText(language, 'Last updated')}: {lastUpdated}</p>}
            </div>
          </div>
          <button
            type="button"
            onClick={() => onNavigate('performance')}
            className="mt-5 inline-flex w-full items-center justify-center gap-2 rounded-xl border border-[#d9e5db] bg-[#f2f7f2] px-3 py-2.5 text-xs font-semibold text-[#2e634d] transition hover:bg-[#e8f1e8]"
          >
            {translatePortalText(language, 'View monitoring details')} <ArrowRight className={`h-3.5 w-3.5 ${isRtl ? 'rotate-180' : ''}`} />
          </button>
        </article>
      </section>

      <SystemWeatherCard location={activeSystem.location} />

      <section className="grid grid-cols-1 gap-6 md:grid-cols-2">
        <article className="solar-card rounded-2xl bg-white p-6">
          <div className="mb-4 flex items-center justify-between">
            <div className="flex items-center gap-2">
              <AlertTriangle className="h-4 w-4 text-[#b58a2b]" />
              <h2 className="text-base font-bold text-slate-900">{t.dashboard.recentAlerts}</h2>
            </div>
            <button type="button" onClick={() => onNavigate('alerts')} className="inline-flex items-center gap-1 text-xs font-semibold text-[#2e7158] hover:underline">
              {t.viewDetails}<ArrowRight className={`h-3 w-3 ${isRtl ? 'rotate-180' : ''}`} />
            </button>
          </div>
          {recentAlerts.length === 0 ? (
            <p className="py-4 text-center text-xs text-slate-400">{t.dashboard.noAlerts}</p>
          ) : recentAlerts.map((alert) => (
            <div key={alert.id} className="border-t border-slate-100 py-3">
              <p className="text-xs font-semibold text-slate-800">{alert.title}</p>
              <p className="mt-1 text-xs text-slate-500">{alert.explanation}</p>
            </div>
          ))}
        </article>

        <article className="solar-card rounded-2xl bg-white p-6">
          <div className="mb-4 flex items-center justify-between">
            <div className="flex items-center gap-2">
              <Wrench className="h-4 w-4 text-[#2e7158]" />
              <h2 className="text-base font-bold text-slate-900">{t.dashboard.recentMaintenance}</h2>
            </div>
            <button type="button" onClick={() => onNavigate('maintenance')} className="inline-flex items-center gap-1 text-xs font-semibold text-[#2e7158] hover:underline">
              {t.viewDetails}<ArrowRight className={`h-3 w-3 ${isRtl ? 'rotate-180' : ''}`} />
            </button>
          </div>
          {recentMaintenance.length === 0 ? (
            <p className="py-4 text-center text-xs text-slate-400">{t.dashboard.noMaintenance}</p>
          ) : recentMaintenance.map((request) => (
            <div key={request.id} className="border-t border-slate-100 py-3">
              <div className="flex items-center justify-between gap-2">
                <p className="text-xs font-semibold text-slate-800">{request.problemCategory}</p>
                <StatusBadge status={request.status} size="sm" />
              </div>
              <p className="mt-1 text-xs text-slate-500">{request.description}</p>
            </div>
          ))}
        </article>
      </section>
    </div>
  );
};
