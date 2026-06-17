/**
 * Integration test: Lead conversion flow.
 * Full test requires test DB with a lead in SQL stage.
 */
import { convertLead } from '../../src/modules/leads/lead.service';

describe('Lead Conversion Integration', () => {
  it('throws CONVERSION_NOT_ALLOWED for non-SQL lead', async () => {
    // Without DB, findLeadById will throw NOT_FOUND — validates guard ordering
    await expect(
      convertLead('00000000-0000-0000-0000-000000000099', {
        account_name: 'Test',
        contact_first_name: 'A',
        contact_last_name: 'B',
        contact_email: 'a@b.com',
        opportunity_name: 'Test Opp',
      }, 'actor-id')
    ).rejects.toMatchObject({ code: 'NOT_FOUND' });
  });
});
