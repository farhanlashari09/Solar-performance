const API_BASE = (typeof window !== 'undefined' && window.location.port === '5000')
  ? '/api'
  : (typeof window !== 'undefined' && window.location.hostname === '127.0.0.1')
    ? 'http://127.0.0.1:5000/api'
    : 'http://localhost:5000/api';

const authHeaders = (): Record<string, string> => {
  const token = typeof window !== 'undefined' ? window.sessionStorage.getItem('solarcare_access_token') : null;
  return token ? { Authorization: `Bearer ${token}` } : {};
};

export interface ApiResponse<T = any> {
  success: boolean;
  message?: string;
  data?: T;
  [key: string]: any;
}

export const authApi = {
  async googleConfig(): Promise<{ success: boolean; googleClientId?: string }> {
    try {
      const res = await fetch(`${API_BASE}/auth/config`);
      return await res.json();
    } catch {
      return { success: false };
    }
  },

  async checkEmail(email: string): Promise<{ exists: boolean; valid: boolean; email?: string }> {
    try {
      const res = await fetch(`${API_BASE}/auth/check-email`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email: email.toLowerCase().trim() }),
      });
      return await res.json();
    } catch {
      return { exists: false, valid: true };
    }
  },

  async sendVerificationCode(email: string): Promise<ApiResponse> {
    try {
      const res = await fetch(`${API_BASE}/auth/send-code`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email: email.toLowerCase().trim() }),
      });
      return await res.json();
    } catch (err: any) {
      return {
        success: false,
        message: 'Could not connect to authentication server. Please make sure the backend server is running.',
      };
    }
  },

  async verifyCode(email: string, code: string): Promise<ApiResponse> {
    try {
      const res = await fetch(`${API_BASE}/auth/verify-code`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email: email.toLowerCase().trim(), code: code.trim() }),
      });
      return await res.json();
    } catch (err: any) {
      return {
        success: false,
        message: 'Verification failed. Backend server may be offline.',
      };
    }
  },

  async session(): Promise<ApiResponse> {
    try {
      const res = await fetch(`${API_BASE}/auth/session`, { headers: authHeaders() });
      return await res.json();
    } catch {
      return { success: false, message: 'Could not validate the current session.' };
    }
  },

  async logout(): Promise<void> {
    try {
      await fetch(`${API_BASE}/auth/logout`, { method: 'POST', headers: authHeaders() });
    } catch {
      // The local token is cleared by AuthContext regardless of network availability.
    }
  },

  async register(data: { email: string; password: string; name?: string; preferredLanguage?: string }): Promise<ApiResponse> {
    try {
      const res = await fetch(`${API_BASE}/auth/register`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(data),
      });
      return await res.json();
    } catch (err: any) {
      return { success: false, message: err.message || 'Registration failed.' };
    }
  },

  async login(credentials: { email: string; password: string }): Promise<ApiResponse> {
    try {
      const res = await fetch(`${API_BASE}/auth/login`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(credentials),
      });
      return await res.json();
    } catch (err: any) {
      return {
        success: false,
        errorCode: 'NETWORK_ERROR',
        message: 'Could not connect to authentication server. Please ensure the backend is running.',
      };
    }
  },

  async loginWithGoogle(credential: string): Promise<ApiResponse> {
    try {
      const res = await fetch(`${API_BASE}/auth/google`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ credential }),
      });
      return await res.json();
    } catch {
      return {
        success: false,
        errorCode: 'NETWORK_ERROR',
        message: 'Could not connect to authentication server. Please try again.',
      };
    }
  },

  async forgotSendCode(email: string): Promise<ApiResponse> {
    try {
      const res = await fetch(`${API_BASE}/auth/forgot-password/send-code`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email: email.toLowerCase().trim() }),
      });
      return await res.json();
    } catch (err: any) {
      return { success: false, message: 'Server request failed. Backend may be offline.' };
    }
  },

  async forgotVerifyCode(email: string, code: string): Promise<ApiResponse> {
    try {
      const res = await fetch(`${API_BASE}/auth/forgot-password/verify`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email: email.toLowerCase().trim(), code: code.trim() }),
      });
      return await res.json();
    } catch (err: any) {
      return { success: false, message: 'Verification failed.' };
    }
  },

  async forgotReset(data: { email: string; code: string; newPassword: string }): Promise<ApiResponse> {
    try {
      const res = await fetch(`${API_BASE}/auth/forgot-password/reset`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(data),
      });
      return await res.json();
    } catch (err: any) {
      return { success: false, message: 'Password reset request failed.' };
    }
  },
};

