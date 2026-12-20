import React, { useState } from 'react';
import { useLanguage } from '../../context/LanguageContext';
import { useSolar } from '../../context/SolarContext';
import {
  PlusCircle,
  CheckCircle,
  MapPin,
  Radio,
  ArrowRight,
  X,
  Copy,
} from 'lucide-react';
import { SystemWeatherCard } from '../weather/SystemWeatherCard';
import { translatePortalText } from '../../i18n/portal';
import { SolarSystem } from '../../types';

const INVERTER_BRANDS = ['Huawei', 'Inverex', 'Growatt', 'Sungrow', 'Solis', 'Knox', 'GoodWe', 'Fronius'];
const CITY_COORDINATES = {
  Lahore: { latitude: 31.4697, longitude: 74.4428 },
  Islamabad: { latitude: 33.6844, longitude: 73.0479 },
  Karachi: { latitude: 24.8607, longitude: 67.0011 },
  Faisalabad: { latitude: 31.4504, longitude: 73.135 },
  Multan: { latitude: 30.1575, longitude: 71.5249 },
} as const;
type CityName = keyof typeof CITY_COORDINATES;

interface MySolarSystemsViewProps {
  onOpenOnboarding: () => void;
  onNavigateToPerformance: () => void;
}

export const MySolarSystemsView: React.FC<MySolarSystemsViewProps> = ({
  onOpenOnboarding,
  onNavigateToPerformance,
}) => {
  const { t, language } = useLanguage();
  const { systems, activeSystem, setActiveSystemId, requestSolarSystemConnection } = useSolar();
  const [connectionSystem, setConnectionSystem] = useState<SolarSystem | null>(null);
  const [isSubmittingConnection, setIsSubmittingConnection] = useState(false);
  const [connectionError, setConnectionError] = useState('');
  const [copiedSystemId, setCopiedSystemId] = useState('');
  const [copyError, setCopyError] = useState('');
  const [connectionForm, setConnectionForm] = useState({
    inverterBrand: 'Huawei',
    inverterSerial: '',
    connectionMethod: 'Live Telemetry Webhook',
    apiKeyOrToken: '',
    city: 'Lahore' as CityName,
  });

  const openConnectionForm = (system: SolarSystem) => {
    setConnectionSystem(system);
    setConnectionError('');
    setConnectionForm((previous) => ({
      ...previous,
      inverterBrand: INVERTER_BRANDS.includes(system.inverterBrand) ? system.inverterBrand : 'Huawei',
      inverterSerial: system.inverterSerial || '',
      apiKeyOrToken: '',
    }));
  };

  const closeConnectionForm = () => {
    setConnectionSystem(null);
    setConnectionError('');
    setConnectionForm((form) => ({ ...form, apiKeyOrToken: '' }));
  };

  const copyValue = async (value: string, type: 'system' | 'key') => {
    try {
      await navigator.clipboard.writeText(value);
      setCopiedSystemId(`${type}:${value}`);
      setCopyError('');
    } catch {
      setCopyError(translatePortalText(language, 'Clipboard access is unavailable in this browser.'));
    }
  };

  const submitConnectionRequest = async (event: React.FormEvent) => {
    event.preventDefault();
    if (!connectionSystem) return;
    setIsSubmittingConnection(true);
    setConnectionError('');
    const coordinates = CITY_COORDINATES[connectionForm.city];
    try {
      const response = await requestSolarSystemConnection(connectionSystem.id, {
        inverterBrand: connectionForm.inverterBrand,
        inverterSerial: connectionForm.inverterSerial.trim(),
        connectionMethod: connectionForm.connectionMethod,
        apiKeyOrToken: connectionForm.apiKeyOrToken.trim(),
        city: connectionForm.city,
        ...coordinates,
      });
      if (!response.success) {
        setConnectionError(response.message || translatePortalText(language, 'Could not submit the inverter connection request.'));
        return;
      }
      closeConnectionForm();
    } catch (error) {
      setConnectionError(error instanceof Error ? error.message : translatePortalText(language, 'Could not submit the inverter connection request.'));
    } finally {
      setIsSubmittingConnection(false);
    }
  };

  return (
    <div className="space-y-6">
      {/* Page Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-slate-900 tracking-tight">
            {t.nav.systems}
          </h1>
          <p className="text-xs text-slate-500 mt-1">
            {translatePortalText(language, 'Manage your registered photovoltaic installations, inverter data feeds, and hardware specifications.')}
          </p>
        </div>

        <button
          onClick={onOpenOnboarding}
          className="py-2.5 px-4 bg-emerald-600 hover:bg-emerald-700 text-white rounded-xl text-xs font-bold transition-colors flex items-center gap-2 shadow-md shadow-emerald-700/20 self-start sm:self-auto"
        >
          <PlusCircle className="w-4 h-4" />
          <span>{t.profile.addNewSystem}</span>
        </button>
      </div>

      {/* Systems Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {systems.map((s) => {
          const isActive = s.id === activeSystem.id;

          return (
            <div
              key={s.id}
              className={`solar-card p-6 flex flex-col justify-between transition-all relative ${
                isActive
                  ? 'border-emerald-500 ring-2 ring-emerald-500/10 bg-gradient-to-br from-white to-emerald-50/20'
                  : 'hover:border-slate-300'
              }`}
            >
              <div>
                {/* Header: Name, kW, Active indicator */}
                <div className="flex items-start justify-between gap-3 mb-4">
                  <div>
                    <div className="flex items-center gap-2">
                      <h3 className="text-base font-bold text-slate-900">{s.name}</h3>
                      {isActive && (
                        <span className="px-2 py-0.5 rounded-full bg-emerald-100 text-emerald-800 text-[10px] font-extrabold uppercase">
                          {translatePortalText(language, 'Active System')}
                        </span>
                      )}
                    </div>
                    <p className="text-xs text-slate-500 flex items-center gap-1.5 mt-1">
                      <MapPin className="w-3.5 h-3.5 text-slate-400" />
                      <span>{s.location}</span>
                    </p>
                  </div>

                  <span className="font-extrabold text-base text-emerald-800 bg-emerald-50 border border-emerald-200 px-3 py-1 rounded-xl">
                    {s.capacityKw} kW
                  </span>
                </div>

                {/* Specs Grid */}
                <div className="grid grid-cols-2 gap-3 py-3 border-y border-slate-100 text-xs">
                  <div>
                    <span className="text-slate-400 text-[11px] block">{translatePortalText(language, 'Inverter Brand & Model')}</span>
                    <span className="font-semibold text-slate-800">
                      {s.inverterBrand} {s.inverterModel}
                    </span>
                  </div>

                  <div>
                    <span className="text-slate-400 text-[11px] block">{translatePortalText(language, 'Installation Date')}</span>
                    <span className="font-semibold text-slate-800">
                      {translatePortalText(language, s.installationDate || 'Not specified')}
                    </span>
                  </div>

                  <div>
                    <span className="text-slate-400 text-[11px] block">{translatePortalText(language, 'Array Sizing')}</span>
                    <span className="font-semibold text-slate-800">
                      {s.panelCount} × {translatePortalText(language, 'Tier-1 Modules')}
                    </span>
                  </div>

                  <div>
                    <span className="text-slate-400 text-[11px] block">{translatePortalText(language, 'Module Spec')}</span>
                    <span className="font-semibold text-slate-800 truncate block" title={s.panelType}>
                      {translatePortalText(language, s.panelType || 'Not specified')}
                    </span>
                  </div>
                </div>

                <div className="mt-4">
                  <span className={`inline-flex items-center gap-2 rounded-full px-3 py-1 text-[11px] font-bold ${
                    s.connectionStatus === 'connected'
                      ? 'bg-emerald-100 text-emerald-800'
                      : s.connectionStatus === 'pending_approval'
                        ? 'bg-amber-100 text-amber-800'
                        : s.connectionStatus === 'rejected'
                          ? 'bg-rose-100 text-rose-800'
                          : 'bg-slate-100 text-slate-700'
                  }`}>
                    {s.connectionStatus === 'connected' && <span className="h-2 w-2 animate-pulse rounded-full bg-emerald-600" />}
                    {translatePortalText(language, ({
                      demo: 'Demo Simulation',
                      pending_approval: 'Pending Admin Verification',
                      connected: 'Live Connected',
                      rejected: 'Connection Rejected',
                    } as const)[s.connectionStatus])}
                  </span>
                  {s.connectionStatus === 'rejected' && s.adminRejectionReason && (
                    <p className="mt-2 text-xs text-rose-700">{s.adminRejectionReason}</p>
                  )}
                  {s.connectionStatus === 'connected' && s.ingestWebhookKey && (
                    <div className="mt-3 rounded-xl border border-emerald-200 bg-emerald-50 p-3 text-xs">
                      <p className="font-bold text-emerald-900">{translatePortalText(language, 'Pairing steps')}</p>
                      <ol className="mt-2 list-inside list-decimal space-y-1 text-emerald-900">
                        <li>{translatePortalText(language, 'Copy the system ID and webhook key into your telemetry sender.')}</li>
                        <li>{translatePortalText(language, 'Send readings to the Solar Care telemetry endpoint.')}</li>
                        <li>{translatePortalText(language, s.liveTelemetry?.hasReceivedReading ? 'Live connection test passed: a reading was received.' : 'Waiting for the first reading to confirm the connection.')}</li>
                      </ol>
                      <div className="mt-3 flex flex-wrap gap-2">
                        <button type="button" onClick={() => { void copyValue(s.id, 'system'); }} className="inline-flex min-h-9 items-center gap-1.5 rounded-lg border border-emerald-300 bg-white px-2.5 font-semibold text-emerald-900">
                          <Copy className="h-3.5 w-3.5" /> {translatePortalText(language, copiedSystemId === `system:${s.id}` ? 'Copied' : 'Copy system ID')}
                        </button>
                        <button type="button" onClick={() => { void copyValue(s.ingestWebhookKey || '', 'key'); }} className="inline-flex min-h-9 items-center gap-1.5 rounded-lg border border-emerald-300 bg-white px-2.5 font-semibold text-emerald-900">
                          <Copy className="h-3.5 w-3.5" /> {translatePortalText(language, copiedSystemId === `key:${s.ingestWebhookKey}` ? 'Copied' : 'Copy webhook key')}
                        </button>
                      </div>
                      {copyError && <p className="mt-2 text-rose-700" role="alert">{copyError}</p>}
                    </div>
                  )}
                </div>

                {/* Connection Feed Status */}
                <div className="mt-4 p-3 rounded-xl bg-slate-50 border border-slate-100 flex items-center justify-between text-xs">
                  <div className="flex items-center gap-2">
                    <Radio className="w-4 h-4 text-emerald-600" />
                    <div>
                      <span className="text-slate-500 text-[11px] block">{translatePortalText(language, 'Data Feed Connection:')}</span>
                      <span className="font-medium text-slate-800">                      {translatePortalText(language, s.connectionMethod)}</span>
                    </div>
                  </div>

                  <span
                    className={`px-2.5 py-1 rounded-full text-xs font-bold ${
                      s.connectionStatus === 'connected'
                        ? 'bg-[#e9f4ed] text-[#2e7158]'
                        : s.connectionStatus === 'pending_approval'
                          ? 'bg-amber-100 text-amber-800'
                          : s.connectionStatus === 'rejected'
                            ? 'bg-rose-100 text-rose-800'
                            : 'bg-slate-100 text-slate-600'
                    }`}
                  >
                    {translatePortalText(language, ({
                      demo: 'Demo Simulation',
                      pending_approval: 'Pending Admin Verification',
                      connected: 'Live Connected',
                      rejected: 'Connection Rejected',
                    } as const)[s.connectionStatus])}
                  </span>
                </div>

                <div className="mt-4">
                  <SystemWeatherCard location={s.location} compact />
                </div>
              </div>

              {/* Actions Footer */}
              <div className="mt-6 pt-3 border-t border-slate-100 flex items-center justify-between gap-3 text-xs">
                {(s.connectionStatus === 'demo' || s.connectionStatus === 'rejected') && (
                  <button
                    type="button"
                    onClick={() => openConnectionForm(s)}
                    className="rounded-xl bg-emerald-700 px-3 py-2 font-bold text-white transition-colors hover:bg-emerald-800"
                  >
                    {translatePortalText(language, s.connectionStatus === 'rejected' ? 'Resubmit Connection' : 'Connect Live Inverter')}
                  </button>
                )}
                {s.connectionStatus === 'pending_approval' && (
                  <span className="text-amber-800">{translatePortalText(language, 'Awaiting administrator review')}</span>
                )}
                {s.connectionStatus === 'connected' && <span />}
                {!isActive ? (
                  <button
                    onClick={() => setActiveSystemId(s.id)}
                    className="py-2 px-4 rounded-xl bg-slate-100 hover:bg-emerald-50 hover:text-emerald-800 text-slate-700 font-bold transition-colors"
                  >
                    {translatePortalText(language, 'Switch to This System')}
                  </button>
                ) : (
                  <span className="text-emerald-700 font-bold flex items-center gap-1.5">
                    <CheckCircle className="w-4 h-4 text-emerald-600" />
                    Currently Selected
                  </span>
                )}

                <button
                  onClick={() => {
                    setActiveSystemId(s.id);
                    onNavigateToPerformance();
                  }}
                  className="py-2 px-3.5 text-emerald-700 hover:underline font-bold flex items-center gap-1"
                >
                  <span>{translatePortalText(language, 'View Diagnostics')}</span>
                  <ArrowRight className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>
          );
        })}
      </div>

      {connectionSystem && (
        <div className="fixed inset-0 z-50 flex items-center justify-center overflow-y-auto bg-slate-950/60 p-4" role="presentation">
          <section role="dialog" aria-modal="true" aria-labelledby="connection-dialog-title" className="my-auto w-full max-w-xl rounded-2xl bg-white p-6 shadow-2xl">
            <div className="mb-5 flex items-start justify-between gap-4">
              <div>
                <h2 id="connection-dialog-title" className="text-lg font-bold text-slate-900">{translatePortalText(language, 'Connect Live Inverter')}</h2>
                <p className="mt-1 text-xs text-slate-500">{connectionSystem.name}</p>
              </div>
              <button type="button" onClick={closeConnectionForm} aria-label={translatePortalText(language, 'Close')} className="rounded-lg p-2 text-slate-500 hover:bg-slate-100">
                <X className="h-4 w-4" />
              </button>
            </div>
            <form onSubmit={submitConnectionRequest} className="space-y-4">
              <label className="block text-xs font-semibold text-slate-700">
                {translatePortalText(language, 'Inverter Brand')}
                <select required value={connectionForm.inverterBrand} onChange={(event) => setConnectionForm((form) => ({ ...form, inverterBrand: event.target.value }))} className="mt-1.5 min-h-10 w-full rounded-lg border border-slate-300 bg-white px-3">
                  {INVERTER_BRANDS.map((brand) => <option key={brand}>{brand}</option>)}
                </select>
              </label>
              <label className="block text-xs font-semibold text-slate-700">
                {translatePortalText(language, 'Inverter / Wi-Fi Logger Serial Number')}
                <input required value={connectionForm.inverterSerial} onChange={(event) => setConnectionForm((form) => ({ ...form, inverterSerial: event.target.value }))} className="mt-1.5 min-h-10 w-full rounded-lg border border-slate-300 px-3" />
              </label>
              <label className="block text-xs font-semibold text-slate-700">
                {translatePortalText(language, 'Connection Method')}
                <select value={connectionForm.connectionMethod} onChange={(event) => setConnectionForm((form) => ({ ...form, connectionMethod: event.target.value }))} className="mt-1.5 min-h-10 w-full rounded-lg border border-slate-300 bg-white px-3">
                  <option>Cloud API Token</option>
                  <option>Live Telemetry Webhook</option>
                </select>
              </label>
              <label className="block text-xs font-semibold text-slate-700">
                {translatePortalText(language, 'API Token / Station ID')}
                <input required type="password" autoComplete="off" value={connectionForm.apiKeyOrToken} onChange={(event) => setConnectionForm((form) => ({ ...form, apiKeyOrToken: event.target.value }))} className="mt-1.5 min-h-10 w-full rounded-lg border border-slate-300 px-3" />
              </label>
              <label className="block text-xs font-semibold text-slate-700">
                {translatePortalText(language, 'City')}
                <select value={connectionForm.city} onChange={(event) => setConnectionForm((form) => ({ ...form, city: event.target.value as CityName }))} className="mt-1.5 min-h-10 w-full rounded-lg border border-slate-300 bg-white px-3">
                  {Object.keys(CITY_COORDINATES).map((city) => (
                    <option key={city} value={city}>{translatePortalText(language, city)}</option>
                  ))}
                </select>
              </label>
              {connectionError && <p role="alert" className="rounded-lg bg-rose-50 p-3 text-xs text-rose-700">{connectionError}</p>}
              <div className="flex justify-end gap-2 pt-2">
                <button type="button" onClick={closeConnectionForm} className="rounded-lg border border-slate-300 px-4 py-2 text-xs font-semibold text-slate-700">{translatePortalText(language, 'Cancel')}</button>
                <button type="submit" disabled={isSubmittingConnection} className="rounded-lg bg-emerald-700 px-4 py-2 text-xs font-bold text-white disabled:opacity-60">
                  {translatePortalText(language, isSubmittingConnection ? 'Submitting…' : 'Submit for Admin Approval')}
                </button>
              </div>
            </form>
          </section>
        </div>
      )}
    </div>
  );
};
