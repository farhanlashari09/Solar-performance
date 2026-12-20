import React, { createContext, useContext, useState, useEffect } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useLocation, useNavigate } from 'react-router-dom';
import {
  SolarSystem,
  HourlyReading,
  DailyProduction,
  DiagnosticResult,
  AlertItem,
} from '../types';
import { evaluateSystemPerformance } from '../utils/diagnosticEngine';
import { useAuth } from './AuthContext';
import { adminSystemsApi, alertsApi, solarSystemsApi } from '../services/api';

interface SolarContextType {
  systems: SolarSystem[];
  activeSystem: SolarSystem;
  isSystemsLoading: boolean;
  systemsError: string;
  telemetrySyncError: string;
  systemsLoadedForUserId: string | null;
  isNewUser: boolean;
  setActiveSystemId: (id: string) => void;
  addSolarSystem: (system: Omit<SolarSystem, 'id'>) => Promise<SolarSystem>;
  requestSolarSystemConnection: (id: string, details: {
    inverterBrand: string;
    inverterSerial: string;
    connectionMethod: string;
    apiKeyOrToken: string;
    city?: string;
    latitude: number;
    longitude: number;
  }) => Promise<{ success: boolean; message?: string }>;
  refreshSystems: () => Promise<void>;
  updateSolarSystem: (id: string, updates: Partial<SolarSystem>) => Promise<void>;
  refreshMonitoring: (id?: string) => Promise<string | null>;
  hourlyReadings: HourlyReading[];
  weeklyReadings: DailyProduction[];
  monthlyReadings: { period: string; actualKwh: number; expectedKwh: number; performanceRatio: number }[];
  performanceSnapshot: { currentOutputKw: number; todayEnergyKwh: number; lifetimeEnergyKwh: number };
  hasMeasuredData: boolean;
  diagnosticResult: DiagnosticResult;
  weather: null;
  alerts: AlertItem[];
  unreadAlertCount: number;
  markAlertAsRead: (id: string) => Promise<void>;
  markAlertAsUnread: (id: string) => Promise<void>;
  markAllAlertsAsRead: () => Promise<void>;
}

const SolarContext = createContext<SolarContextType | undefined>(undefined);

const EMPTY_SYSTEM: SolarSystem = {
  id: '__empty__',
  name: 'No Solar System Configured',
  location: '',
  capacityKw: 0,
  inverterBrand: '',
  inverterModel: '',
  installationDate: '',
  connectionMethod: '',
  connectionStatus: 'demo',
  latitude: 31.4697,
  longitude: 74.4428,
  monitoringStatus: 'unlinked',
  panelCount: 0,
  panelType: '',
};

