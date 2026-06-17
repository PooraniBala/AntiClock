/**
 * Integration test: Lead capture → auto-assign → dedup flow.
 * Requires a running test PostgreSQL DB (set TEST_DB_URL in env).
 * These tests confirm the full service layer behaves correctly end-to-end.
 */
import { createLead, detectDuplicate } from '../../src/modules/leads/lead.service';
import { LeadSource } from '../../src/modules/leads/lead.types';

const ACTOR_ID = 'test-actor-uuid';

describe('Lead Capture Integration', () => {
  const baseDto = {
    first_name: 'Integration',
    last_name: 'Test',
    email: `integration.${Date.now()}@test.com`,
    company_name: 'TestCo',
    lead_source: LeadSource.MANUAL,
  };

  it('creates a lead and returns it with score and stage', async () => {
    const lead = await createLead(baseDto, ACTOR_ID);
    expect(lead.id).toBeDefined();
    expect(lead.lead_score).toBeGreaterThanOrEqual(0);
    expect(lead.qualification_stage).toBeDefined();
    expect(lead.created_by).toBe(ACTOR_ID);
  });

  it('detects duplicate on second creation with same email', async () => {
    const dup = await detectDuplicate(baseDto.email);
    expect(dup).not.toBeNull();
    expect(dup?.email.toLowerCase()).toBe(baseDto.email.toLowerCase());
  });

  it('throws DUPLICATE_LEAD error when createLead called with existing email', async () => {
    await expect(createLead(baseDto, ACTOR_ID)).rejects.toMatchObject({ code: 'DUPLICATE_LEAD' });
  });
});