export const solarSystemsApi = {
  async getSystemsForUser(userId?: string): Promise<ApiResponse> {
    try {
      const path = userId ? `/systems/user/${encodeURIComponent(userId)}` : '/systems';
      const res = await fetch(`${API_BASE}${path}`, { headers: authHeaders() });
      return await res.json();
    } catch (err) {
      return { success: false, message: 'Could not fetch solar systems from server.' };
    }
  },

  async addSystem(systemData: any): Promise<ApiResponse> {
    try {
      const res = await fetch(`${API_BASE}/systems`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', ...authHeaders() },
        body: JSON.stringify(systemData),
      });
      return await res.json();
    } catch (err) {
      return { success: false, message: 'Could not save solar system to database.' };
    }
  },

  async updateSystem(id: string, updates: any): Promise<ApiResponse> {
    try {
      const res = await fetch(`${API_BASE}/systems/${id}`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json', ...authHeaders() },
        body: JSON.stringify(updates),
      });
      return await res.json();
    } catch (err) {
      return { success: false, message: 'Could not update system.' };
    }
  },

  async requestConnection(id: string, details: {
    inverterBrand: string;
    inverterSerial: string;
    connectionMethod: string;
    apiKeyOrToken: string;
    city?: string;
    latitude: number;
    longitude: number;
  }): Promise<ApiResponse> {
    try {
      const res = await fetch(`${API_BASE}/systems/${encodeURIComponent(id)}/request-connection`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json', ...authHeaders() },
        body: JSON.stringify(details),
      });
      return await res.json();
    } catch {
      return { success: false, message: 'Could not submit the inverter connection request.' };
    }
  },

  async deleteSystem(id: string): Promise<ApiResponse> {
    try {
      const res = await fetch(`${API_BASE}/systems/${id}`, {
        method: 'DELETE',
        headers: authHeaders(),
      });
      return await res.json();
    } catch {
      return { success: false, message: 'Could not delete system.' };
    }
  },

  async getTelemetryHistory(id: string, range: '24h' | '7d' | '30d'): Promise<ApiResponse> {
    try {
      const res = await fetch(`${API_BASE}/systems/${encodeURIComponent(id)}/telemetry?range=${range}`, { headers: authHeaders() });
      return await res.json();
    } catch {
      return { success: false, message: 'Could not load telemetry history.' };
    }
  },
  async getCurrentTelemetry(id: string): Promise<ApiResponse> {
    try {
      const res = await fetch(`${API_BASE}/systems/${encodeURIComponent(id)}/telemetry/current`, { headers: authHeaders() });
      return await res.json();
    } catch {
      return { success: false, message: 'Could not refresh live telemetry.' };
    }
  },

};

