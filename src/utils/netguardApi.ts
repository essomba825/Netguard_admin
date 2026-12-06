/**
 * NetGuard Central API Client (Admin NOC Platform)
 *
 * Configure VITE_NETGUARD_API_URL in .env.local (dev) or .env.production (build).
 * A saved runtime override is used only when no environment URL is configured.
 */

const ENV_URL = (import.meta as any).env?.VITE_NETGUARD_API_URL as string | undefined;

export function getBaseUrl(): string {
  const runtimeOverride = localStorage.getItem('netguard_api_url_override');
  return (ENV_URL || runtimeOverride || 'https://pelou.isroot.in:8444').replace(/\/$/, '');
}
/**
 * Turn a Django/DRF error response into a short French-readable message.
 */
async function describeError(response: Response): Promise<string> {
  try {
    const body = await response.json();
    if (typeof body === 'string') return body;
    if (body?.detail) return String(body.detail);
    if (body && typeof body === 'object') {
      const [field, value] = Object.entries(body)[0] || [];
      if (field) {
        const message = Array.isArray(value) ? value.join(' ') : String(value);
        return `${field} : ${message}`;
      }
    }
  } catch {
    // Response is not JSON (proxy error, HTML page, etc.).
  }
  return `Erreur ${response.status} — ${response.statusText || 'requête refusée'}`;
}

export class NetGuardAdminApi {
  static getAuthToken(): string | null {
    return localStorage.getItem('netguard_admin_token');
  }

  static setAuthToken(token: string) {
    localStorage.setItem('netguard_admin_token', token);
  }

  static async login(email: string, password: string): Promise<any> {
    const res = await this.request('auth/login/', {
      method: 'POST',
      body: JSON.stringify({ email, password }),
    });
    if (res.access) {
      this.setAuthToken(res.access);
      localStorage.setItem('netguard_admin_user', JSON.stringify(res.user));
    }
    return res;
  }

  static logout() {
    localStorage.removeItem('netguard_admin_token');
    localStorage.removeItem('netguard_admin_user');
  }

  static clearSession() {
    this.logout();
  }

  static getCurrentUser(): any | null {
    try {
      const stored = localStorage.getItem('netguard_admin_user');
      return stored ? JSON.parse(stored) : null;
    } catch {
      return null;
    }
  }

  static async request(endpoint: string, options: RequestInit = {}): Promise<any> {
    const token = this.getAuthToken();
    const headers = {
      'Content-Type': 'application/json',
      ...(token ? { 'Authorization': `Bearer ${token}` } : {}),
      ...(options.headers || {}),
    };

    const url = `${getBaseUrl()}/api/v1/${endpoint}`;
    
    try {
      const response = await fetch(url, { ...options, headers });
      if (!response.ok) {
        throw new Error(await describeError(response));
      }
      return await response.json();
    } catch (e) {
      console.warn(`NetGuard Admin API call to ${url} failed:`, e);
      throw e;
    }
  }

  static async getOverview(): Promise<any> {
    return this.request('monitoring/overview/');
  }

  static async getAuthenticatedUser(): Promise<any> {
    return this.request('auth/me/');
  }

  static async getIncidents(): Promise<any[]> {
    const res = await this.request('incidents/');
    return res.results || res;
  }

  static async getCustomers(): Promise<any[]> {
    const res = await this.request('customers/');
    return res.results || res;
  }

  static async getTechnicians(): Promise<any[]> {
    const res = await this.request('technicians/');
    return res.results || res;
  }

  static async getAssignments(): Promise<any[]> {
    const res = await this.request('technicians/assignments/');
    return res.results || res;
  }

  static async getPopNodes(): Promise<any[]> {
    const res = await this.request('customers/pop-nodes/');
    return res.results || res;
  }

  /**
   * Soft update of a customer record from the NOC "Clients" tab.
   * Only administrative fields (POP, CPE, offer, contact) are sent.
   */
  static async updateCustomer(customerId: string, payload: any): Promise<any> {
    return this.request(`customers/${customerId}/`, {
      method: 'PATCH',
      body: JSON.stringify(payload),
    });
  }

  static async createIncident(payload: any): Promise<any> {
    return this.request('incidents/', {
      method: 'POST',
      body: JSON.stringify(payload)
    });
  }

  static async updateIncidentStage(incidentId: string, stage: string): Promise<any> {
    return this.request(`incidents/${incidentId}/`, {
      method: 'PATCH',
      body: JSON.stringify({ stage })
    });
  }

  static async assignTechnician(incidentId: string, technicianId: string, notes = ''): Promise<any> {
    return this.request('technicians/assignments/', {
      method: 'POST',
      body: JSON.stringify({
        incident_id: incidentId,
        technician_id: technicianId,
        dispatch_notes: notes
      })
    });
  }

  static async addIncidentNote(incidentId: string, note: string): Promise<any> {
    return this.request(`incidents/${incidentId}/add-note/`, {
      method: 'POST',
      body: JSON.stringify({ note })
    });
  }

  /**
   * Single status entry point shared with the technician app.
   * Keeps incident stage, assignment, technician and chat aligned.
   */
  static async updateIncidentStatus(
    incidentId: string,
    status: 'CONFIRMED' | 'EN_ROUTE' | 'ON_SITE' | 'IN_PROGRESS' | 'RESOLVED',
    note?: string
  ): Promise<any> {
    return this.request(`incidents/${incidentId}/status/`, {
      method: 'POST',
      body: JSON.stringify({ status, note: note || '' })
    });
  }

  static async sendBroadcast(payload: {
    incident_id: string;
    channel: string;
    message: string;
  }): Promise<any> {
    return this.request('communications/send/', {
      method: 'POST',
      body: JSON.stringify(payload)
    });
  }

  static async getNotifications(): Promise<any[]> {
    const res = await this.request('communications/history/');
    return res.results || res;
  }

  static async getGatewaySentSMS(): Promise<any[]> {
    const res = await this.request('communications/gateway/logs/');
    return res.results || res;
  }
}