export const SolarProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const { currentUser } = useAuth();
  const queryClient = useQueryClient();
  const location = useLocation();
  const navigate = useNavigate();
  const currentUserId = currentUser?.id;
  const currentUserRole = currentUser?.role;

  const [systems, setSystems] = useState<SolarSystem[]>([]);
  const [activeSystemId, setActiveSystemIdState] = useState('');
  const [isSystemsLoading, setIsSystemsLoading] = useState(true);
  const [systemsError, setSystemsError] = useState('');
  const [telemetrySyncError, setTelemetrySyncError] = useState('');
  const [systemsLoadedForUserId, setSystemsLoadedForUserId] = useState<string | null>(null);

  const [alerts, setAlerts] = useState<AlertItem[]>([]);

  const systemsQuery = useQuery<SolarSystem[]>({
    queryKey: ['systems', currentUserId, currentUserRole],
    enabled: Boolean(currentUserId),
    queryFn: async () => {
      const response = currentUserRole === 'admin'
        ? await adminSystemsApi.getAllSystems()
        : await solarSystemsApi.getSystemsForUser(currentUserId);
      if (!response.success || !Array.isArray(response.systems)) {
        throw new Error(response.message || 'Could not load solar systems.');
      }
      return response.systems as SolarSystem[];
    },
  });

  useEffect(() => {
    if (!currentUserId) {
      setSystems([]);
      setActiveSystemIdState('');
      setAlerts([]);
      setIsSystemsLoading(false);
      setSystemsError('');
      setSystemsLoadedForUserId(null);
      return;
    }
    setIsSystemsLoading(systemsQuery.isLoading);
    if (systemsQuery.data) {
      const loaded = systemsQuery.data;
      setSystems(loaded);
      const pathSystemId = location.pathname.match(/^\/systems\/([^/]+)$/)?.[1];
      const requestedId = pathSystemId
        ? decodeURIComponent(pathSystemId)
        : new URLSearchParams(location.search).get('system');
      setActiveSystemIdState((previous) => loaded.some((system) => system.id === requestedId)
        ? requestedId || ''
        : loaded.some((system) => system.id === previous) ? previous : (loaded[0]?.id || ''));
      setSystemsLoadedForUserId(currentUserId);
      setSystemsError('');
    } else if (systemsQuery.isError) {
      setSystemsError(systemsQuery.error instanceof Error ? systemsQuery.error.message : 'Could not load solar systems.');
      setSystemsLoadedForUserId(currentUserId);
    }
  }, [
    currentUserId,
    systemsQuery.data,
    systemsQuery.isLoading,
    systemsQuery.isError,
    systemsQuery.error,
    location.pathname,
    location.search,
  ]);

  useEffect(() => {
    if (!currentUserId) {
      setAlerts([]);
      return;
    }
    let active = true;
    void alertsApi.getAll().then((response) => {
      if (!active) return;
      setAlerts(response.success && Array.isArray(response.alerts) ? response.alerts : []);
    });
    return () => { active = false; };
  }, [currentUserId]);

  const isNewUser = systems.length === 0;

  const activeSystem: SolarSystem = systems.length > 0
    ? (systems.find(s => s.id === activeSystemId) || systems[0])
    : EMPTY_SYSTEM;

  const telemetryQuery = useQuery({
    queryKey: ['telemetry-current', activeSystem.id],
    enabled: Boolean(currentUserId && currentUserRole !== 'admin' && activeSystem.connectionStatus === 'connected'),
    queryFn: async () => {
      const response = await solarSystemsApi.getCurrentTelemetry(activeSystem.id);
      if (!response.success) throw new Error(response.message || 'Live inverter data could not be refreshed.');
      return response.telemetry as SolarSystem['liveTelemetry'] | null;
    },
    refetchInterval: activeSystem.connectionStatus === 'connected' && currentUserRole !== 'admin' ? 5000 : false,
    refetchIntervalInBackground: false,
  });

  useEffect(() => {
    const liveTelemetry = telemetryQuery.data;
    if (liveTelemetry) {
      setSystems((previous) => previous.map((system) => system.id === activeSystem.id
        ? { ...system, liveTelemetry }
        : system));
      setTelemetrySyncError('');
    } else if (telemetryQuery.isError) {
      setTelemetrySyncError(telemetryQuery.error instanceof Error
        ? telemetryQuery.error.message
        : 'Live inverter data could not be refreshed.');
    } else {
      setTelemetrySyncError('');
    }
  }, [telemetryQuery.data, telemetryQuery.isError, telemetryQuery.error, activeSystem.id]);

  const setActiveSystemId = (id: string) => {
    setActiveSystemIdState(id);
    const systemPath = location.pathname === '/systems' || location.pathname.startsWith('/systems/')
      ? `/systems/${encodeURIComponent(id)}`
      : location.pathname;
    const search = systemPath.startsWith('/systems/') ? '' : `?system=${encodeURIComponent(id)}`;
    navigate(`${systemPath}${search}`);
  };

  const addSolarSystem = async (newSysData: Omit<SolarSystem, 'id'>): Promise<SolarSystem> => {
    if (!currentUser) throw new Error('Sign in before adding a solar system.');
    const response = await solarSystemsApi.addSystem(newSysData);
    if (!response.success || !response.system) {
      throw new Error(response.message || 'Could not save the solar system.');
    }

    const newSystem = response.system as SolarSystem;
    setSystems((previous) => [...previous, newSystem]);
    queryClient.setQueryData<SolarSystem[]>(['systems', currentUser.id, currentUser.role], (previous = []) => [...previous, newSystem]);
    setActiveSystemIdState(newSystem.id);
    return newSystem;
  };

  const requestSolarSystemConnection = async (id: string, details: {
    inverterBrand: string;
    inverterSerial: string;
    connectionMethod: string;
    apiKeyOrToken: string;
    city?: string;
    latitude: number;
    longitude: number;
  }) => {
    const response = await solarSystemsApi.requestConnection(id, details);
    if (response.success && response.system) {
      setSystems((previous) => previous.map((system) => system.id === id
        ? { ...system, ...response.system }
        : system));
      queryClient.setQueryData<SolarSystem[]>(['systems', currentUserId, currentUserRole], (previous = []) => previous.map((system) => system.id === id
        ? { ...system, ...response.system }
        : system));
    }
    return response;
  };

  const refreshSystems = async () => {
    if (!currentUser) return;
    setIsSystemsLoading(true);
    setSystemsError('');
    try {
      const result = await systemsQuery.refetch();
      if (result.error || !result.data) throw result.error || new Error('Could not refresh solar systems.');
      setSystems(result.data);
      setSystemsLoadedForUserId(currentUser.id);
      setActiveSystemIdState((previous) => result.data.some((system) => system.id === previous)
        ? previous
        : (result.data[0]?.id || ''));
    } catch (error) {
      const message = error instanceof Error ? error.message : 'Could not refresh solar systems.';
      setSystemsError(message);
      throw error;
    } finally {
      setIsSystemsLoading(false);
    }
  };

  const updateSolarSystem = async (id: string, updates: Partial<SolarSystem>) => {
    const response = await solarSystemsApi.updateSystem(id, updates);
    if (!response.success || !response.system) throw new Error(response.message || 'Could not update system.');
    setSystems((previous) => previous.map((system) => system.id === id ? response.system : system));
    if (currentUserId) {
      queryClient.setQueryData<SolarSystem[]>(['systems', currentUserId, currentUserRole], (previous = []) => previous.map((system) => system.id === id ? response.system : system));
    }
  };

  const hasMeasuredData = Boolean(activeSystem.telemetry
    || activeSystem.liveTelemetry?.hasReceivedReading);
  const hourlyReadings: HourlyReading[] = [];
  const weeklyReadings: DailyProduction[] = [];
  const monthlyReadings: { period: string; actualKwh: number; expectedKwh: number; performanceRatio: number }[] = [];
  const performanceSnapshot = activeSystem.telemetry
    ? {
      currentOutputKw: activeSystem.telemetry.activePowerKw || 0,
      todayEnergyKwh: activeSystem.telemetry.dailyEnergyKwh || 0,
      lifetimeEnergyKwh: activeSystem.telemetry.totalEnergyKwh || 0,
    }
    : activeSystem.liveTelemetry && activeSystem.liveTelemetry.hasReceivedReading !== false
      ? {
        currentOutputKw: activeSystem.liveTelemetry.acPowerWatts / 1000,
        todayEnergyKwh: 0,
        lifetimeEnergyKwh: 0,
      }
      : { currentOutputKw: 0, todayEnergyKwh: 0, lifetimeEnergyKwh: 0 };

  const diagnosticResult = evaluateSystemPerformance(activeSystem, weeklyReadings);

  const refreshMonitoring = async (id = activeSystem.id): Promise<string | null> => {
    try {
      if (id === activeSystem.id && activeSystem.connectionStatus === 'connected') {
        await telemetryQuery.refetch();
      } else {
        await refreshSystems();
      }
      return 'Live system readings refreshed.';
    } catch (error) {
      return error instanceof Error ? error.message : 'Could not refresh live system readings.';
    }
  };

  const markAlertAsRead = async (id: string) => {
    const response = await alertsApi.setRead(id, true);
    if (!response.success || !response.alert) throw new Error(response.message || 'Could not update alert.');
    setAlerts(prev => prev.map(a => (a.id === id ? response.alert : a)));
  };

  const markAlertAsUnread = async (id: string) => {
    const response = await alertsApi.setRead(id, false);
    if (!response.success || !response.alert) throw new Error(response.message || 'Could not update alert.');
    setAlerts(prev => prev.map(a => (a.id === id ? response.alert : a)));
  };

  const markAllAlertsAsRead = async () => {
    const response = await alertsApi.markAllRead();
    if (!response.success || !Array.isArray(response.alerts)) throw new Error(response.message || 'Could not update alerts.');
    setAlerts(response.alerts);
  };

  const unreadAlertCount = alerts.filter(a => !a.isRead).length;

  return (
    <SolarContext.Provider
      value={{
        systems,
        activeSystem,
        isSystemsLoading,
        systemsError,
        telemetrySyncError,
        systemsLoadedForUserId,
        isNewUser,
        setActiveSystemId,
        addSolarSystem,
        requestSolarSystemConnection,
        refreshSystems,
        updateSolarSystem,
        refreshMonitoring,
        hourlyReadings,
        weeklyReadings,
        monthlyReadings,
        performanceSnapshot,
        hasMeasuredData,
        diagnosticResult,
        weather: null,
        alerts,
        unreadAlertCount,
        markAlertAsRead,
        markAlertAsUnread,
        markAllAlertsAsRead,
      }}
    >
      {children}
    </SolarContext.Provider>
  );
};

export const useSolar = () => {
  const context = useContext(SolarContext);
  if (!context) {
    throw new Error('useSolar must be used within a SolarProvider');
  }
  return context;
};
