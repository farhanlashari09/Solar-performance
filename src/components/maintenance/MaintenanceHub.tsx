import React, { useState } from 'react';
import { useLanguage } from '../../context/LanguageContext';
import { useSolar } from '../../context/SolarContext';
import { useMaintenance } from '../../context/MaintenanceContext';
import { ServiceStatus, Technician } from '../../types';
import { StatusBadge } from '../common/StatusBadge';
import { translatePortalText, translateStatus } from '../../i18n/portal';
import {
  PlusCircle,
  Clock,
  CheckCircle2,
  Camera,
  ArrowRight,
  TrendingUp,
  FileText,
} from 'lucide-react';

interface MaintenanceHubProps {
  initialTab?: 'tracking' | 'newRequest' | 'history' | 'verification';
  preSelectedTechnician?: Technician | null;
  onClearPreSelectedTechnician?: () => void;
}

export const MaintenanceHub: React.FC<MaintenanceHubProps> = ({
  initialTab = 'tracking',
  preSelectedTechnician,
  onClearPreSelectedTechnician,
}) => {
  const { t, language } = useLanguage();
  const tr = (text: string) => translatePortalText(language, text);
  const { systems, activeSystem } = useSolar();
  const {
    serviceRequests,
    technicians,
    createServiceRequest,
  } = useMaintenance();

  const [activeTab, setActiveTab] = useState<'tracking' | 'newRequest' | 'history' | 'verification'>(
    preSelectedTechnician ? 'newRequest' : initialTab
  );

  // Form state for New Service Request
  const [selectedSystemId, setSelectedSystemId] = useState(activeSystem.id);
  const [problemCategory, setProblemCategory] = useState('Panel Cleaning & Dust/Soiling Removal');
  const [description, setDescription] = useState('');
  const [minimumPreferredDate] = useState(() => {
    const today = new Date();
    today.setMinutes(today.getMinutes() - today.getTimezoneOffset());
    return today.toISOString().slice(0, 10);
  });
  const [preferredDate, setPreferredDate] = useState(() => {
    return minimumPreferredDate;
  });
  const [selectedTechId, setSelectedTechId] = useState<string>(
    preSelectedTechnician ? preSelectedTechnician.id : ''
  );
  const [attachedPhotoName, setAttachedPhotoName] = useState<string>('');
  const [attachedPhotoUrl, setAttachedPhotoUrl] = useState<string>('');
  const [submissionSuccessRef, setSubmissionSuccessRef] = useState<string | null>(null);
  const [submissionError, setSubmissionError] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);

  // Handle an optional local photo selection
  const handlePhotoUploadSim = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (e.target.files && e.target.files[0]) {
      const file = e.target.files[0];
      setAttachedPhotoName(file.name);
      setAttachedPhotoUrl(URL.createObjectURL(file));
    }
  };

  const handleNewRequestSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!description.trim()) return;
    setIsSubmitting(true);
    setSubmissionError('');
    try {
      const newReq = await createServiceRequest({
        systemId: selectedSystemId,
        technicianId: selectedTechId || undefined,
        problemCategory,
        description,
        preferredDate,
        photoUrl: attachedPhotoUrl || undefined,
        photoName: attachedPhotoName || undefined,
      });
      setSubmissionSuccessRef(newReq.id);
      setDescription('');
      setAttachedPhotoName('');
      setAttachedPhotoUrl('');
      if (onClearPreSelectedTechnician) onClearPreSelectedTechnician();
    } catch (error) {
      setSubmissionError(error instanceof Error ? error.message : 'Could not submit the service request.');
    } finally {
      setIsSubmitting(false);
    }
  };

  const activeRequests = serviceRequests.filter((r) => r.status !== 'Completed');
  const completedRequests = serviceRequests.filter((r) => r.status === 'Completed');

  return (
    <div className="space-y-6">
      {/* Header */}
      <div>
        <h1 className="text-2xl font-bold text-slate-900 tracking-tight">
          {t.maintenance.title}
        </h1>
        <p className="text-xs text-slate-500 mt-1">
          {t.maintenance.subtitle}
        </p>
      </div>

      <p className="rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-xs leading-5 text-amber-950" role="note">
        {tr('Service requests are saved in this browser only. They are not sent to a live dispatch or technician system.')}
      </p>

      {/* Tabs Navigation */}
      <div className="flex border-b border-slate-200 gap-2 overflow-x-auto text-xs">
        <button
          onClick={() => {
            setActiveTab('tracking');
            setSubmissionSuccessRef(null);
          }}
          className={`pb-3 px-4 font-bold border-b-2 transition-all flex items-center gap-2 whitespace-nowrap ${
            activeTab === 'tracking'
              ? 'border-emerald-600 text-emerald-800'
              : 'border-transparent text-slate-500 hover:text-slate-800'
          }`}
        >
          <Clock className="w-4 h-4" />
          <span>{t.maintenance.tabs.tracking} ({activeRequests.length})</span>
        </button>

        <button
          onClick={() => {
            setActiveTab('newRequest');
            setSubmissionSuccessRef(null);
          }}
          className={`pb-3 px-4 font-bold border-b-2 transition-all flex items-center gap-2 whitespace-nowrap ${
            activeTab === 'newRequest'
              ? 'border-emerald-600 text-emerald-800'
              : 'border-transparent text-slate-500 hover:text-slate-800'
          }`}
        >
          <PlusCircle className="w-4 h-4" />
          <span>{t.maintenance.tabs.newRequest}</span>
        </button>

        <button
          onClick={() => {
            setActiveTab('history');
            setSubmissionSuccessRef(null);
          }}
          className={`pb-3 px-4 font-bold border-b-2 transition-all flex items-center gap-2 whitespace-nowrap ${
            activeTab === 'history'
              ? 'border-emerald-600 text-emerald-800'
              : 'border-transparent text-slate-500 hover:text-slate-800'
          }`}
        >
          <FileText className="w-4 h-4" />
          <span>{t.maintenance.tabs.history} ({completedRequests.length})</span>
        </button>

        <button
          onClick={() => {
            setActiveTab('verification');
            setSubmissionSuccessRef(null);
          }}
          className={`pb-3 px-4 font-bold border-b-2 transition-all flex items-center gap-2 whitespace-nowrap ${
            activeTab === 'verification'
              ? 'border-emerald-600 text-emerald-800'
              : 'border-transparent text-slate-500 hover:text-slate-800'
          }`}
        >
          <TrendingUp className="w-4 h-4" />
          <span>{t.maintenance.tabs.verification}</span>
        </button>
      </div>

      {/* TAB 1: ACTIVE REQUESTS & TIMELINE TRACKING */}
      {activeTab === 'tracking' && (
        <div className="space-y-6">
          {activeRequests.length === 0 ? (
            <div className="solar-card p-12 text-center text-slate-400 space-y-3">
              <CheckCircle2 className="w-12 h-12 text-emerald-500 mx-auto" />
              <h3 className="font-bold text-slate-800 text-base">{tr('No Active Maintenance Requests')}</h3>
              <p className="text-xs text-slate-500 max-w-sm mx-auto">
                {tr('All scheduled servicing has been resolved or none have been logged yet for your solar array.')}
              </p>
              <button
                onClick={() => setActiveTab('newRequest')}
                className="mt-2 py-2 px-4 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-xs"
              >
                {tr('Log New Service Request')}
              </button>
            </div>
          ) : (
            activeRequests.map((req) => {
              const system = systems.find((s) => s.id === req.systemId);
              const stages: ServiceStatus[] = ['Requested', 'Accepted', 'In Progress', 'Completed'];
              const currentStageIdx = stages.indexOf(req.status);

              return (
                <div key={req.id} className="solar-card p-6 space-y-6">
                  {/* Card Header */}
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-4 border-b border-slate-100">
                    <div>
                      <div className="flex items-center gap-2.5">
                        <span className="font-mono text-sm font-extrabold text-emerald-800 bg-emerald-50 px-2.5 py-1 rounded-lg border border-emerald-200">
                          {req.id}
                        </span>
                        <h3 className="text-base font-bold text-slate-900">
                          {tr(req.problemCategory)}
                        </h3>
                      </div>
                      <p className="text-xs text-slate-500 mt-1">
                        {tr('System:')} <span className="font-bold text-slate-800">{system?.name || req.systemId}</span> • {tr('Preferred Date:')} {req.preferredDate}
                      </p>
                    </div>

                    <div className="flex items-center gap-2">
                      <StatusBadge status={req.status} />
                    </div>
                  </div>

                  {/* Status Timeline */}
                  <div>
                    <h4 className="text-xs font-bold text-slate-400 uppercase tracking-wider mb-4">
                      {tr('Service Progress Milestone Timeline')}
                    </h4>

                    {/* Progress Bar Line */}
                    <div className="grid grid-cols-4 gap-2 relative">
                      {stages.map((stg, idx) => {
                        const isReached = idx <= currentStageIdx;
                        const isCurrent = idx === currentStageIdx;

                        return (
                          <div key={stg} className="flex flex-col items-center text-center">
                            <div
                              className={`w-9 h-9 rounded-full flex items-center justify-center text-xs font-bold transition-all shadow-xs ${
                                isCurrent
                                  ? 'bg-emerald-600 text-white ring-4 ring-emerald-100'
                                  : isReached
                                  ? 'bg-emerald-500 text-white'
                                  : 'bg-slate-100 text-slate-400 border border-slate-200'
                              }`}
                            >
                              {isReached ? '✓' : idx + 1}
                            </div>
                            <span
                              className={`text-xs mt-2 font-semibold ${
                                isReached ? 'text-slate-900' : 'text-slate-400'
                              }`}
                            >
                              {translateStatus(language, stg)}
                            </span>
                          </div>
                        );
                      })}
                    </div>
                  </div>

                  {/* Description & Details */}
                  <div className="p-4 rounded-xl bg-slate-50 border border-slate-200/80 text-xs space-y-2">
                    <p className="text-slate-700 leading-relaxed">
                      <span className="font-bold text-slate-900">{tr('Reported Issue:')} </span>
                      {req.description}
                    </p>
                    <div className="flex items-center gap-4 text-slate-500 pt-1">
                      <span>{tr('Technician:')} <strong className="text-slate-800">{req.technicianName}</strong></span>
                      <span>{tr('Logged on:')} {req.createdAt}</span>
                    </div>

                    {req.photoUrl && (
                      <div className="mt-2 pt-2 border-t border-slate-200 flex items-center gap-3">
                        <img
                          src={req.photoUrl}
                          alt={tr('Fault attachment')}
                          className="w-14 h-14 object-cover rounded-lg border border-slate-200"
                        />
                        <span className="text-slate-500 text-[11px]">
                          {tr('Attached photo:')} {req.photoName || 'fault_photo.jpg'}
                        </span>
                      </div>
                    )}
                  </div>

                </div>
              );
            })
          )}
        </div>
      )}

      {/* TAB 2: NEW SERVICE REQUEST FORM */}
      {activeTab === 'newRequest' && (
        <div className="solar-card p-6 sm:p-8 max-w-2xl">
          {submissionSuccessRef ? (
            <div className="text-center py-8 space-y-4">
              <div className="w-16 h-16 rounded-2xl bg-emerald-100 text-emerald-700 flex items-center justify-center mx-auto shadow-xs">
                <CheckCircle2 className="w-10 h-10" />
              </div>
              <h2 className="text-xl font-bold text-slate-900">
                {tr('Service Request Submitted!')}
              </h2>
              <p className="text-xs text-slate-600 max-w-md mx-auto leading-relaxed">
                {t.maintenance.requestCreatedSuccess}{' '}
                <strong className="font-mono text-emerald-800 bg-emerald-50 px-2 py-0.5 rounded border border-emerald-200">
                  {submissionSuccessRef}
                </strong>
                {tr('. It is now saved and visible in your service timeline.')}
              </p>
              <div className="pt-2 flex justify-center gap-3">
                <button
                  onClick={() => {
                    setSubmissionSuccessRef(null);
                    setActiveTab('tracking');
                  }}
                  className="py-2.5 px-5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-xs shadow-md shadow-emerald-700/20"
                >
                  {tr('Track Request in Live Timeline')}
                </button>
              </div>
            </div>
          ) : (
            <div>
              <div className="mb-6">
                <h2 className="text-lg font-bold text-slate-900">
                  {t.maintenance.newRequestTitle}
                </h2>
                <p className="text-xs text-slate-500 mt-0.5">
                  {tr('Connect with accredited technicians for cleaning, inverter inspection, or DC wiring repair.')}
                </p>
              </div>

              <form onSubmit={handleNewRequestSubmit} className="space-y-4 text-xs">
                {submissionError && (
                  <p role="alert" className="rounded-lg border border-rose-200 bg-rose-50 px-3 py-2 text-xs font-semibold text-rose-700">
                    {tr(submissionError)}
                  </p>
                )}
                {/* System Selection */}
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">
                    {tr('Solar System')}
                  </label>
                  <select
                    value={selectedSystemId}
                    onChange={(e) => setSelectedSystemId(e.target.value)}
                    className="w-full p-2.5 bg-slate-50 border border-slate-200 rounded-xl font-medium text-slate-800"
                  >
                    {systems.map((s) => (
                      <option key={s.id} value={s.id}>
                        {s.name} ({s.capacityKw} kW, {s.location})
                      </option>
                    ))}
                  </select>
                </div>

                {/* Problem Category */}
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">
                    {t.maintenance.problemCategory}
                  </label>
                  <select
                    value={problemCategory}
                    onChange={(e) => setProblemCategory(e.target.value)}
                    className="w-full p-2.5 bg-slate-50 border border-slate-200 rounded-xl font-medium text-slate-800"
                  >
                    <option value="Panel Cleaning & Dust/Soiling Removal">
                      {t.maintenance.problemCatCleaning}
                    </option>
                    <option value="Inverter Fault / Error Code Investigation">
                      {t.maintenance.problemCatInverter}
                    </option>
                    <option value="DC Cabling / MC4 Connector / Earthing Check">
                      {t.maintenance.problemCatWiring}
                    </option>
                    <option value="Net Metering / Grid Synchronization">
                      {t.maintenance.problemCatNetMetering}
                    </option>
                    <option value="Annual Preventative Health Inspection">
                      {t.maintenance.problemCatAnnual}
                    </option>
                  </select>
                </div>

                {/* Problem Description */}
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">
                    {t.maintenance.problemDescription} <span className="text-rose-500">*</span>
                  </label>
                  <textarea
                    rows={3}
                    required
                    value={description}
                    onChange={(e) => setDescription(e.target.value)}
                    placeholder={t.maintenance.problemDescPlaceholder}
                    className="w-full p-2.5 bg-slate-50 border border-slate-200 rounded-xl text-xs focus:outline-none focus:ring-2 focus:ring-emerald-500 focus:bg-white leading-relaxed"
                  />
                </div>

                {/* Preferred Date */}
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">
                    {t.maintenance.preferredDate}
                  </label>
                  <input
                    type="date"
                    required
                    min={minimumPreferredDate}
                    value={preferredDate}
                    onChange={(e) => setPreferredDate(e.target.value)}
                    className="w-full p-2.5 bg-slate-50 border border-slate-200 rounded-xl font-medium text-slate-800"
                  />
                </div>

                {/* Technician Selection */}
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">
                    {t.maintenance.selectTechnician}
                  </label>
                  <select
                    value={selectedTechId}
                    onChange={(e) => setSelectedTechId(e.target.value)}
                    className="w-full p-2.5 bg-slate-50 border border-slate-200 rounded-xl font-medium text-slate-800"
                  >
                    <option value="">{t.maintenance.autoAssignTech}</option>
                    {technicians.map((tech) => (
                      <option key={tech.id} value={tech.id}>
                        {tech.name} ({tech.serviceArea.split('(')[0].trim()} • ★ {tech.rating})
                      </option>
                    ))}
                  </select>
                </div>

                {/* Photo Attachment */}
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">
                    {t.maintenance.attachPhoto}
                  </label>
                  <div className="flex items-center gap-3">
                    <label className="flex items-center gap-2 px-3 py-2 rounded-xl border border-slate-200 bg-slate-50 hover:bg-slate-100 cursor-pointer font-bold text-slate-700">
                      <Camera className="w-4 h-4 text-emerald-600" />
                      <span>{attachedPhotoName ? tr('Change Photo') : tr('Upload Photo')}</span>
                      <input
                        type="file"
                        accept="image/*"
                        onChange={handlePhotoUploadSim}
                        className="hidden"
                      />
                    </label>
                    {attachedPhotoName && (
                      <span className="text-slate-500 text-[11px] font-medium truncate max-w-[200px]">
                        ✓ {attachedPhotoName}
                      </span>
                    )}
                  </div>
                </div>

                {/* Submit */}
                <div className="pt-3">
                  <button
                    type="submit"
                    disabled={isSubmitting}
                    className="w-full py-3 px-4 bg-emerald-600 hover:bg-emerald-700 disabled:cursor-not-allowed disabled:opacity-60 text-white rounded-xl font-bold text-xs shadow-md shadow-emerald-700/20 transition-all flex items-center justify-center gap-2"
                  >
                    <span>{isSubmitting ? tr('Submitting…') : t.maintenance.submitRequestBtn}</span>
                    <ArrowRight className="w-4 h-4" />
                  </button>
                </div>
              </form>
            </div>
          )}
        </div>
      )}

      {/* TAB 3: COMPLETED MAINTENANCE HISTORY */}
      {activeTab === 'history' && (
        <div className="space-y-4">
          {completedRequests.map((rec) => (
            <div key={rec.id} className="solar-card p-6 space-y-4">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 pb-3 border-b border-slate-100">
                <div>
                  <div className="flex items-center gap-2">
                    <span className="font-mono text-xs font-extrabold text-emerald-800 bg-emerald-50 px-2 py-0.5 rounded border border-emerald-200">
                      {rec.id}
                    </span>
                    <h3 className="font-bold text-sm text-slate-900">{tr(rec.problemCategory)}</h3>
                  </div>
                  <p className="text-xs text-slate-500 mt-1">
                    {tr('Completed on:')} <strong className="text-slate-800">{rec.workReport?.completedDate || rec.createdAt}</strong> • {tr('Assigned:')} <strong className="text-slate-800">{rec.technicianName}</strong>
                  </p>
                </div>
                <StatusBadge status="Completed" />
              </div>

              {rec.workReport && (
                <div className="space-y-3 text-xs">
                  <div>
                    <span className="font-bold text-slate-900 block mb-0.5">{t.maintenance.workPerformed}:</span>
                    <p className="text-slate-600 leading-relaxed bg-slate-50 p-2.5 rounded-lg border border-slate-100">
                      {rec.workReport.workPerformed}
                    </p>
                  </div>

                  <div>
                    <span className="font-bold text-slate-900 block mb-0.5">{t.maintenance.technicianNotes}:</span>
                    <p className="text-slate-600 leading-relaxed bg-slate-50 p-2.5 rounded-lg border border-slate-100">
                      {rec.workReport.technicianNotes}
                    </p>
                  </div>

                  {rec.workReport.beforeKwhDaily && rec.workReport.afterKwhDaily && (
                    <div className="p-3 bg-emerald-50/70 border border-emerald-200 rounded-xl flex flex-wrap items-center justify-between gap-3">
                      <div>
                        <span className="text-slate-500 text-[11px] block">{tr('Before vs After Daily Yield:')}</span>
                        <span className="font-semibold text-slate-900">
                          {rec.workReport.beforeKwhDaily} kWh/day ➔ {rec.workReport.afterKwhDaily} kWh/day
                        </span>
                      </div>
                      <span className="px-2.5 py-1 rounded-full bg-emerald-600 text-white text-xs font-bold shadow-2xs">
                        +{rec.workReport.improvementPct}% {tr('Output Recovery')}
                      </span>
                    </div>
                  )}
                </div>
              )}
            </div>
          ))}
        </div>
      )}

      {/* TAB 4: POST-MAINTENANCE PERFORMANCE VERIFICATION */}
      {activeTab === 'verification' && (
        <div className="space-y-6">
          {completedRequests.some((request) => request.workReport) ? (
            completedRequests
              .filter((request) => request.workReport)
              .map((request) => (
                <article key={request.id} className="solar-card p-6 border-l-4 border-l-emerald-600">
                  <p className="text-[10px] font-bold uppercase tracking-wider text-emerald-800">{tr('Completed work report')}</p>
                  <h3 className="mt-1 text-lg font-bold text-slate-900">{tr(request.problemCategory)}</h3>
                  <p className="mt-1 text-xs text-slate-500">{tr('Completed on')} {request.workReport?.completedDate}</p>
                  {request.workReport?.beforeKwhDaily && request.workReport?.afterKwhDaily && (
                    <div className="mt-5 grid grid-cols-1 gap-3 sm:grid-cols-2 text-xs">
                      <div className="rounded-xl border border-slate-200 bg-slate-50 p-4">
                        <span className="text-slate-500">{tr('Before')}</span>
                        <p className="mt-1 text-xl font-bold text-slate-900">{request.workReport.beforeKwhDaily} kWh/day</p>
                      </div>
                      <div className="rounded-xl border border-emerald-200 bg-emerald-50 p-4">
                        <span className="text-slate-500">{tr('After')}</span>
                        <p className="mt-1 text-xl font-bold text-emerald-800">{request.workReport.afterKwhDaily} kWh/day</p>
                      </div>
                    </div>
                  )}
                  <p className="mt-4 text-xs leading-5 text-slate-600">{request.workReport?.workPerformed}</p>
                </article>
              ))
          ) : (
            <div className="solar-card p-10 text-center">
              <TrendingUp className="mx-auto h-8 w-8 text-slate-400" />
              <h3 className="mt-3 text-sm font-bold text-slate-800">{tr('No measured post-maintenance report is available')}</h3>
              <p className="mx-auto mt-1 max-w-md text-xs leading-5 text-slate-500">
                {tr('Before-and-after readings will appear here only when they are included with a completed service report.')}
              </p>
            </div>
          )}
        </div>
      )}
    </div>
  );
};
