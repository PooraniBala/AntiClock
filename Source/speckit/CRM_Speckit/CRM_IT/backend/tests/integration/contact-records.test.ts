import request from 'supertest';
import app from '../../src/app';

const SALES_TOKEN = 'Bearer test-sales-executive-token';
const ADMIN_TOKEN = 'Bearer test-admin-token';
const TEST_ACCOUNT_ID = '11111111-1111-1111-1111-111111111111';

describe('Integration: Contact Records (US1)', () => {
  describe('Create → Read → Search', () => {
    let contactId: string;
    const unique = Date.now().toString();

    it('creates a contact successfully', async () => {
      const res = await request(app)
        .post('/api/v1/contacts')
        .set('Authorization', SALES_TOKEN)
        .send({
          first_name: 'Integration',
          last_name: 'Test',
          email: `integration.${unique}@test.com`,
          designation: 'CTO',
          timezone: 'Asia/Kolkata',
        });
      expect(res.status).toBe(201);
      contactId = res.body.id;
    });

    it('retrieves the full contact with accounts array', async () => {
      const res = await request(app)
        .get(`/api/v1/contacts/${contactId}`)
        .set('Authorization', SALES_TOKEN);
      expect(res.status).toBe(200);
      expect(res.body.first_name).toBe('Integration');
      expect(Array.isArray(res.body.accounts)).toBe(true);
    });

    it('finds the contact via search', async () => {
      const res = await request(app)
        .get('/api/v1/contacts?search=Integration')
        .set('Authorization', SALES_TOKEN);
      expect(res.status).toBe(200);
      expect(res.body.data.some((c: any) => c.id === contactId)).toBe(true);
    });
  });

  describe('Duplicate → Merge (history preserved)', () => {
    let sourceId: string;
    let targetId: string;
    const unique = Date.now().toString();

    it('creates source and target contacts', async () => {
      const src = await request(app)
        .post('/api/v1/contacts')
        .set('Authorization', SALES_TOKEN)
        .send({ first_name: 'Dup', last_name: 'Source', email: `src.${unique}@test.com` });
      const tgt = await request(app)
        .post('/api/v1/contacts')
        .set('Authorization', SALES_TOKEN)
        .send({ first_name: 'Dup', last_name: 'Target', email: `tgt.${unique}@test.com` });
      sourceId = src.body.id;
      targetId = tgt.body.id;
      expect(sourceId).toBeDefined();
      expect(targetId).toBeDefined();
    });

    it('rejects duplicate email on second create', async () => {
      const res = await request(app)
        .post('/api/v1/contacts')
        .set('Authorization', SALES_TOKEN)
        .send({ first_name: 'X', last_name: 'Y', email: `src.${unique}@test.com` });
      expect(res.status).toBe(409);
      expect(res.body.error).toBe('DUPLICATE_CONTACT');
    });

    it('merges source into target and archives source', async () => {
      const res = await request(app)
        .post(`/api/v1/contacts/${sourceId}/merge`)
        .set('Authorization', SALES_TOKEN)
        .send({ target_contact_id: targetId });
      expect(res.status).toBe(200);
      expect(res.body.id).toBe(targetId);
    });

    it('source contact is archived after merge', async () => {
      const res = await request(app)
        .get(`/api/v1/contacts/${sourceId}`)
        .set('Authorization', SALES_TOKEN);
      expect(res.body.status).toBe('ARCHIVED');
    });
  });

  describe('Account link + role tag', () => {
    let contactId: string;
    const unique = Date.now().toString();

    beforeAll(async () => {
      const res = await request(app)
        .post('/api/v1/contacts')
        .set('Authorization', SALES_TOKEN)
        .send({ first_name: 'Acct', last_name: 'Link', email: `acctlink.${unique}@test.com` });
      contactId = res.body.id;
    });

    it('links contact to account with role DECISION_MAKER', async () => {
      const res = await request(app)
        .post(`/api/v1/contacts/${contactId}/accounts`)
        .set('Authorization', SALES_TOKEN)
        .send({ account_id: TEST_ACCOUNT_ID, role_tag: 'DECISION_MAKER' });
      expect(res.status).toBe(201);
    });

    it('returns account in contact detail', async () => {
      const res = await request(app)
        .get(`/api/v1/contacts/${contactId}`)
        .set('Authorization', SALES_TOKEN);
      const link = res.body.accounts.find((a: any) => a.account_id === TEST_ACCOUNT_ID);
      expect(link).toBeDefined();
      expect(link.role_tag).toBe('DECISION_MAKER');
    });

    it('updates role tag to INFLUENCER', async () => {
      const res = await request(app)
        .patch(`/api/v1/contacts/${contactId}/accounts/${TEST_ACCOUNT_ID}`)
        .set('Authorization', SALES_TOKEN)
        .send({ role_tag: 'INFLUENCER' });
      expect(res.status).toBe(200);
    });
  });

  describe('RBAC enforcement', () => {
    let contactId: string;
    const unique = Date.now().toString();

    beforeAll(async () => {
      const res = await request(app)
        .post('/api/v1/contacts')
        .set('Authorization', SALES_TOKEN)
        .send({ first_name: 'RBAC', last_name: 'Test', email: `rbac.${unique}@test.com` });
      contactId = res.body.id;
    });

    it('blocks Sales Executive from archiving', async () => {
      const res = await request(app)
        .delete(`/api/v1/contacts/${contactId}`)
        .set('Authorization', SALES_TOKEN);
      expect(res.status).toBe(403);
    });

    it('allows CRM Admin to archive', async () => {
      const res = await request(app)
        .delete(`/api/v1/contacts/${contactId}`)
        .set('Authorization', ADMIN_TOKEN);
      expect(res.status).toBe(200);
      expect(res.body.status).toBe('ARCHIVED');
    });

    it('blocks Sales Executive from unmatched-emails', async () => {
      const res = await request(app)
        .get('/api/v1/unmatched-emails')
        .set('Authorization', SALES_TOKEN);
      expect(res.status).toBe(403);
    });

    it('allows CRM Admin to view unmatched-emails', async () => {
      const res = await request(app)
        .get('/api/v1/unmatched-emails')
        .set('Authorization', ADMIN_TOKEN);
      expect(res.status).toBe(200);
    });
  });

  describe('Append-only activity enforcement', () => {
    let contactId: string;
    let activityId: string;
    const unique = Date.now().toString();

    beforeAll(async () => {
      const c = await request(app)
        .post('/api/v1/contacts')
        .set('Authorization', SALES_TOKEN)
        .send({ first_name: 'Act', last_name: 'Immutable', email: `act.${unique}@test.com` });
      contactId = c.body.id;
      const a = await request(app)
        .post(`/api/v1/contacts/${contactId}/activities`)
        .set('Authorization', SALES_TOKEN)
        .send({ interaction_type: 'NOTE', occurred_at: new Date().toISOString(), detail: 'Test note' });
      activityId = a.body.id;
    });

    it('blocks DELETE on activity', async () => {
      const res = await request(app)
        .delete(`/api/v1/contacts/${contactId}/activities/${activityId}`)
        .set('Authorization', ADMIN_TOKEN);
      expect(res.status).toBe(405);
    });

    it('blocks PATCH on activity', async () => {
      const res = await request(app)
        .patch(`/api/v1/contacts/${contactId}/activities/${activityId}`)
        .set('Authorization', ADMIN_TOKEN)
        .send({ detail: 'changed' });
      expect(res.status).toBe(405);
    });
  });
});
