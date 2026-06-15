/**
 * Integration API client — INTG-1..11
 */
import apiClient from '../../../lib/apiClient';

export interface IntegrationConnection {
  id: string;
  provider: string;
  status: 'CONNECTED' | 'DISCONNECTED' | 'ERROR' | 'PENDING';
  connected: boolean;
  lastSyncAt: string | null;
  tokenExpiresAt: string | null;
  errorMessage: string | null;
  config: Record<string, unknown> | null;
}

export interface ConnectPayload {
  provider: string;
  access_token: string;
  refresh_token?: string;
  token_expires_at?: string;
  config?: Record<string, unknown>;
}

export interface EmailSendPayload {
  provider: string;
  to: string[];
  subject: string;
  body: string;
  contact_id?: string;
}

export const integrationApi = {
  listConnections: async (): Promise<IntegrationConnection[]> => {
    const res = await apiClient.get<{ data: IntegrationConnection[] }>('/api/v1/integrations');
    return res.data.data;
  },

  getStatus: async (provider: string): Promise<IntegrationConnection> => {
    const res = await apiClient.get<{ data: IntegrationConnection }>(
      `/api/v1/integrations/${provider}/status`
    );
    return res.data.data;
  },

  connect: async (payload: ConnectPayload): Promise<IntegrationConnection> => {
    const res = await apiClient.post<{ data: IntegrationConnection }>(
      '/api/v1/integrations/connect',
      payload
    );
    return res.data.data;
  },

  disconnect: async (provider: string): Promise<void> => {
    await apiClient.post('/api/v1/integrations/disconnect', { provider });
  },

  sendEmail: async (payload: EmailSendPayload): Promise<unknown> => {
    const res = await apiClient.post('/api/v1/integrations/email/send', payload);
    return res.data.data;
  },

  sendSlackNotification: async (channel: string, text: string): Promise<unknown> => {
    const res = await apiClient.post('/api/v1/integrations/slack/notify', { channel, text });
    return res.data.data;
  },

  sendSms: async (provider: string, to: string, body: string, crm_contact_id?: string): Promise<unknown> => {
    const res = await apiClient.post('/api/v1/integrations/sms/send', {
      provider,
      to,
      body,
      crm_contact_id,
    });
    return res.data.data;
  },
};
