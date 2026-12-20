import React, { useEffect, useState } from 'react';
import { useLanguage } from '../../context/LanguageContext';
import { useMaintenance } from '../../context/MaintenanceContext';
import { useAuth } from '../../context/AuthContext';
import { SolarSystem } from '../../types';
import { adminSystemsApi, databaseApi, solarSystemsApi } from '../../services/api';
import { translatePortalText, translateStatus } from '../../i18n/portal';
import {
  ShieldCheck,
  Plus,
  Search,
  CheckCircle2,
  Phone,
  MapPin,
  Star,
  Activity,
  Layers,
  Trash2,
  Edit2,
  RefreshCw,
  Cpu,
  X,
  AlertTriangle,
  Check,
  Sun,
} from 'lucide-react';

export type AdminPortalSection = 'overview' | 'technicians' | 'database' | 'tickets' | 'fleet' | 'approvals';

interface AdminPortalProps {
  section: AdminPortalSection;
}

export const AdminPortal: React.FC<AdminPortalProps> = ({ section }) => {
  const { language, isRtl } = useLanguage();
  const tr = (text: string) => translatePortalText(language, text);
  const {
    technicians,
    addTechnician,
    updateTechnician,
    deleteTechnician,
    serviceRequests,
    advanceRequestStatus,
  } = useMaintenance();

  const { currentUser } = useAuth();

  // Active Admin Sub-tab
  const activeTab = section;

  // Technician Management States
  const [isAddTechModalOpen, setIsAddTechModalOpen] = useState(false);
  const [techSearch, setTechSearch] = useState('');
  const [techCityFilter, setTechCityFilter] = useState('All');

  // New Technician Form State
  const [formData, setFormData] = useState({
    name: '',
    phone: '+92 ',
    serviceArea: 'Lahore (DHA, Gulberg & Cantt)',
    distanceKm: 4.5,
    supportedInverters: ['Huawei', 'Growatt'],
    isVerified: true,
    verificationBadge: 'Solar Care Certified Partner',
    availability: 'Available Today' as 'Available Today' | 'Next Available: Tomorrow' | 'Booked This Week',
    experienceYears: 5,
    rating: 4.9,
    completedJobsCount: 120,
    specialization: 'Inverter Diagnostics & Fault Remediation',
    hourlyRatePkr: 3500,
    bio: 'Certified Solar PV Specialist experienced in inverter troubleshooting, net-metering audits, and DC string balancing.',
    certifications: 'PEC Electrical Engineer, Huawei HCIA-Solar',
  });

  // DB Live Section states
  const [dbSearch, setDbSearch] = useState('');
  const [databaseStats, setDatabaseStats] = useState<{
    totalUsers: number;
    totalSolarSystems: number;
    totalServiceRequests: number;
    registeredEmails: { email: string; name: string; createdAt: string }[];
  } | null>(null);
  const [isLoadingDatabase, setIsLoadingDatabase] = useState(false);
  const [databaseError, setDatabaseError] = useState('');
  const [databaseLoadVersion, setDatabaseLoadVersion] = useState(0);
  const [fleetSystems, setFleetSystems] = useState<SolarSystem[]>([]);
  const [fleetSearch, setFleetSearch] = useState('');
  const [isLoadingFleet, setIsLoadingFleet] = useState(false);
  const [fleetError, setFleetError] = useState('');
  const [editingSystemId, setEditingSystemId] = useState<string | null>(null);
  const [systemEditForm, setSystemEditForm] = useState({
    name: '',
    location: '',
    capacityKw: 0,
    inverterBrand: '',
    inverterModel: '',
    panelCount: 0,
  });
  const [selectedFleetSystem, setSelectedFleetSystem] = useState<SolarSystem | null>(null);
  const [pendingConnectionSystems, setPendingConnectionSystems] = useState<SolarSystem[]>([]);
  const [pendingConnectionsError, setPendingConnectionsError] = useState('');
  const [isLoadingPendingConnections, setIsLoadingPendingConnections] = useState(false);
  const [reviewingConnectionId, setReviewingConnectionId] = useState<string | null>(null);
  const [rejectionReasons, setRejectionReasons] = useState<Record<string, string>>({});
  const [rejectingConnectionId, setRejectingConnectionId] = useState<string | null>(null);

  // Ticket Assignment State
  // Toast / Banner
  const [notification, setNotification] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    setIsLoadingFleet(true);
    adminSystemsApi.getAllSystems().then((response) => {
      if (!active) return;
      if (!response.success || !Array.isArray(response.systems)) {
        setFleetError(translatePortalText(language, response.message || 'Could not load the fleet from the admin API.'));
        return;
      }
      setFleetError('');
      setFleetSystems(response.systems);
    }).catch((error: unknown) => {
      if (active) {
        setFleetError(translatePortalText(language, error instanceof Error ? error.message : 'Could not load the fleet from the admin API.'));
      }
    }).finally(() => {
      if (active) setIsLoadingFleet(false);
    });
    return () => { active = false; };
  }, [activeTab, language]);

  useEffect(() => {
    if (activeTab !== 'database') return;
    let active = true;
    setIsLoadingDatabase(true);
    setDatabaseError('');
    databaseApi.getOverview().then((response) => {
      if (!active) return;
      if (!response.success || !response.stats) {
        setDatabaseError(response.message || 'Could not load platform data overview.');
        return;
      }
      setDatabaseStats(response.stats);
    }).catch((error: unknown) => {
      if (active) setDatabaseError(error instanceof Error ? error.message : 'Could not load platform data overview.');
    }).finally(() => {
      if (active) setIsLoadingDatabase(false);
    });
    return () => { active = false; };
  }, [activeTab, databaseLoadVersion]);

  useEffect(() => {
    if (activeTab !== 'approvals') return;
    let active = true;
    const refreshPendingConnections = async () => {
      setIsLoadingPendingConnections(true);
      const [response, fleetResponse] = await Promise.all([
        adminSystemsApi.getPendingConnections(),
        adminSystemsApi.getAllSystems(),
      ]);
      if (!active) return;
      if (!response.success || !Array.isArray(response.systems)) {
        setPendingConnectionsError(response.message || 'Could not load pending inverter connection requests.');
      } else {
        setPendingConnectionsError('');
        setPendingConnectionSystems(response.systems);
      }
      if (fleetResponse.success && Array.isArray(fleetResponse.systems)) {
        setFleetSystems(fleetResponse.systems);
        setFleetError('');
      } else {
        setFleetError(fleetResponse.message || 'Could not load the fleet from the admin API.');
      }
      setIsLoadingPendingConnections(false);
    };
    void refreshPendingConnections();
    const intervalId = window.setInterval(() => { void refreshPendingConnections(); }, 15000);
    return () => {
      active = false;
      window.clearInterval(intervalId);
    };
  }, [activeTab]);

  const refreshFleet = async () => {
    setIsLoadingFleet(true);
    try {
      const response = await adminSystemsApi.getAllSystems();
      if (response.success && Array.isArray(response.systems)) {
        setFleetSystems(response.systems);
        setFleetError('');
      } else {
        setFleetError(translatePortalText(language, response.message || 'Could not load the fleet from the admin API.'));
      }
    } catch (error) {
      setFleetError(translatePortalText(language, error instanceof Error ? error.message : 'Could not load the fleet from the admin API.'));
    } finally {
      setIsLoadingFleet(false);
    }
  };

  const beginEditSystem = (system: SolarSystem) => {
    setEditingSystemId(system.id);
    setSystemEditForm({
      name: system.name,
      location: system.location,
      capacityKw: system.capacityKw,
      inverterBrand: system.inverterBrand,
      inverterModel: system.inverterModel,
      panelCount: system.panelCount,
    });
  };

  const saveSystemEdit = async (systemId: string) => {
    if (!systemEditForm.name.trim() || !systemEditForm.location.trim() || Number(systemEditForm.capacityKw) <= 0) {
      showNotification(translatePortalText(language, 'Name, location, and capacity are required.'));
      return;
    }
    try {
      const response = await solarSystemsApi.updateSystem(systemId, systemEditForm);
      if (!response.success || !response.system) {
        showNotification(translatePortalText(language, response.message || 'Could not update the solar system.'));
        return;
      }
      setFleetSystems((previous) => previous.map((system) => system.id === systemId ? response.system : system));
      setEditingSystemId(null);
      showNotification(language === 'ur' ? `${response.system.name} کی معلومات محفوظ ہو گئیں۔` : `✓ ${response.system.name} updated successfully.`);
    } catch (error) {
      showNotification(translatePortalText(language, error instanceof Error ? error.message : 'Could not update the solar system.'));
      return;
    }
  };

  const deleteSystem = async (system: SolarSystem) => {
    if (!window.confirm(language === 'ur' ? `کیا آپ ${system.name} کو حذف کرنا چاہتے ہیں؟` : `Delete ${system.name}?`)) return;
    try {
      const response = await solarSystemsApi.deleteSystem(system.id);
      if (!response.success) {
        showNotification(translatePortalText(language, response.message || 'Could not delete the solar system.'));
        return;
      }
      setFleetSystems((previous) => previous.filter((entry) => entry.id !== system.id));
      showNotification(language === 'ur' ? `${system.name} حذف کر دیا گیا۔` : `✓ ${system.name} deleted.`);
    } catch (error) {
      showNotification(translatePortalText(language, error instanceof Error ? error.message : 'Could not delete the solar system.'));
    }
  };

  const showNotification = (msg: string) => {
    setNotification(msg);
    setTimeout(() => setNotification(null), 4000);
  };

  // Pre-defined inverter options
  const AVAILABLE_INVERTERS = [
    'Huawei',
    'Growatt',
    'Sungrow',
    'Solis',
    'GoodWe',
    'Inverex',
    'Knox',
    'Fronius',
    'Sofar',
    'Crown',
  ];

  // Handle Inverter Checkbox Toggle
  const toggleInverter = (brand: string) => {
    setFormData((prev) => {
      const exists = prev.supportedInverters.includes(brand);
      return {
        ...prev,
        supportedInverters: exists
          ? prev.supportedInverters.filter((b) => b !== brand)
          : [...prev.supportedInverters, brand],
      };
    });
  };

  // Handle Form Submit to Add Technician
  const handleCreateTechnician = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!formData.name.trim() || !formData.phone.trim()) {
      alert(translatePortalText(language, 'Please provide at least a name and phone number.'));
      return;
    }

    const initials = formData.name
      .split(' ')
      .map((part) => part[0])
      .filter(Boolean)
      .slice(0, 2)
      .join('')
      .toUpperCase() || 'SC';

    const certsArray = formData.certifications
      .split(',')
      .map((c) => c.trim())
      .filter(Boolean);

    try {
      await addTechnician({
        name: formData.name.trim(),
        initials,
        phone: formData.phone.trim(),
        serviceArea: formData.serviceArea,
        distanceKm: Number(formData.distanceKm) || 5,
        supportedInverters: formData.supportedInverters.length > 0 ? formData.supportedInverters : ['Huawei'],
        isVerified: formData.isVerified,
        verificationBadge: formData.verificationBadge,
        availability: formData.availability,
        experienceYears: Number(formData.experienceYears) || 3,
        rating: Number(formData.rating) || 4.9,
        completedJobsCount: Number(formData.completedJobsCount) || 1,
        specialization: formData.specialization,
        hourlyRatePkr: Number(formData.hourlyRatePkr) || 3000,
        bio: formData.bio,
        certifications: certsArray.length > 0 ? certsArray : ['Solar Care Verified Expert'],
      });
    } catch (error) {
      showNotification(error instanceof Error ? error.message : 'Could not save technician.');
      return;
    }

    setIsAddTechModalOpen(false);
    showNotification(language === 'ur' ? `ٹیکنیشن "${formData.name}" شامل کر دیا گیا ہے۔` : `✓ Technician "${formData.name}" added successfully and is now active for clients!`);

    // Reset form
    setFormData({
      name: '',
      phone: '+92 ',
      serviceArea: 'Lahore (DHA, Gulberg & Cantt)',
      distanceKm: 4.5,
      supportedInverters: ['Huawei', 'Growatt'],
      isVerified: true,
      verificationBadge: 'Solar Care Certified Partner',
      availability: 'Available Today',
      experienceYears: 5,
      rating: 4.9,
      completedJobsCount: 120,
      specialization: 'Inverter Diagnostics & Fault Remediation',
      hourlyRatePkr: 3500,
      bio: 'Certified Solar PV Specialist experienced in inverter troubleshooting, net-metering audits, and DC string balancing.',
      certifications: 'PEC Electrical Engineer, Huawei HCIA-Solar',
    });
  };

  // Filter technicians
  const filteredTechnicians = technicians.filter((tech) => {
    if (techCityFilter !== 'All' && !tech.serviceArea.toLowerCase().includes(techCityFilter.toLowerCase())) {
      return false;
    }
    if (techSearch.trim()) {
      const q = techSearch.toLowerCase();
      const matchName = tech.name.toLowerCase().includes(q);
      const matchArea = tech.serviceArea.toLowerCase().includes(q);
      const matchBrand = tech.supportedInverters.some((b) => b.toLowerCase().includes(q));
      if (!matchName && !matchArea && !matchBrand) return false;
    }
    return true;
  });

  return (
    <div className={`space-y-6 ${isRtl ? 'font-urdu' : ''}`}>
      {/* ────────────────── TOP ADMIN BANNER & HEADER ────────────────── */}
      <div className="rounded-2xl bg-gradient-to-r from-[#20211f] via-[#292a27] to-[#403a2c] border border-[#474840] p-5 sm:p-6 text-white shadow-xl">
        <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <div className="w-12 h-12 rounded-xl bg-amber-500/20 border border-amber-400/40 flex items-center justify-center text-amber-400 shadow-md">
              <ShieldCheck className="w-6 h-6" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h1 className="text-xl sm:text-2xl font-extrabold tracking-tight">
                  {tr('Admin Control Center')}
                </h1>
                <span className="px-2.5 py-0.5 rounded-full text-[11px] font-bold bg-amber-400/20 text-amber-300 border border-amber-400/40 uppercase tracking-wider">
                  {tr('Admin Exclusive')}
                </span>
              </div>
            </div>
          </div>
          <span className="max-w-[240px] truncate text-xs font-medium text-slate-200">
            {currentUser?.name || tr('Administrator')}
          </span>
        </div>

        {/* Status ticker */}
        <div className="mt-5 pt-4 border-t border-slate-700/60 flex flex-wrap items-center justify-between gap-4 text-xs text-slate-300">
          <div className="flex items-center gap-3">
            <span className="flex items-center gap-1.5 text-emerald-300 font-semibold">
            <ShieldCheck className="h-3.5 w-3.5" />
            {tr('Authenticated administrator')}
            </span>
            <span className="text-slate-500">|</span>
            <span className="text-slate-300">{tr('Solar system and service management')}</span>
          </div>

        </div>
      </div>

      {/* ────────────────── NOTIFICATION TOAST ────────────────── */}
      {notification && (
        <div className="p-3.5 rounded-xl bg-emerald-600 text-white text-xs font-semibold flex items-center justify-between shadow-lg animate-in fade-in">
          <div className="flex items-center gap-2">
            <CheckCircle2 className="w-4 h-4 shrink-0" />
            <span>{notification}</span>
          </div>
          <button type="button" onClick={() => setNotification(null)} className="cursor-pointer text-white/80 hover:text-white">
            <X className="w-4 h-4" />
          </button>
        </div>
      )}

      {activeTab !== 'overview' && (
        <div className="flex flex-col gap-1">
          <h2 className="text-xl font-bold text-slate-900">
          {tr(({ technicians: 'Technician management', database: 'Platform data', tickets: 'Service requests', fleet: 'Solar systems', approvals: 'Connection Approvals' } as const)[activeTab])}
          </h2>
          <p className="text-sm text-slate-500">{tr('Admin workspace')}</p>
        </div>
      )}

      {activeTab === 'overview' && (
        <section className="space-y-5" aria-labelledby="admin-overview-title">
          <div>
            <h2 id="admin-overview-title" className="text-xl font-bold text-slate-900">{tr('Admin overview')}</h2>
            <p className="mt-1 text-sm text-slate-500">{tr('Operational summary from registered solar-system records.')}</p>
          </div>
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
            {[
              { label: 'Registered systems', value: fleetSystems.length, icon: Sun },
              { label: 'Connected monitoring', value: fleetSystems.filter((system) => system.monitoringStatus === 'connected').length, icon: Activity },
              { label: 'Not connected', value: fleetSystems.filter((system) => system.monitoringStatus !== 'connected').length, icon: AlertTriangle },
              { label: 'Total installed capacity', value: `${fleetSystems.reduce((sum, system) => sum + (Number(system.capacityKw) || 0), 0).toLocaleString()} kW`, icon: Layers },
            ].map(({ label, value, icon: Icon }) => (
              <article key={label} className="rounded-xl border border-slate-200 bg-white p-4 shadow-sm">
                <div className="flex items-center justify-between gap-3 text-xs font-medium text-slate-500">
                  <span>{tr(label)}</span>
                  <Icon aria-hidden="true" className="h-4 w-4 text-amber-700" />
                </div>
                <p className="mt-3 text-2xl font-bold text-slate-900">
                  {isLoadingFleet && fleetSystems.length === 0 ? '—' : value}
                </p>
                {isLoadingFleet && fleetSystems.length === 0 && <span className="sr-only">{tr('Loading systems from the admin API…')}</span>}
              </article>
            ))}
          </div>
          {fleetError ? (
            <div role="alert" className="rounded-xl border border-rose-200 bg-rose-50 p-4 text-sm text-rose-800">
              <p>{fleetError}</p>
              <button type="button" onClick={() => void refreshFleet()} className="mt-2 font-semibold underline focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-rose-700">
                {tr('Retry')}
              </button>
            </div>
          ) : fleetSystems.length === 0 && !isLoadingFleet ? (
            <p className="rounded-xl border border-dashed border-slate-300 bg-white p-8 text-center text-sm text-slate-600">{tr('No solar systems have been registered.')}</p>
          ) : (
            <div className="overflow-hidden rounded-xl border border-slate-200 bg-white">
              <div className="border-b border-slate-200 px-4 py-3">
                <h3 className="text-sm font-bold text-slate-900">{tr('Recently registered systems')}</h3>
              </div>
              <div className="overflow-x-auto">
                <table className="w-full min-w-[640px] text-left text-sm">
                  <thead className="bg-slate-50 text-xs font-semibold text-slate-600">
                    <tr>
                      <th scope="col" className="px-4 py-3">{tr('System name')}</th>
                      <th scope="col" className="px-4 py-3">{tr('Owner')}</th>
                      <th scope="col" className="px-4 py-3">{tr('Capacity')}</th>
                      <th scope="col" className="px-4 py-3">{tr('Monitoring status')}</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {fleetSystems.slice(0, 6).map((system) => (
                      <tr key={system.id}>
                        <td className="px-4 py-3 font-semibold text-slate-800">{system.name}</td>
                        <td className="px-4 py-3 text-slate-600">{system.owner?.name || tr('Owner unavailable')}</td>
                        <td className="px-4 py-3 text-slate-600">{system.capacityKw} kW</td>
                        <td className="px-4 py-3 text-slate-600">{tr(system.monitoringStatus || 'unlinked')}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
              <p className="border-t border-slate-100 px-4 py-3 text-xs text-slate-500">
                {tr('System figures come from the admin fleet API; technician and service-request records are stored in this browser.')}
              </p>
            </div>
          )}
        </section>
      )}

      {/* ============================================================== */}
      {/* TAB 1: TECHNICIANS MANAGEMENT                                  */}
      {/* ============================================================== */}
      {activeTab === 'technicians' && (
        <div className="space-y-4">
          <p className="rounded-lg border border-amber-200 bg-amber-50 px-4 py-3 text-xs leading-5 text-amber-900" role="note">
            {tr('Technician records and changes are stored in this browser; they are not synchronized to a platform technician API.')}
          </p>
          {/* Action Bar */}
          <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-3 bg-white p-4 rounded-xl border border-slate-200">
            {/* Search */}
            <div className="relative flex-1">
              <Search className="w-4 h-4 text-slate-400 absolute left-3 top-2.5" />
              <input
                type="text"
                value={techSearch}
                onChange={(e) => setTechSearch(e.target.value)}
                placeholder={tr('Search technician by name, city, or inverter brand...')}
                className="w-full pl-9 pr-3 py-1.5 bg-slate-50 border border-slate-200 rounded-lg text-xs font-medium focus:outline-none focus:ring-2 focus:ring-emerald-500 focus:bg-white"
              />
            </div>

            {/* City Filter */}
            <select
              value={techCityFilter}
              onChange={(e) => setTechCityFilter(e.target.value)}
              className="px-3 py-1.5 bg-slate-50 border border-slate-200 rounded-lg text-xs font-medium text-slate-700"
            >
              <option value="All">{tr('All Cities')}</option>
              <option value="Lahore">{tr('Lahore')}</option>
              <option value="Karachi">{tr('Karachi')}</option>
              <option value="Islamabad">{tr('Islamabad / Rawalpindi')}</option>
              <option value="Faisalabad">{tr('Faisalabad')}</option>
              <option value="Multan">{tr('Multan')}</option>
            </select>

            {/* ADD TECHNICIAN BUTTON */}
            <button
              type="button"
              onClick={() => setIsAddTechModalOpen(true)}
              className="px-4 py-2 rounded-xl font-bold text-xs text-white bg-emerald-600 hover:bg-emerald-700 shadow-md shadow-emerald-700/20 flex items-center justify-center gap-1.5 transition-all cursor-pointer shrink-0"
            >
              <Plus className="w-4 h-4" />
              <span>{tr('+ Add New Technician')}</span>
            </button>
          </div>

          {/* Technicians Table */}
          <div className="bg-white rounded-xl border border-slate-200 overflow-hidden shadow-sm">
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="bg-slate-50 border-b border-slate-200 text-slate-600 font-bold uppercase tracking-wider text-[11px]">
                  <tr>
                    <th className="py-3 px-4">{tr('Technician')}</th>
                    <th className="py-3 px-4">{tr('Service Area')}</th>
                    <th className="py-3 px-4">{tr('Inverters Supported')}</th>
                    <th className="py-3 px-4">{tr('Rate (PKR/hr)')}</th>
                    <th className="py-3 px-4">{tr('Rating / Jobs')}</th>
                    <th className="py-3 px-4">{tr('Status')}</th>
                    <th className="py-3 px-4 text-right">{tr('Actions')}</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 text-slate-700">
                  {filteredTechnicians.map((tech) => (
                    <tr key={tech.id} className="hover:bg-slate-50/70 transition-colors">
                      <td className="py-3 px-4">
                        <div className="flex items-center gap-2.5">
                          <div className="w-8 h-8 rounded-full bg-emerald-100 border border-emerald-300 text-emerald-800 font-bold flex items-center justify-center text-xs">
                            {tech.initials}
                          </div>
                          <div>
                            <div className="flex items-center gap-1.5">
                              <span className="font-bold text-slate-900">{tech.name}</span>
                              {tech.isVerified && (
                                <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600" />
                              )}
                            </div>
                            <div className="text-[11px] text-slate-500 flex items-center gap-1">
                              <Phone className="w-3 h-3" />
                              <span>{tech.phone}</span>
                            </div>
                          </div>
                        </div>
                      </td>

                      <td className="py-3 px-4">
                        <span className="text-slate-800 font-medium">{tech.serviceArea}</span>
                      </td>

                      <td className="py-3 px-4">
                        <div className="flex flex-wrap gap-1 max-w-[200px]">
                          {tech.supportedInverters.slice(0, 3).map((brand) => (
                            <span
                              key={brand}
                              className="px-1.5 py-0.5 rounded bg-slate-100 border border-slate-200 text-[10px] text-slate-600 font-semibold"
                            >
                              {brand}
                            </span>
                          ))}
                          {tech.supportedInverters.length > 3 && (
                            <span className="text-[10px] text-slate-500 font-semibold self-center">
                              +{tech.supportedInverters.length - 3}
                            </span>
                          )}
                        </div>
                      </td>

                      <td className="py-3 px-4 font-mono font-bold text-slate-900">
                        Rs {tech.hourlyRatePkr.toLocaleString()}
                      </td>

                      <td className="py-3 px-4">
                        <div className="flex items-center gap-1 font-semibold text-slate-800">
                          <Star className="w-3.5 h-3.5 fill-amber-400 text-amber-400" />
                          <span>{tech.rating}</span>
                          <span className="text-slate-400 text-[11px]">({tech.completedJobsCount} {tr('jobs')})</span>
                        </div>
                      </td>

                      <td className="py-3 px-4">
                        <button
                          type="button"
                          onClick={() => {
                            const nextAvail =
                              tech.availability === 'Available Today'
                                ? 'Next Available: Tomorrow'
                                : tech.availability === 'Next Available: Tomorrow'
                                ? 'Booked This Week'
                                : 'Available Today';
                            void updateTechnician(tech.id, { availability: nextAvail }).then(() => {
                              showNotification(language === 'ur'
                                ? `${tech.name} کی دستیابی تبدیل کر کے "${translateStatus(language, nextAvail)}" کر دی گئی۔`
                                : `Status updated for ${tech.name}: ${nextAvail}`);
                            }).catch((error: unknown) => showNotification(error instanceof Error ? error.message : 'Could not update technician.'));
                          }}
                          className={`px-2 py-0.5 rounded-full text-[10px] font-bold cursor-pointer border ${
                            tech.availability === 'Available Today'
                              ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                              : tech.availability === 'Next Available: Tomorrow'
                              ? 'bg-amber-50 text-amber-700 border-amber-200'
                              : 'bg-rose-50 text-rose-700 border-rose-200'
                          }`}
                          title={tr('Click to toggle status')}
                        >
                          {translateStatus(language, tech.availability)}
                        </button>
                      </td>

                      <td className="py-3 px-4 text-right">
                        <div className="flex items-center justify-end gap-1.5">
                          <button
                            type="button"
                            onClick={() => {
                              void updateTechnician(tech.id, { isVerified: !tech.isVerified }).then(() => {
                                showNotification(language === 'ur'
                                  ? `${tech.name} کی تصدیق کی حیثیت تبدیل کر دی گئی۔`
                                  : `Verification toggled for ${tech.name}`);
                              }).catch((error: unknown) => showNotification(error instanceof Error ? error.message : 'Could not update technician.'));
                            }}
                            className={`p-1.5 rounded-lg border text-xs cursor-pointer ${
                              tech.isVerified
                                ? 'bg-emerald-50 border-emerald-200 text-emerald-700'
                                : 'bg-slate-100 border-slate-200 text-slate-500'
                            }`}
                            title={tr('Toggle Verified Partner')}
                          >
                            <ShieldCheck className="w-3.5 h-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={() => {
                              if (confirm(language === 'ur'
                                ? `کیا آپ ٹیکنیشن "${tech.name}" کو حذف کرنا چاہتے ہیں؟`
                                : `Are you sure you want to delete technician "${tech.name}"?`)) {
                                void deleteTechnician(tech.id).then(() => {
                                  showNotification(language === 'ur'
                                    ? `ٹیکنیشن "${tech.name}" حذف کر دیا گیا۔`
                                    : `Technician "${tech.name}" removed from platform.`);
                                }).catch((error: unknown) => showNotification(error instanceof Error ? error.message : 'Could not delete technician.'));
                              }
                            }}
                            className="p-1.5 rounded-lg bg-rose-50 border border-rose-200 text-rose-600 hover:bg-rose-100 cursor-pointer transition-colors"
                            title={tr('Delete technician')}
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* Admin database summary from the existing authenticated API. */}
      {activeTab === 'approvals' && (
        <div className="space-y-6">
          <section className="overflow-hidden rounded-xl border border-slate-200 bg-white shadow-sm">
            <div className="flex items-center justify-between border-b border-slate-200 p-4">
              <div>
                <h3 className="text-sm font-bold text-slate-900">{tr('Pending Connection Requests')}</h3>
                <p className="mt-1 text-xs text-slate-500">{tr('Approve each request before the public telemetry endpoint accepts readings.')}</p>
              </div>
              <span className="rounded-full bg-amber-100 px-3 py-1 text-xs font-bold text-amber-900">{pendingConnectionSystems.length}</span>
            </div>
            {pendingConnectionsError && <p role="alert" className="m-4 rounded-lg bg-rose-50 p-3 text-xs text-rose-800">{tr(pendingConnectionsError)}</p>}
            {isLoadingPendingConnections && pendingConnectionSystems.length === 0 ? (
              <p role="status" className="p-6 text-sm text-slate-500">{tr('Loading pending requests…')}</p>
            ) : pendingConnectionSystems.length === 0 ? (
              <p className="p-8 text-center text-sm text-slate-500">{tr('No inverter connection requests are waiting for review.')}</p>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full min-w-[1050px] text-left text-xs">
                  <thead className="bg-slate-50 text-[11px] font-bold text-slate-600">
                    <tr>
                      <th className="px-4 py-3">{tr('Owner name and email')}</th>
                      <th className="px-4 py-3">{tr('System and capacity')}</th>
                      <th className="px-4 py-3">{tr('City')}</th>
                      <th className="px-4 py-3">{tr('Inverter brand')}</th>
                      <th className="px-4 py-3">{tr('Inverter serial')}</th>
                      <th className="px-4 py-3">{tr('Submitted API token')}</th>
                      <th className="px-4 py-3">{tr('Actions')}</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {pendingConnectionSystems.map((system) => (
                      <tr key={system.id} className="align-top">
                        <td className="px-4 py-3">
                          <p className="font-semibold text-slate-800">{system.owner?.name || tr('Owner unavailable')}</p>
                          <p className="mt-1 text-slate-500">{system.owner?.email || '—'}</p>
                        </td>
                        <td className="px-4 py-3">
                          <p className="font-semibold text-slate-800">{system.name}</p>
                          <p className="mt-1 text-slate-500">{system.capacityKw} kW</p>
                        </td>
                        <td className="px-4 py-3 text-slate-600">{system.location}</td>
                        <td className="px-4 py-3 text-slate-600">{system.inverterBrand}</td>
                        <td className="px-4 py-3 font-mono text-slate-600">{system.inverterSerial || '—'}</td>
                        <td className="max-w-56 break-all px-4 py-3 font-mono text-slate-600">{system.apiKeyOrToken || '—'}</td>
                        <td className="px-4 py-3">
                          <div className="flex min-w-48 flex-col gap-2">
                            <button
                              type="button"
                              disabled={reviewingConnectionId === system.id}
                              onClick={async () => {
                                setReviewingConnectionId(system.id);
                                const response = await adminSystemsApi.reviewConnection(system.id, { action: 'approve' });
                                setReviewingConnectionId(null);
                                if (!response.success || !response.system) {
                                  showNotification(tr(response.message || 'Could not review the inverter connection request.'));
                                  return;
                                }
                                setPendingConnectionSystems((previous) => previous.filter((entry) => entry.id !== system.id));
                                setFleetSystems((previous) => [...previous.filter((entry) => entry.id !== system.id), response.system]);
                                showNotification(`${tr('Webhook key generated:')} ${response.system.ingestWebhookKey}`);
                              }}
                              className="rounded-lg bg-emerald-700 px-3 py-2 font-bold text-white disabled:opacity-60"
                            >
                              {tr('Approve & Activate')}
                            </button>
                            {rejectingConnectionId === system.id ? (
                              <>
                                <textarea
                                  aria-label={tr('Rejection reason')}
                                  value={rejectionReasons[system.id] || ''}
                                  onChange={(event) => setRejectionReasons((previous) => ({ ...previous, [system.id]: event.target.value }))}
                                  className="min-h-16 rounded-lg border border-slate-300 p-2"
                                  placeholder={tr('Rejection reason')}
                                />
                                <button
                                  type="button"
                                  disabled={reviewingConnectionId === system.id || !rejectionReasons[system.id]?.trim()}
                                  onClick={async () => {
                                    setReviewingConnectionId(system.id);
                                    const response = await adminSystemsApi.reviewConnection(system.id, {
                                      action: 'reject',
                                      rejectionReason: rejectionReasons[system.id],
                                    });
                                    setReviewingConnectionId(null);
                                    if (!response.success || !response.system) {
                                      showNotification(tr(response.message || 'Could not review the inverter connection request.'));
                                      return;
                                    }
                                    setPendingConnectionSystems((previous) => previous.filter((entry) => entry.id !== system.id));
                                    setFleetSystems((previous) => previous.map((entry) => entry.id === system.id ? response.system : entry));
                                    setRejectingConnectionId(null);
                                    showNotification(tr('Connection request rejected.'));
                                  }}
                                  className="rounded-lg bg-rose-700 px-3 py-2 font-bold text-white disabled:opacity-50"
                                >
                                  {tr('Confirm rejection')}
                                </button>
                                <button type="button" onClick={() => setRejectingConnectionId(null)} className="text-left font-semibold text-slate-600 underline">{tr('Cancel')}</button>
                              </>
                            ) : (
                              <button type="button" onClick={() => setRejectingConnectionId(system.id)} className="rounded-lg border border-rose-200 px-3 py-2 font-bold text-rose-700 hover:bg-rose-50">
                                {tr('Reject')}
                              </button>
                            )}
                          </div>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </section>

          <section className="overflow-hidden rounded-xl border border-slate-200 bg-white shadow-sm">
            <div className="border-b border-slate-200 p-4">
              <h3 className="text-sm font-bold text-slate-900">{tr('Connected Systems')}</h3>
            </div>
            <div className="divide-y divide-slate-100">
              {fleetSystems.filter((system) => system.connectionStatus === 'connected').length === 0 ? (
                <p className="p-6 text-sm text-slate-500">{tr('No live-connected systems are available.')}</p>
              ) : fleetSystems.filter((system) => system.connectionStatus === 'connected').map((system) => (
                <div key={system.id} className="grid gap-3 p-4 text-xs sm:grid-cols-2 lg:grid-cols-4">
                  <div>
                    <p className="font-bold text-slate-800">{system.name} · {system.capacityKw} kW</p>
                    <p className="mt-1 text-slate-500">{system.owner?.name} · {system.owner?.email}</p>
                  </div>
                  <div>
                    <p className="font-semibold text-slate-700">{tr('Live wattage')}: {system.liveTelemetry?.hasReceivedReading === false ? '—' : `${system.liveTelemetry?.acPowerWatts ?? 0} W`}</p>
                    <p className="mt-1 text-slate-500">{tr('Weather status')}: {tr(system.liveTelemetry?.hasReceivedReading === false ? 'Awaiting first reading' : system.liveTelemetry?.diagnosticStatus || 'Awaiting first reading')}</p>
                  </div>
                  <div className="break-all">
                    <p className="font-semibold text-slate-700">{tr('Webhook key')}</p>
                    <code className="mt-1 block text-slate-600">{system.ingestWebhookKey}</code>
                  </div>
                  <div className="text-slate-500">{system.liveTelemetry?.weatherCondition || tr('Awaiting first reading')} · {system.liveTelemetry?.lastUpdated ? new Date(system.liveTelemetry.lastUpdated).toLocaleString() : '—'}</div>
                </div>
              ))}
            </div>
          </section>
        </div>
      )}

      {activeTab === 'database' && (
        <div className="space-y-5">
          <div className="flex flex-col gap-3 rounded-xl border border-slate-200 bg-white p-4 sm:flex-row sm:items-center sm:justify-between">
            <div>
              <h3 className="text-sm font-bold text-slate-900">{tr('Database overview')}</h3>
              <p className="mt-1 text-xs text-slate-500">{tr('Counts and account records returned by the existing platform API.')}</p>
            </div>
            <button type="button" onClick={() => setDatabaseLoadVersion((version) => version + 1)} disabled={isLoadingDatabase} className="inline-flex min-h-10 items-center justify-center gap-2 rounded-lg border border-slate-200 px-3 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 disabled:opacity-60">
              <RefreshCw aria-hidden="true" className={`h-3.5 w-3.5 ${isLoadingDatabase ? 'animate-spin' : ''}`} />
              {tr('Refresh data')}
            </button>
          </div>

          {databaseError && (
            <div role="alert" className="rounded-xl border border-rose-200 bg-rose-50 p-4 text-sm text-rose-800">
              <p>{databaseError}</p>
              <button type="button" onClick={() => setDatabaseLoadVersion((version) => version + 1)} className="mt-2 font-semibold underline focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-rose-700">{tr('Retry')}</button>
            </div>
          )}

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
            {[
              { label: 'Registered users', value: databaseStats?.totalUsers },
              { label: 'Registered systems', value: databaseStats?.totalSolarSystems },
              { label: 'Service requests', value: databaseStats?.totalServiceRequests },
            ].map(({ label, value }) => (
              <article key={label} className="rounded-xl border border-slate-200 bg-white p-4">
                <p className="text-xs font-medium text-slate-500">{tr(label)}</p>
                <p className="mt-2 text-2xl font-bold text-slate-900">
                  {isLoadingDatabase && value === undefined ? '—' : value ?? '—'}
                </p>
              </article>
            ))}
          </div>

          <section className="overflow-hidden rounded-xl border border-slate-200 bg-white" aria-labelledby="registered-users-title">
            <div className="flex flex-col gap-3 border-b border-slate-200 p-4 sm:flex-row sm:items-center sm:justify-between">
              <h3 id="registered-users-title" className="text-sm font-bold text-slate-900">{tr('Registered accounts')}</h3>
              <label className="sr-only" htmlFor="account-search">{tr('Search accounts')}</label>
              <input id="account-search" type="search" value={dbSearch} onChange={(event) => setDbSearch(event.target.value)} placeholder={tr('Search by name or email')} className="min-h-10 w-full rounded-lg border border-slate-200 px-3 text-sm sm:max-w-xs" />
            </div>
            {isLoadingDatabase && !databaseStats ? (
              <p className="p-6 text-sm text-slate-500" role="status">{tr('Loading platform data…')}</p>
            ) : databaseError ? (
              <p className="p-6 text-sm text-slate-500">{tr('Account records are unavailable until the platform data request succeeds.')}</p>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full min-w-[560px] text-left text-sm">
                  <thead className="bg-slate-50 text-xs font-semibold text-slate-600">
                    <tr>
                      <th scope="col" className="px-4 py-3">{tr('Name')}</th>
                      <th scope="col" className="px-4 py-3">{tr('Email')}</th>
                      <th scope="col" className="px-4 py-3">{tr('Created')}</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {(databaseStats?.registeredEmails || [])
                      .filter((user) => `${user.name} ${user.email}`.toLowerCase().includes(dbSearch.trim().toLowerCase()))
                      .map((user) => (
                        <tr key={user.email}>
                          <td className="px-4 py-3 font-medium text-slate-800">{user.name}</td>
                          <td className="px-4 py-3 text-slate-600">{user.email}</td>
                          <td className="px-4 py-3 text-slate-600">{user.createdAt ? new Date(user.createdAt).toLocaleDateString() : '—'}</td>
                        </tr>
                      ))}
                    {(databaseStats?.registeredEmails || []).filter((user) => `${user.name} ${user.email}`.toLowerCase().includes(dbSearch.trim().toLowerCase())).length === 0 && (
                      <tr><td colSpan={3} className="px-4 py-8 text-center text-sm text-slate-500">{tr(dbSearch ? 'No accounts match your search.' : 'No account records are available.')}</td></tr>
                    )}
                  </tbody>
                </table>
              </div>
            )}
          </section>
        </div>
      )}

      {/* ============================================================== */}
      {/* TAB 3: CLIENT SERVICE TICKETS                                  */}
      {/* ============================================================== */}
      {activeTab === 'tickets' && (
        <div className="space-y-4">
          <p className="rounded-lg border border-amber-200 bg-amber-50 px-4 py-3 text-xs leading-5 text-amber-900" role="note">
            {tr('Service requests are loaded through the existing account request API. A platform-wide admin request queue endpoint is not available in this frontend.')}
          </p>
          <div className="bg-white rounded-xl border border-slate-200 overflow-hidden shadow-sm">
            <div className="p-4 border-b border-slate-200 flex items-center justify-between">
              <div>
                <h2 className="text-sm font-bold text-slate-900">{tr('Client Service Requests Dispatch')}</h2>
                <p className="text-xs text-slate-500">{tr('Assign technicians and advance resolution status')}</p>
              </div>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="bg-slate-50 border-b border-slate-200 text-slate-600 font-bold uppercase tracking-wider text-[11px]">
                  <tr>
                    <th className="py-3 px-4">{tr('Ticket ID')}</th>
                    <th className="py-3 px-4">{tr('Issue Category')}</th>
                    <th className="py-3 px-4">{tr('Assigned Technician')}</th>
                    <th className="py-3 px-4">{tr('Preferred Date')}</th>
                    <th className="py-3 px-4">{tr('Status')}</th>
                    <th className="py-3 px-4 text-right">{tr('Dispatch Actions')}</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {serviceRequests.length === 0 && (
                    <tr>
                      <td colSpan={6} className="px-4 py-10 text-center text-sm text-slate-500">
                        {tr('No service requests are available for the current account/API scope.')}
                      </td>
                    </tr>
                  )}
                  {serviceRequests.map((req) => (
                    <tr key={req.id} className="hover:bg-slate-50/70 transition-colors">
                      <td className="py-3 px-4 font-mono font-bold text-slate-900">{req.id}</td>
                      <td className="py-3 px-4">
                        <span className="font-semibold text-slate-800">{tr(req.problemCategory)}</span>
                        <p className="text-[11px] text-slate-500 truncate max-w-xs">{req.description}</p>
                      </td>
                      <td className="py-3 px-4">
                        <span className="font-bold text-emerald-800">{req.technicianName || tr('Unassigned')}</span>
                      </td>
                      <td className="py-3 px-4 font-mono text-slate-600">{req.preferredDate}</td>
                      <td className="py-3 px-4">
                        <span
                          className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${
                            req.status === 'Completed'
                              ? 'bg-emerald-100 text-emerald-800'
                              : req.status === 'In Progress'
                              ? 'bg-blue-100 text-blue-800'
                              : req.status === 'Accepted'
                              ? 'bg-amber-100 text-amber-800'
                              : 'bg-rose-100 text-rose-800'
                          }`}
                        >
                          {translateStatus(language, req.status)}
                        </span>
                      </td>
                      <td className="py-3 px-4 text-right">
                        <div className="flex items-center justify-end gap-1.5">
                          {req.status === 'Requested' && (
                            <button
                              type="button"
                              onClick={async () => {
                                try {
                                  await advanceRequestStatus(req.id, 'Accepted');
                                  showNotification(language === 'ur' ? `درخواست ${req.id} قبول کر لی گئی۔` : `Ticket ${req.id} marked as Accepted`);
                                } catch (error) {
                                  showNotification(error instanceof Error ? error.message : tr('Could not update the service request.'));
                                }
                              }}
                              className="px-2.5 py-1 rounded bg-amber-500 hover:bg-amber-600 text-white font-bold text-[11px] cursor-pointer"
                            >
                              {tr('Accept')}
                            </button>
                          )}
                          {req.status === 'Accepted' && (
                            <button
                              type="button"
                              onClick={async () => {
                                try {
                                  await advanceRequestStatus(req.id, 'In Progress');
                                  showNotification(language === 'ur' ? `درخواست ${req.id} پر کام شروع ہو گیا۔` : `Ticket ${req.id} set to In Progress`);
                                } catch (error) {
                                  showNotification(error instanceof Error ? error.message : tr('Could not update the service request.'));
                                }
                              }}
                              className="px-2.5 py-1 rounded bg-blue-600 hover:bg-blue-700 text-white font-bold text-[11px] cursor-pointer"
                            >
                              {tr('Dispatch')}
                            </button>
                          )}
                          {req.status === 'In Progress' && (
                            <button
                              type="button"
                              onClick={async () => {
                                try {
                                  await advanceRequestStatus(req.id, 'Completed');
                                  showNotification(language === 'ur' ? `درخواست ${req.id} مکمل ہو گئی۔` : `Ticket ${req.id} marked as Completed`);
                                } catch (error) {
                                  showNotification(error instanceof Error ? error.message : tr('Could not update the service request.'));
                                }
                              }}
                              className="px-2.5 py-1 rounded bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-[11px] cursor-pointer"
                            >
                              {tr('Resolve')}
                            </button>
                          )}
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* ============================================================== */}
      {/* TAB 4: CLIENT SOLAR FLEET                                      */}
      {/* ============================================================== */}
      {activeTab === 'fleet' && (
        <div className="space-y-4">
          <div className="flex flex-col justify-between gap-3 rounded-xl border border-slate-200 bg-white p-4 sm:flex-row sm:items-center">
            <div>
              <h2 className="text-sm font-bold text-slate-900">{tr('All client systems')}</h2>
              <p className="mt-1 text-xs text-slate-500">
                {tr('Review client systems, update their details, and manage the fleet.')}
              </p>
            </div>
            <div className="flex items-center gap-2">
              <label className="relative block">
                <span className="sr-only">{tr('Search fleet')}</span>
                <Search className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-slate-400" />
                <input
                  value={fleetSearch}
                  onChange={(event) => setFleetSearch(event.target.value)}
                  placeholder={tr('Search owner or system')}
                  className="min-h-9 w-full rounded-lg border border-slate-200 py-2 pl-9 pr-3 text-xs sm:w-56"
                />
              </label>
              <button type="button" onClick={() => void refreshFleet()} className="inline-flex min-h-9 items-center gap-2 rounded-lg border border-slate-200 px-3 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50">
                <RefreshCw className={`h-3.5 w-3.5 ${isLoadingFleet ? 'animate-spin' : ''}`} />
                {tr('Refresh fleet')}
              </button>
            </div>
          </div>
          {fleetError && <p role="alert" className="rounded-lg bg-rose-50 p-3 text-xs text-rose-700">{fleetError}</p>}
          {isLoadingFleet && fleetSystems.length === 0 && <p className="py-8 text-center text-sm text-slate-500">{tr('Loading systems from the admin API…')}</p>}
          {!isLoadingFleet && !fleetError && fleetSystems.length === 0 && <p className="py-8 text-center text-sm text-slate-500">{tr('No solar systems have been registered.')}</p>}
          {!isLoadingFleet && !fleetError && fleetSearch.trim() && !fleetSystems.some((sys) => [sys.name, sys.location, sys.owner?.name, sys.owner?.email, sys.inverterBrand, sys.inverterModel].some((value) => String(value || '').toLowerCase().includes(fleetSearch.trim().toLowerCase()))) && (
            <p className="py-8 text-center text-sm text-slate-500">{tr('No fleet systems match this search.')}</p>
          )}
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            {fleetSystems.filter((sys) => {
              const query = fleetSearch.trim().toLowerCase();
              if (!query) return true;
              return [sys.name, sys.location, sys.owner?.name, sys.owner?.email, sys.inverterBrand, sys.inverterModel]
                .some((value) => String(value || '').toLowerCase().includes(query));
            }).map((sys) => (
              <div key={sys.id} className="space-y-3 rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
                <div className="flex items-center justify-between">
                  <span className="font-bold text-slate-900 text-sm">{sys.name}</span>
                  <span className="rounded bg-[#eff5ef] px-2 py-0.5 text-xs font-bold text-[#2e7158]">
                    {sys.capacityKw} kW
                  </span>
                </div>
                <div className="text-xs text-slate-500 space-y-1">
                  <p>{sys.owner?.name || tr('Owner unavailable')} · {sys.owner?.email || tr('No owner record')}</p>
                  <p className="flex items-center gap-1.5">
                    <MapPin className="w-3.5 h-3.5 text-slate-400" />
                    <span>{sys.location || tr('Location not set')}</span>
                  </p>
                  <p className="flex items-center gap-1.5">
                    <Cpu className="w-3.5 h-3.5 text-slate-400" />
                    <span>{sys.inverterBrand || tr('Inverter not specified')} {sys.inverterModel}</span>
                  </p>
                  <p className="flex items-center gap-1.5">
                    <Layers className="w-3.5 h-3.5 text-slate-400" />
                    <span>{sys.panelCount || 0} {tr('panels')}{sys.panelType ? ` · ${sys.panelType}` : ''}</span>
                  </p>
                </div>
                {editingSystemId === sys.id ? (
                  <div className="space-y-2 border-t border-slate-100 pt-3">
                    <input
                      value={systemEditForm.name}
                      onChange={(event) => setSystemEditForm((previous) => ({ ...previous, name: event.target.value }))}
                      placeholder={tr('System name')}
                      className="w-full rounded-lg border border-slate-200 px-2.5 py-2 text-xs"
                    />
                    <input
                      value={systemEditForm.location}
                      onChange={(event) => setSystemEditForm((previous) => ({ ...previous, location: event.target.value }))}
                      placeholder={tr('Location')}
                      className="w-full rounded-lg border border-slate-200 px-2.5 py-2 text-xs"
                    />
                    <div className="grid grid-cols-2 gap-2">
                      <input
                        type="number"
                        value={systemEditForm.capacityKw}
                        onChange={(event) => setSystemEditForm((previous) => ({ ...previous, capacityKw: Number(event.target.value) }))}
                        placeholder={tr('Capacity kW')}
                        className="rounded-lg border border-slate-200 px-2.5 py-2 text-xs"
                      />
                      <input
                        type="number"
                        value={systemEditForm.panelCount}
                        onChange={(event) => setSystemEditForm((previous) => ({ ...previous, panelCount: Number(event.target.value) }))}
                        placeholder={tr('Panels')}
                        className="rounded-lg border border-slate-200 px-2.5 py-2 text-xs"
                      />
                    </div>
                    <input
                      value={systemEditForm.inverterBrand}
                      onChange={(event) => setSystemEditForm((previous) => ({ ...previous, inverterBrand: event.target.value }))}
                      placeholder={tr('Inverter brand')}
                      className="w-full rounded-lg border border-slate-200 px-2.5 py-2 text-xs"
                    />
                    <input
                      value={systemEditForm.inverterModel}
                      onChange={(event) => setSystemEditForm((previous) => ({ ...previous, inverterModel: event.target.value }))}
                      placeholder={tr('Inverter model')}
                      className="w-full rounded-lg border border-slate-200 px-2.5 py-2 text-xs"
                    />
                    <div className="flex gap-2">
                      <button type="button" onClick={() => void saveSystemEdit(sys.id)} className="flex-1 rounded-lg bg-[#2f604b] px-3 py-2 text-xs font-semibold text-white hover:bg-[#234d3b]">{tr('Save')}</button>
                      <button type="button" onClick={() => setEditingSystemId(null)} className="flex-1 rounded-lg border border-slate-200 px-3 py-2 text-xs font-semibold text-slate-600 hover:bg-slate-50">{tr('Cancel')}</button>
                    </div>
                  </div>
                ) : (
                  <div className="flex gap-2 border-t border-slate-100 pt-3">
                    <button
                      type="button"
                      onClick={() => setSelectedFleetSystem(sys)}
                      className="flex flex-[1.15] items-center justify-center gap-1.5 rounded-lg bg-[#2f604b] px-3 py-2 text-xs font-semibold text-white hover:bg-[#234d3b]"
                    >
                      <Activity className="h-3.5 w-3.5" /> {tr('View details')}
                    </button>
                    <button type="button" onClick={() => beginEditSystem(sys)} className="flex flex-1 items-center justify-center gap-1.5 rounded-lg border border-slate-200 px-3 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50">
                      <Edit2 className="h-3.5 w-3.5" /> {tr('Edit')}
                    </button>
                    <button type="button" onClick={() => void deleteSystem(sys)} className="flex flex-1 items-center justify-center gap-1.5 rounded-lg border border-rose-200 px-3 py-2 text-xs font-semibold text-rose-700 hover:bg-rose-50">
                      <Trash2 className="h-3.5 w-3.5" /> {tr('Delete')}
                    </button>
                  </div>
                )}
              </div>
            ))}
          </div>
        </div>
      )}

      {selectedFleetSystem && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 p-4"
          onMouseDown={(event) => {
            if (event.target === event.currentTarget) setSelectedFleetSystem(null);
          }}
        >
          <section
            role="dialog"
            aria-modal="true"
            aria-labelledby="fleet-system-detail-title"
            className="max-h-[90vh] w-full max-w-2xl overflow-y-auto rounded-2xl border border-slate-200 bg-white p-5 shadow-2xl sm:p-7"
          >
            <div className="flex items-start justify-between gap-4 border-b border-slate-200 pb-4">
              <div>
                <h2 id="fleet-system-detail-title" className="text-xl font-bold text-slate-900">{selectedFleetSystem.name}</h2>
                <p className="mt-1 text-sm text-slate-500">{selectedFleetSystem.owner?.name || tr('Owner unavailable')} · {selectedFleetSystem.owner?.email || tr('No owner record')}</p>
              </div>
              <button type="button" onClick={() => setSelectedFleetSystem(null)} aria-label={tr('Close system details')} className="rounded-lg p-2 text-slate-500 hover:bg-slate-100 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-amber-600">
                <X aria-hidden="true" className="h-5 w-5" />
              </button>
            </div>
            <div className="mt-5 grid grid-cols-1 gap-3 sm:grid-cols-2">
              {[
                [tr('Location'), selectedFleetSystem.location || tr('Location not set')],
                [tr('Installed capacity'), `${selectedFleetSystem.capacityKw} kW`],
                [tr('Inverter'), [selectedFleetSystem.inverterBrand, selectedFleetSystem.inverterModel].filter(Boolean).join(' ') || tr('Inverter not specified')],
                [tr('Panels'), `${selectedFleetSystem.panelCount || 0}${selectedFleetSystem.panelType ? ` · ${selectedFleetSystem.panelType}` : ''}`],
                [tr('Monitoring status'), tr(selectedFleetSystem.monitoringStatus || 'unlinked')],
                [tr('Connection method'), selectedFleetSystem.connectionMethod || tr('Not connected')],
              ].map(([label, value]) => (
                <div key={label} className="rounded-xl border border-slate-200 bg-slate-50 p-4">
                  <p className="text-xs font-medium text-slate-500">{label}</p>
                  <p className="mt-1 text-sm font-semibold text-slate-900">{value}</p>
                </div>
              ))}
            </div>
            <section className="mt-5 rounded-xl border border-slate-200 p-4" aria-labelledby="measured-telemetry-title">
              <h3 id="measured-telemetry-title" className="text-sm font-bold text-slate-900">{tr('Measured telemetry')}</h3>
              {selectedFleetSystem.telemetry ? (
                <>
                  <p className="mt-1 text-xs text-slate-500">{tr('Last updated')}: {new Date(selectedFleetSystem.telemetry.lastUpdatedAt).toLocaleString()}</p>
                  <div className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-3">
                    {[
                      [tr('Current output'), selectedFleetSystem.telemetry.activePowerKw, 'kW'],
                      [tr('Energy today'), selectedFleetSystem.telemetry.dailyEnergyKwh, 'kWh'],
                      [tr('Lifetime energy'), selectedFleetSystem.telemetry.totalEnergyKwh, 'kWh'],
                    ].map(([label, value, unit]) => (
                      <div key={label} className="rounded-lg bg-slate-50 p-3">
                        <p className="text-xs text-slate-500">{label}</p>
                        <p className="mt-1 text-lg font-bold text-slate-900">{typeof value === 'number' ? `${value.toLocaleString()} ${unit}` : '—'}</p>
                      </div>
                    ))}
                  </div>
                </>
              ) : (
                <p className="mt-2 text-sm text-slate-600">{tr('No measured telemetry is available for this system.')}</p>
              )}
            </section>
            {selectedFleetSystem.connectionStatus === 'connected' && (
              <section className="mt-5 rounded-xl border border-slate-200 p-4" aria-labelledby="live-inverter-title">
                <div className="flex items-start justify-between gap-3">
                  <h3 id="live-inverter-title" className="text-sm font-bold text-slate-900">{tr('Live inverter telemetry')}</h3>
                  {selectedFleetSystem.liveTelemetry?.lastUpdated && (
                    <span className="text-[11px] text-slate-500">
                      {tr('Last updated')}: {new Date(selectedFleetSystem.liveTelemetry.lastUpdated).toLocaleString()}
                    </span>
                  )}
                </div>
                {selectedFleetSystem.liveTelemetry?.hasReceivedReading === false ? (
                  <p className="mt-3 text-sm text-slate-600">{tr('Waiting for the first inverter reading.')}</p>
                ) : selectedFleetSystem.liveTelemetry ? (
                  <div className="mt-3 grid grid-cols-2 gap-3 sm:grid-cols-4">
                    {[
                      [tr('AC power'), `${selectedFleetSystem.liveTelemetry.acPowerWatts.toLocaleString()} W`],
                      [tr('DC voltage'), `${selectedFleetSystem.liveTelemetry.dcVoltage.toLocaleString()} V`],
                      [tr('Irradiance'), `${selectedFleetSystem.liveTelemetry.irradianceWm2.toLocaleString()} W/m²`],
                      [tr('Cloud cover'), `${selectedFleetSystem.liveTelemetry.cloudCoverPct}%`],
                    ].map(([label, value]) => (
                      <div key={label} className="rounded-lg bg-slate-50 p-3">
                        <p className="text-xs text-slate-500">{label}</p>
                        <p className="mt-1 text-sm font-bold text-slate-900">{value}</p>
                      </div>
                    ))}
                    <div className="col-span-2 rounded-lg bg-slate-50 p-3 sm:col-span-4">
                      <p className="text-xs text-slate-500">{tr('Weather diagnostic')}</p>
                      <p className="mt-1 text-sm font-semibold text-slate-900">{tr(selectedFleetSystem.liveTelemetry.diagnosticStatus)}</p>
                      <p className="mt-1 text-xs leading-5 text-slate-600">{tr(selectedFleetSystem.liveTelemetry.diagnosticMessage)}</p>
                    </div>
                  </div>
                ) : (
                  <p className="mt-2 text-sm text-slate-600">{tr('No live inverter data is available yet.')}</p>
                )}
              </section>
            )}
          </section>
        </div>
      )}

      {/* ============================================================== */}
      {/* MODAL: ADD NEW TECHNICIAN                                      */}
      {/* ============================================================== */}
      {isAddTechModalOpen && (
        <div className="fixed inset-0 z-50 bg-black/60 backdrop-blur-xs flex items-center justify-center p-4 overflow-y-auto">
          <div className="bg-white rounded-2xl max-w-xl w-full border border-slate-200 shadow-2xl p-6 relative max-h-[90vh] overflow-y-auto animate-in zoom-in-95">
            {/* Modal Header */}
            <div className="flex items-center justify-between pb-4 border-b border-slate-200">
              <div className="flex items-center gap-2.5">
                <div className="w-9 h-9 rounded-xl bg-emerald-100 text-emerald-700 flex items-center justify-center">
                  <Plus className="w-5 h-5" />
                </div>
                <div>
                  <h3 className="text-base font-bold text-slate-900">{tr('Add New Certified Technician')}</h3>
                  <p className="text-xs text-slate-500">{tr('Register a new engineer to receive client service dispatches')}</p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setIsAddTechModalOpen(false)}
                className="p-1 rounded-lg text-slate-400 hover:text-slate-600 hover:bg-slate-100 cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {/* Form */}
            <form onSubmit={handleCreateTechnician} className="mt-5 space-y-4 text-xs">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                {/* Full Name */}
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">
                    {tr('Technician / Company Name *')}
                  </label>
                  <input
                    type="text"
                    required
                    value={formData.name}
                    onChange={(e) => setFormData({ ...formData, name: e.target.value })}
                    placeholder={tr('e.g. Engr. Asad Qureshi')}
                    className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-lg text-slate-900 focus:bg-white focus:outline-none focus:ring-2 focus:ring-emerald-500"
                  />
                </div>

                {/* Phone */}
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">
                    {tr('Direct Phone / WhatsApp *')}
                  </label>
                  <input
                    type="text"
                    required
                    value={formData.phone}
                    onChange={(e) => setFormData({ ...formData, phone: e.target.value })}
                    placeholder="+92 300 1234567"
                    className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-lg text-slate-900 focus:bg-white focus:outline-none focus:ring-2 focus:ring-emerald-500"
                  />
                </div>
              </div>

              {/* Service Area */}
              <div>
                <label className="block font-semibold text-slate-700 mb-1">
                  {tr('Service Area & City *')}
                </label>
                <input
                  type="text"
                  required
                  value={formData.serviceArea}
                  onChange={(e) => setFormData({ ...formData, serviceArea: e.target.value })}
                  placeholder={tr('e.g. Lahore (DHA, Gulberg & Cantt) or Islamabad')}
                  className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-lg text-slate-900 focus:bg-white focus:outline-none focus:ring-2 focus:ring-emerald-500"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                {/* Hourly Rate */}
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">
                    {tr('Hourly Rate (PKR) *')}
                  </label>
                  <input
                    type="number"
                    required
                    min="500"
                    step="100"
                    value={formData.hourlyRatePkr}
                    onChange={(e) => setFormData({ ...formData, hourlyRatePkr: Number(e.target.value) })}
                    className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-lg text-slate-900 focus:bg-white focus:outline-none focus:ring-2 focus:ring-emerald-500"
                  />
                </div>

                {/* Experience */}
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">
                    {tr('Experience (Years)')}
                  </label>
                  <input
                    type="number"
                    min="1"
                    max="40"
                    value={formData.experienceYears}
                    onChange={(e) => setFormData({ ...formData, experienceYears: Number(e.target.value) })}
                    className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-lg text-slate-900 focus:bg-white focus:outline-none focus:ring-2 focus:ring-emerald-500"
                  />
                </div>

                {/* Rating */}
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">
                    {tr('Initial Rating (Stars)')}
                  </label>
                  <input
                    type="number"
                    step="0.1"
                    min="1.0"
                    max="5.0"
                    value={formData.rating}
                    onChange={(e) => setFormData({ ...formData, rating: Number(e.target.value) })}
                    className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-lg text-slate-900 focus:bg-white focus:outline-none focus:ring-2 focus:ring-emerald-500"
                  />
                </div>
              </div>

              {/* Supported Inverters Multi-select checkboxes */}
              <div>
                <label className="block font-semibold text-slate-700 mb-1.5">
                  {tr('Supported Inverter Brands')}
                </label>
                <div className="grid grid-cols-2 sm:grid-cols-5 gap-2">
                  {AVAILABLE_INVERTERS.map((brand) => {
                    const isChecked = formData.supportedInverters.includes(brand);
                    return (
                      <button
                        type="button"
                        key={brand}
                        onClick={() => toggleInverter(brand)}
                        className={`px-2.5 py-1.5 rounded-lg border text-[11px] font-semibold flex items-center justify-between cursor-pointer transition-colors ${
                          isChecked
                            ? 'bg-emerald-50 border-emerald-400 text-emerald-800'
                            : 'bg-slate-50 border-slate-200 text-slate-600 hover:bg-slate-100'
                        }`}
                      >
                        <span>{brand}</span>
                        {isChecked && <Check className="w-3 h-3 text-emerald-600" />}
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Specialization */}
              <div>
                <label className="block font-semibold text-slate-700 mb-1">
                  {tr('Primary Specialization')}
                </label>
                <input
                  type="text"
                  value={formData.specialization}
                  onChange={(e) => setFormData({ ...formData, specialization: e.target.value })}
                  placeholder={tr('e.g. Inverter Board Repair, Net-Metering Commissioning, Panel Washing')}
                  className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-lg text-slate-900 focus:bg-white focus:outline-none focus:ring-2 focus:ring-emerald-500"
                />
              </div>

              {/* Certifications */}
              <div>
                <label className="block font-semibold text-slate-700 mb-1">
                  {tr('Certifications (Comma separated)')}
                </label>
                <input
                  type="text"
                  value={formData.certifications}
                  onChange={(e) => setFormData({ ...formData, certifications: e.target.value })}
                  placeholder={tr('PEC Registered Engineer, Huawei HCIA-Solar, Growatt Academy')}
                  className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-lg text-slate-900 focus:bg-white focus:outline-none focus:ring-2 focus:ring-emerald-500"
                />
              </div>

              {/* Bio */}
              <div>
                <label className="block font-semibold text-slate-700 mb-1">
                  {tr('Professional Bio / Notes')}
                </label>
                <textarea
                  rows={2}
                  value={formData.bio}
                  onChange={(e) => setFormData({ ...formData, bio: e.target.value })}
                  className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-lg text-slate-900 focus:bg-white focus:outline-none focus:ring-2 focus:ring-emerald-500"
                />
              </div>

              {/* Verified Partner & Availability */}
              <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3 p-3 rounded-lg bg-slate-50 border border-slate-200">
                <label className="flex items-center gap-2 cursor-pointer font-semibold text-slate-800">
                  <input
                    type="checkbox"
                    checked={formData.isVerified}
                    onChange={(e) => setFormData({ ...formData, isVerified: e.target.checked })}
                    className="w-4 h-4 rounded text-emerald-600 accent-emerald-600"
                  />
                  <span>{tr('Mark as Solar Care Verified Partner')}</span>
                </label>

                <div className="flex items-center gap-1.5">
                  <span className="font-semibold text-slate-600">{tr('Availability:')}</span>
                  <select
                    value={formData.availability}
                    onChange={(e) =>
                      setFormData({
                        ...formData,
                        availability: e.target.value as any,
                      })
                    }
                    className="px-2 py-1 bg-white border border-slate-200 rounded text-slate-800 font-medium"
                  >
                    <option value="Available Today">{translateStatus(language, 'Available Today')}</option>
                    <option value="Next Available: Tomorrow">{translateStatus(language, 'Next Available: Tomorrow')}</option>
                    <option value="Booked This Week">{translateStatus(language, 'Booked This Week')}</option>
                  </select>
                </div>
              </div>

              {/* Buttons */}
              <div className="pt-3 border-t border-slate-200 flex items-center justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setIsAddTechModalOpen(false)}
                  className="px-4 py-2 rounded-xl text-slate-600 hover:bg-slate-100 font-semibold cursor-pointer"
                >
                  {tr('Cancel')}
                </button>
                <button
                  type="submit"
                  className="px-5 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-bold shadow-md cursor-pointer transition-colors"
                >
                  {tr('Save & Register Technician')}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
