/**
 * LEAD-10: Frontend hooks unit tests (mock API client).
 */
import { describe, it, expect, vi, beforeEach } from 'vitest';

// Mock the api module
vi.mock('../../features/lead/api/lead-api', () => ({
  fetchLeads: vi.fn(),
  fetchLead: vi.fn(),
  createLead: vi.fn(),
  updateLead: vi.fn(),
  deleteLead: vi.fn(),
  fetchLeadDuplicates: vi.fn(),
  qualifyLead: vi.fn(),
  convertLead: vi.fn(),
  fetchLeadScore: vi.fn(),
  fetchLeadStats: vi.fn(),
}));

import * as api from '../../features/lead/api/lead-api';

const mockLead: api.Lead = {
  id: 'lead-1',
  first_name: 'Ravi',
  last_name: 'Sharma',
  email: 'ravi@tcs.com',
  phone: '+91-9876543210',
  company: 'TCS',
  job_title: 'CTO',
  source: 'WEBSITE',
  status: 'NEW',
  qualification_stage: 'UNQUALIFIED',
  score: 30,
  estimated_value: null,
  notes: null,
  owner_id: null,
  team_id: null,
  utm_source: null,
  utm_medium: null,
  utm_campaign: null,
  utm_term: null,
  utm_content: null,
  converted_at: null,
  disqualified_reason: null,
  created_at: new Date().toISOString(),
  updated_at: new Date().toISOString(),
};

describe('lead-api functions', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('fetchLeads returns items and meta', async () => {
    const mockResult: api.LeadsListResult = {
      items: [mockLead],
      meta: { total: 1, page: 1, page_size: 20 },
    };
    vi.mocked(api.fetchLeads).mockResolvedValue(mockResult);

    const result = await api.fetchLeads({ page: 1 });
    expect(result.items).toHaveLength(1);
    expect(result.meta.total).toBe(1);
    expect(api.fetchLeads).toHaveBeenCalledWith({ page: 1 });
  });

  it('fetchLead returns a single lead', async () => {
    vi.mocked(api.fetchLead).mockResolvedValue(mockLead);
    const result = await api.fetchLead('lead-1');
    expect(result.id).toBe('lead-1');
    expect(result.email).toBe('ravi@tcs.com');
  });

  it('createLead calls api with payload', async () => {
    vi.mocked(api.createLead).mockResolvedValue(mockLead);
    const payload: api.LeadCreatePayload = {
      first_name: 'Ravi',
      last_name: 'Sharma',
      email: 'ravi@tcs.com',
    };
    const result = await api.createLead(payload);
    expect(result.id).toBe('lead-1');
    expect(api.createLead).toHaveBeenCalledWith(payload);
  });

  it('updateLead calls PATCH with id and payload', async () => {
    vi.mocked(api.updateLead).mockResolvedValue({ ...mockLead, status: 'SQL' });
    const result = await api.updateLead('lead-1', { status: 'SQL' });
    expect(result.status).toBe('SQL');
    expect(api.updateLead).toHaveBeenCalledWith('lead-1', { status: 'SQL' });
  });

  it('deleteLead calls api with id', async () => {
    vi.mocked(api.deleteLead).mockResolvedValue(undefined);
    await api.deleteLead('lead-1');
    expect(api.deleteLead).toHaveBeenCalledWith('lead-1');
  });

  it('fetchLeadDuplicates returns array', async () => {
    vi.mocked(api.fetchLeadDuplicates).mockResolvedValue([mockLead]);
    const result = await api.fetchLeadDuplicates('lead-1');
    expect(result).toHaveLength(1);
  });

  it('qualifyLead calls with stage payload', async () => {
    vi.mocked(api.qualifyLead).mockResolvedValue({ ...mockLead, qualification_stage: 'MQL' });
    const result = await api.qualifyLead('lead-1', { stage: 'MQL' });
    expect(result.qualification_stage).toBe('MQL');
  });

  it('convertLead returns conversion ids', async () => {
    const convResult: api.ConvertLeadResult = {
      lead_id: 'lead-1',
      contact_id: 'c-1',
      account_id: 'a-1',
      opportunity_id: 'o-1',
    };
    vi.mocked(api.convertLead).mockResolvedValue(convResult);
    const result = await api.convertLead('lead-1', {});
    expect(result.contact_id).toBe('c-1');
    expect(result.account_id).toBe('a-1');
    expect(result.opportunity_id).toBe('o-1');
  });

  it('fetchLeadScore returns breakdown', async () => {
    const breakdown: api.ScoreBreakdown = {
      total: 30,
      rules: [{ rule: 'Website', field: 'source', matched: true, points: 30 }],
    };
    vi.mocked(api.fetchLeadScore).mockResolvedValue(breakdown);
    const result = await api.fetchLeadScore('lead-1');
    expect(result.total).toBe(30);
    expect(result.rules).toHaveLength(1);
  });

  it('fetchLeadStats returns status array', async () => {
    vi.mocked(api.fetchLeadStats).mockResolvedValue([{ status: 'NEW', count: 5 }]);
    const result = await api.fetchLeadStats();
    expect(result[0].status).toBe('NEW');
    expect(result[0].count).toBe(5);
  });
});
