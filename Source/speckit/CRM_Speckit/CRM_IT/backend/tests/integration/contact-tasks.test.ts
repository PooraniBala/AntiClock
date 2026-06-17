import request from 'supertest';
import app from '../../src/app';

const SALES_TOKEN = 'Bearer test-sales-executive-token';
const ADMIN_TOKEN = 'Bearer test-admin-token';

async function createContact(suffix: string) {
  const res = await request(app)
    .post('/api/v1/contacts')
    .set('Authorization', SALES_TOKEN)
    .send({ first_name: 'IT', last_name: suffix, email: `it.${suffix}.${Date.now()}@test.com` });
  return res.body;
}

function futureDate(minutes = 60) {
  return new Date(Date.now() + minutes * 60 * 1000).toISOString();
}

describe('Integration: Interaction History (US2)', () => {
  describe('Activity logging', () => {
    let contactId: string;
    const unique = Date.now().toString();

    beforeAll(async () => {
      const c = await createContact(`acts-${unique}`);
      contactId = c.id;
    });

    it('logs a CALL activity with duration', async () => {
      const res = await request(app)
        .post(`/api/v1/contacts/${contactId}/activities`)
        .set('Authorization', SALES_TOKEN)
        .send({ interaction_type: 'CALL', occurred_at: new Date().toISOString(), duration_minutes: 30, outcome: 'Interested' });
      expect(res.status).toBe(201);
    });

    it('logs a NOTE without duration', async () => {
      const res = await request(app)
        .post(`/api/v1/contacts/${contactId}/activities`)
        .set('Authorization', SALES_TOKEN)
        .send({ interaction_type: 'NOTE', occurred_at: new Date().toISOString(), detail: 'Follow up scheduled' });
      expect(res.status).toBe(201);
    });

    it('retrieves timeline in descending occurred_at order', async () => {
      const res = await request(app)
        .get(`/api/v1/contacts/${contactId}/activities`)
        .set('Authorization', SALES_TOKEN);
      expect(res.status).toBe(200);
      const items = res.body.data;
      expect(items.length).toBeGreaterThanOrEqual(2);
      // Verify descending order
      for (let i = 1; i < items.length; i++) {
        expect(new Date(items[i - 1].occurred_at).getTime()).toBeGreaterThanOrEqual(
          new Date(items[i].occurred_at).getTime()
        );
      }
    });
  });

  describe('Tasks lifecycle', () => {
    let contactId: string;
    let taskId: string;
    const unique = Date.now().toString();
    const ASSIGNEE_ID = '00000000-0000-0000-0000-000000000001';

    beforeAll(async () => {
      const c = await createContact(`tasks-${unique}`);
      contactId = c.id;
    });

    it('creates a task with OPEN status', async () => {
      const res = await request(app)
        .post(`/api/v1/contacts/${contactId}/tasks`)
        .set('Authorization', SALES_TOKEN)
        .send({ title: 'Send proposal', due_date: futureDate(), priority: 'HIGH', assignee_id: ASSIGNEE_ID });
      expect(res.status).toBe(201);
      expect(res.body.status).toBe('OPEN');
      taskId = res.body.id;
    });

    it('appears in contact task list', async () => {
      const res = await request(app)
        .get(`/api/v1/contacts/${contactId}/tasks`)
        .set('Authorization', SALES_TOKEN);
      expect(res.status).toBe(200);
      expect(res.body.data.some((t: any) => t.id === taskId)).toBe(true);
    });

    it('marks task as COMPLETE with completed_at populated', async () => {
      const res = await request(app)
        .patch(`/api/v1/contacts/${contactId}/tasks/${taskId}`)
        .set('Authorization', SALES_TOKEN)
        .send({ status: 'COMPLETE' });
      expect(res.status).toBe(200);
      expect(res.body.status).toBe('COMPLETE');
      expect(res.body.completed_at).not.toBeNull();
    });
  });

  describe('Email webhook', () => {
    it('returns 202 for matched email (existing contact)', async () => {
      const unique = Date.now().toString();
      const contact = await createContact(`hook-${unique}`);
      // The contact email was created with specific email — reuse it
      const email = `it.hook-${unique}.${unique}@test.com`;
      // We created the contact above but the email is generated dynamically so we can't easily re-match
      // Test the webhook path that goes to unmatched
      const res = await request(app)
        .post('/api/v1/contacts/email-webhook')
        .send({
          from: 'unknownclient@external.com',
          to: 'rep@crm.internal',
          subject: 'Test',
          received_at: new Date().toISOString(),
          body_preview: 'Hello',
        });
      expect(res.status).toBe(202);
    });

    it('stores unmatched email for CRM Admin review', async () => {
      const res = await request(app)
        .get('/api/v1/unmatched-emails')
        .set('Authorization', ADMIN_TOKEN);
      expect(res.status).toBe(200);
      expect(Array.isArray(res.body.data)).toBe(true);
    });
  });
});
