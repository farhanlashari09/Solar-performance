import React, { createContext, useContext, useState, useEffect } from 'react';
import { ServiceRequest, Technician, ServiceStatus } from '../types';
import { useAuth } from './AuthContext';
import { serviceRequestsApi, techniciansApi } from '../services/api';

interface CreateRequestParams {
  systemId: string;
  technicianId?: string;
  problemCategory: string;
  description: string;
  preferredDate: string;
  photoUrl?: string;
  photoName?: string;
}

interface MaintenanceContextType {
  serviceRequests: ServiceRequest[];
  technicians: Technician[];
  selectedTechnicianForBooking: Technician | null;
  setSelectedTechnicianForBooking: (tech: Technician | null) => void;
  createServiceRequest: (params: CreateRequestParams) => Promise<ServiceRequest>;
  advanceRequestStatus: (requestId: string, targetStatus: ServiceStatus, customNote?: string) => Promise<void>;
  assignTechnicianToRequest: (requestId: string, technicianId: string, technicianName: string) => Promise<void>;
  addTechnician: (techData: Omit<Technician, 'id'>) => Promise<Technician>;
  updateTechnician: (id: string, updates: Partial<Technician>) => Promise<void>;
  deleteTechnician: (id: string) => Promise<void>;
  resetTechniciansToDefault: () => Promise<void>;
}

const MaintenanceContext = createContext<MaintenanceContextType | undefined>(undefined);

export const MaintenanceProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const { currentUser } = useAuth();
  // Service requests state
  const [serviceRequests, setServiceRequests] = useState<ServiceRequest[]>([]);

  const [technicians, setTechnicians] = useState<Technician[]>([]);

  const [selectedTechnicianForBooking, setSelectedTechnicianForBooking] = useState<Technician | null>(null);

  useEffect(() => {
    if (!currentUser) {
      setServiceRequests([]);
      return;
    }
    let active = true;
    void serviceRequestsApi.getForUser(currentUser.id).then((response) => {
      if (!active) return;
      setServiceRequests(response.success && Array.isArray(response.requests) ? response.requests : []);
    });
    void techniciansApi.getAll().then((response) => {
      if (!active) return;
      setTechnicians(response.success && Array.isArray(response.technicians) ? response.technicians : []);
    });
    return () => { active = false; };
  }, [currentUser]);

  // Admin action: Add a new technician
  const addTechnician = async (techData: Omit<Technician, 'id'>): Promise<Technician> => {
    const response = await techniciansApi.add(techData);
    if (!response.success || !response.technician) {
      throw new Error(response.message || 'Could not save technician.');
    }
    const newTech = response.technician as Technician;
    setTechnicians(prev => [newTech, ...prev]);
    return newTech;
  };

  // Admin action: Update technician
  const updateTechnician = async (id: string, updates: Partial<Technician>) => {
    const response = await techniciansApi.update(id, updates);
    if (!response.success || !response.technician) {
      throw new Error(response.message || 'Could not update technician.');
    }
    setTechnicians(prev => prev.map(t => (t.id === id ? response.technician : t)));
  };

  // Admin action: Delete technician
  const deleteTechnician = async (id: string) => {
    const response = await techniciansApi.remove(id);
    if (!response.success) throw new Error(response.message || 'Could not delete technician.');
    setTechnicians(prev => prev.filter(t => t.id !== id));
  };

  // Reset technicians
  const resetTechniciansToDefault = async () => {
    const response = await techniciansApi.reset();
    if (!response.success || !Array.isArray(response.technicians)) {
      throw new Error(response.message || 'Could not restore the technician directory.');
    }
    setTechnicians(response.technicians);
  };

  // Customer or Admin: Create service request
  const createServiceRequest = async (params: CreateRequestParams): Promise<ServiceRequest> => {
    if (!currentUser) throw new Error('Sign in before submitting a service request.');
    const tech = technicians.find(t => t.id === params.technicianId);
    const response = await serviceRequestsApi.create({
      userId: currentUser.id,
      systemId: params.systemId,
      technicianId: params.technicianId,
      technicianName: tech ? tech.name : 'Auto-Match Best Available Partner',
      problemCategory: params.problemCategory,
      description: params.description,
      preferredDate: params.preferredDate,
      photoUrl: params.photoUrl,
      photoName: params.photoName,
    });
    if (!response.success || !response.request) {
      throw new Error(response.message || 'Could not submit the service request.');
    }
    setServiceRequests((previous) => [response.request, ...previous]);
    return response.request;
  };

  // Admin action: Assign technician to pending request
  const assignTechnicianToRequest = async (requestId: string, technicianId: string, technicianName: string) => {
    const response = await serviceRequestsApi.updateStatus(requestId, 'Accepted', `Admin assigned technician: ${technicianName}`);
    if (!response.success || !response.request) {
      throw new Error(response.message || 'Could not assign the technician.');
    }
    setServiceRequests((previous) => previous.map((req) => req.id === requestId ? response.request : req));
  };

  // Advance request status
  const advanceRequestStatus = async (requestId: string, targetStatus: ServiceStatus, customNote?: string) => {
    const response = await serviceRequestsApi.updateStatus(
      requestId,
      targetStatus,
      customNote || `Status updated to ${targetStatus}`,
    );
    if (!response.success || !response.request) {
      throw new Error(response.message || 'Could not update the service request.');
    }
    setServiceRequests((previous) => previous.map((req) => req.id === requestId ? response.request : req));
  };

  return (
    <MaintenanceContext.Provider
      value={{
        serviceRequests,
        technicians,
        selectedTechnicianForBooking,
        setSelectedTechnicianForBooking,
        createServiceRequest,
        advanceRequestStatus,
        assignTechnicianToRequest,
        addTechnician,
        updateTechnician,
        deleteTechnician,
        resetTechniciansToDefault,
      }}
    >
      {children}
    </MaintenanceContext.Provider>
  );
};

export const useMaintenance = () => {
  const context = useContext(MaintenanceContext);
  if (!context) {
    throw new Error('useMaintenance must be used within a MaintenanceProvider');
  }
  return context;
};
