/**
 * NetGuard Central API Client (Admin NOC Platform)
 *
 * Configure VITE_NETGUARD_API_URL in .env.local (dev) or .env.production (build).
 * A saved runtime override is used only when no environment URL is configured.
 */

const ENV_URL = (import.meta as any).env?.VITE_NETGUARD_API_URL as string | undefined;

export function getBaseUrl(): string {
  const runtimeOverride = localStorage.getItem('netguard_api_url_override');
  return (ENV_URL || runtimeOverride || 'https://costeaud.alwaysdata.net').replace(/\/$/, '');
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

  static getRefreshToken(): string | null {
    return localStorage.getItem('netguard_admin_refresh_token');
  }

  static setRefreshToken(token: string) {
    localStorage.setItem('netguard_admin_refresh_token', token);
  }

  static refreshPromise: Promise<boolean> | null = null;

  static async login(email: string, password: string): Promise<any> {
    const res = await this.request('auth/login/', {
      method: 'POST',
      body: JSON.stringify({ email, password }),
    });
    if (res.access) {
      this.setAuthToken(res.access);
      if (res.refresh) this.setRefreshToken(res.refresh);
      localStorage.setItem('netguard_admin_user', JSON.stringify(res.user));
    }
    return res;
  }

  static logout() {
    localStorage.removeItem('netguard_admin_token');
    localStorage.removeItem('netguard_admin_refresh_token');
    localStorage.removeItem('netguard_admin_user');
  }

  static async refreshSession(): Promise<boolean> {
    if (this.refreshPromise) return this.refreshPromise;

    this.refreshPromise = (async () => {
      const refresh = this.getRefreshToken();
      if (!refresh) return false;

      try {
        const response = await fetch(`${getBaseUrl()}/api/v1/auth/refresh/`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ refresh })
        });
        if (!response.ok) {
          this.logout();
          return false;
        }
        const data = await response.json();
        if (!data.access) {
          this.logout();
          return false;
        }
        this.setAuthToken(data.access);
        if (data.refresh) this.setRefreshToken(data.refresh);
        return true;
      } catch {
        return false;
      } finally {
        this.refreshPromise = null;
      }
    })();

    return this.refreshPromise;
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
      if (response.status === 401 && endpoint !== 'auth/login/' && endpoint !== 'auth/refresh/') {
        const refreshed = await this.refreshSession();
        if (refreshed) return this.request(endpoint, options);
      }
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

  static async planCopilotAction(
    message: string,
    history: Array<{ role: 'user' | 'assistant'; content: string }>
  ): Promise<any> {
    return this.request('ai/copilot/', {
      method: 'POST',
      body: JSON.stringify({ message, history })
    });
  }

  static async executeCopilotAction(actionId: string): Promise<any> {
    return this.request('ai/copilot/execute/', {
      method: 'POST',
      body: JSON.stringify({ actionId, approved: true })
    });
  }

  static async draftNotification(payload: {
    incidentTitle: string;
    incidentNumber: string;
    stage: string;
    region: string;
    etaMinutes: number;
    channel: 'SMS' | 'WHATSAPP' | 'EMAIL' | 'APP_PUSH';
  }): Promise<{ draft: string; provider: string }> {
    return this.request('ai/draft-notification/', {
      method: 'POST',
      body: JSON.stringify(payload)
    });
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
    channel: 'SMS' | 'WHATSAPP' | 'EMAIL' | 'APP_PUSH';
    message: string;
    audience: 'ALL' | 'B2B' | 'B2C';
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

  static async getAnnouncements(): Promise<any[]> {
    const res = await this.request('communications/announcements/');
    return res.results || res;
  }

  static async createAnnouncement(payload: any): Promise<any> {
    return this.request('communications/announcements/', {
      method: 'POST',
      body: JSON.stringify(payload)
    });
  }

  static async updateAnnouncement(announcementId: string, payload: any): Promise<any> {
    return this.request(`communications/announcements/${announcementId}/`, {
      method: 'PATCH',
      body: JSON.stringify(payload)
    });
  }

  static async deleteAnnouncement(announcementId: string): Promise<any> {
    return this.request(`communications/announcements/${announcementId}/`, {
      method: 'DELETE'
    });
  }

  static async getBillingPlans(): Promise<any[]> {
    const res = await this.request('billing/plans/');
    return res.results || res;
  }

  static async createBillingPlan(payload: any): Promise<any> {
    return this.request('billing/plans/', {
      method: 'POST',
      body: JSON.stringify(payload)
    });
  }

  static async updateBillingPlan(planId: string, payload: any): Promise<any> {
    return this.request(`billing/plans/${planId}/`, {
      method: 'PATCH',
      body: JSON.stringify(payload)
    });
  }

  static async getInvoices(): Promise<any[]> {
    const res = await this.request('billing/invoices/');
    return res.results || res;
  }

  static async createInvoice(payload: any): Promise<any> {
    return this.request('billing/invoices/', {
      method: 'POST',
      body: JSON.stringify(payload)
    });
  }

  static async generateMonthlyInvoices(): Promise<any> {
    return this.request('billing/invoices/generate-monthly/', {
      method: 'POST',
      body: JSON.stringify({})
    });
  }

  static async getPayments(): Promise<any[]> {
    const res = await this.request('billing/payments/');
    return res.results || res;
  }

  static async confirmPayment(paymentId: string, transactionId = ''): Promise<any> {
    return this.request(`billing/payments/${paymentId}/confirm/`, {
      method: 'POST',
      body: JSON.stringify({ transaction_id: transactionId })
    });
  }

  static async rejectPayment(paymentId: string, note = ''): Promise<any> {
    return this.request(`billing/payments/${paymentId}/reject/`, {
      method: 'POST',
      body: JSON.stringify({ note })
    });
  }

  static async getGatewaySentSMS(): Promise<any[]> {
    const res = await this.request('communications/gateway/logs/');
    return res.results || res;
  }
}