export const techniciansApi = {
  async getAll(): Promise<ApiResponse> {
    try {
      const res = await fetch(`${API_BASE}/technicians`, { headers: authHeaders() });
      return await res.json();
    } catch {
      return { success: false, message: 'Could not load technicians.' };
    }
  },
  async add(technician: object): Promise<ApiResponse> {
    try {
      const res = await fetch(`${API_BASE}/technicians`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', ...authHeaders() },
        body: JSON.stringify(technician),
      });
      return await res.json();
    } catch {
      return { success: false, message: 'Could not save technician.' };
    }
  },
  async update(id: string, updates: object): Promise<ApiResponse> {
    try {
      const res = await fetch(`${API_BASE}/technicians/${encodeURIComponent(id)}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json', ...authHeaders() },
        body: JSON.stringify(updates),
      });
      return await res.json();
    } catch {
      return { success: false, message: 'Could not update technician.' };
    }
  },
  async remove(id: string): Promise<ApiResponse> {
    try {
      const res = await fetch(`${API_BASE}/technicians/${encodeURIComponent(id)}`, { method: 'DELETE', headers: authHeaders() });
      return await res.json();
    } catch {
      return { success: false, message: 'Could not delete technician.' };
    }
  },
  async reset(): Promise<ApiResponse> {
    try {
      const res = await fetch(`${API_BASE}/technicians/reset`, { method: 'POST', headers: authHeaders() });
      return await res.json();
    } catch {
      return { success: false, message: 'Could not restore the technician directory.' };
    }
  },
};

export const alertsApi = {
  async getAll(): Promise<ApiResponse> {
    try {
      const res = await fetch(`${API_BASE}/alerts`, { headers: authHeaders() });
      return await res.json();
    } catch {
      return { success: false, message: 'Could not load alerts.' };
    }
  },
  async setRead(id: string, isRead: boolean): Promise<ApiResponse> {
    try {
      const res = await fetch(`${API_BASE}/alerts/${encodeURIComponent(id)}/read`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json', ...authHeaders() },
        body: JSON.stringify({ isRead }),
      });
      return await res.json();
    } catch {
      return { success: false, message: 'Could not update alert.' };
    }
  },
  async markAllRead(): Promise<ApiResponse> {
    try {
      const res = await fetch(`${API_BASE}/alerts/read-all`, { method: 'PATCH', headers: authHeaders() });
      return await res.json();
    } catch {
      return { success: false, message: 'Could not update alerts.' };
    }
  },
};

export const adminSystemsApi = {
  async getAllSystems(): Promise<ApiResponse> {
    try {
      const res = await fetch(`${API_BASE}/admin/systems`, { headers: authHeaders() });
      return await res.json();
    } catch {
      return { success: false, message: 'Could not fetch the system fleet.' };
    }
  },

  async getPendingConnections(): Promise<ApiResponse> {
    try {
      const res = await fetch(`${API_BASE}/admin/systems/pending`, { headers: authHeaders() });
      return await res.json();
    } catch {
      return { success: false, message: 'Could not fetch pending inverter connection requests.' };
    }
  },

  async reviewConnection(id: string, decision: { action: 'approve' | 'reject'; rejectionReason?: string }): Promise<ApiResponse> {
    try {
      const res = await fetch(`${API_BASE}/admin/systems/${encodeURIComponent(id)}/review`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json', ...authHeaders() },
        body: JSON.stringify(decision),
      });
      return await res.json();
    } catch {
      return { success: false, message: 'Could not review the inverter connection request.' };
    }
  },

};

export const databaseApi = {
  async getOverview(): Promise<ApiResponse> {
    try {
      const res = await fetch(`${API_BASE}/database/overview`, { headers: authHeaders() });
      return await res.json();
    } catch (err) {
      return { success: false, message: 'Could not fetch database stats.' };
    }
  },

  async reset(): Promise<ApiResponse> {
    try {
      const res = await fetch(`${API_BASE}/database/reset`, { method: 'POST', headers: authHeaders() });
      return await res.json();
    } catch (err) {
      return { success: false, message: 'Could not reset database.' };
    }
  },
};

export const serviceRequestsApi = {
  async getForUser(userId: string): Promise<ApiResponse> {
    try {
      const res = await fetch(`${API_BASE}/requests/user/${encodeURIComponent(userId)}`, { headers: authHeaders() });
      return await res.json();
    } catch {
      return { success: false, message: 'Could not load service requests.' };
    }
  },

  async create(request: Record<string, unknown>): Promise<ApiResponse> {
    try {
      const res = await fetch(`${API_BASE}/requests`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', ...authHeaders() },
        body: JSON.stringify(request),
      });
      return await res.json();
    } catch {
      return { success: false, message: 'Could not submit the service request.' };
    }
  },

  async updateStatus(id: string, status: string, note: string): Promise<ApiResponse> {
    try {
      const res = await fetch(`${API_BASE}/requests/${encodeURIComponent(id)}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json', ...authHeaders() },
        body: JSON.stringify({ status, note }),
      });
      return await res.json();
    } catch {
      return { success: false, message: 'Could not update the service request.' };
    }
  },
};

export const chatApi = {
  async askAssistant(query: string, language: string): Promise<{ reply: string; suggestions: string[]; isWarning?: boolean }> {
    try {
      const res = await fetch(`${API_BASE}/chat`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ query, language }),
      });
      const data = await res.json();
      if (data.success) {
        return {
          reply: data.reply,
          suggestions: data.suggestions,
          isWarning: data.isWarning,
        };
      }
    } catch (err) {
      console.warn('Backend chat API offline, using client brain fallback');
    }
    // Fallback import
    const { findChatbotResponse } = await import('../data/solarKnowledge');
    return findChatbotResponse(query, language as any);
  },
};
