import request from 'supertest';
import app from '../../src/app';

const AM_TOKEN = 'test-account-manager-token';
const ADMIN_TOKEN = 'test-admin-token';
const BASE = '/api/v1/accounts';

async function createTestAccount() {
  const res = await request(app)
    .post(BASE)
    .set('Authorization', `Bearer ${AM_TOKEN}`)
    .send({ name: 'Notes Test Corp', account_type: 'CUSTOMER', owner_id: '00000000-0000-0000-0000-000000000002' });
  return res.body.id as string;
}

describe('POST /api/v1/accounts/:id/notes', () => {
  let accountId: string;

  beforeAll(async () => { accountId = await createTestAccount(); });

  it('201 creates account note', async () => {
    const res = await request(app)
      .post(`${BASE}/${accountId}/notes`)
      .set('Authorization', `Bearer ${AM_TOKEN}`)
      .send({ content: 'Renewal meeting scheduled.' });
    expect(res.status).toBe(201);
    expect(res.body).toHaveProperty('id');
    expect(res.body.content).toBe('Renewal meeting scheduled.');
    expect(res.body.account_id).toBe(accountId);
  });

  it('422 on empty content', async () => {
    const res = await request(app)
      .post(`${BASE}/${accountId}/notes`)
      .set('Authorization', `Bearer ${AM_TOKEN}`)
      .send({ content: '' });
    expect(res.status).toBe(422);
  });

  it('405 DELETE on note returns METHOD_NOT_ALLOWED', async () => {
    const noteRes = await request(app)
      .post(`${BASE}/${accountId}/notes`)
      .set('Authorization', `Bearer ${AM_TOKEN}`)
      .send({ content: 'To be not-deleted.' });
    const noteId = noteRes.body.id;
    const res = await request(app)
      .delete(`${BASE}/${accountId}/notes/${noteId}`)
      .set('Authorization', `Bearer ${ADMIN_TOKEN}`);
    expect(res.status).toBe(405);
    expect(res.body.error).toBe('METHOD_NOT_ALLOWED');
  });

  it('405 PUT on note returns METHOD_NOT_ALLOWED', async () => {
    const res = await request(app)
      .put(`${BASE}/${accountId}/notes/some-id`)
      .set('Authorization', `Bearer ${ADMIN_TOKEN}`)
      .send({ content: 'Updated' });
    expect(res.status).toBe(405);
  });
});

describe('GET /api/v1/accounts/:id/notes', () => {
  let accountId: string;

  beforeAll(async () => {
    accountId = await createTestAccount();
    await request(app)
      .post(`${BASE}/${accountId}/notes`)
      .set('Authorization', `Bearer ${AM_TOKEN}`)
      .send({ content: 'First note' });
  });

  it('200 returns paginated notes', async () => {
    const res = await request(app)
      .get(`${BASE}/${accountId}/notes`)
      .set('Authorization', `Bearer ${AM_TOKEN}`);
    expect(res.status).toBe(200);
    expect(Array.isArray(res.body.data)).toBe(true);
    expect(res.body.total).toBeGreaterThan(0);
  });
});

describe('GET /api/v1/accounts/:id/activities', () => {
  let accountId: string;

  beforeAll(async () => {
    accountId = await createTestAccount();
    await request(app)
      .post(`${BASE}/${accountId}/notes`)
      .set('Authorization', `Bearer ${AM_TOKEN}`)
      .send({ content: 'Activity timeline note' });
  });

  it('200 returns timeline with ACCOUNT_NOTE entries', async () => {
    const res = await request(app)
      .get(`${BASE}/${accountId}/activities`)
      .set('Authorization', `Bearer ${AM_TOKEN}`);
    expect(res.status).toBe(200);
    expect(Array.isArray(res.body.data)).toBe(true);
    const note = res.body.data.find((e: { source: string }) => e.source === 'ACCOUNT_NOTE');
    expect(note).toBeDefined();
  });
});

describe('GET /api/v1/accounts/:id — engagement_score field', () => {
  it('returns engagement_score in account detail', async () => {
    const id = await createTestAccount();
    const res = await request(app)
      .get(`${BASE}/${id}`)
      .set('Authorization', `Bearer ${AM_TOKEN}`);
    expect(res.status).toBe(200);
    expect(['HIGH', 'MEDIUM', 'LOW']).toContain(res.body.engagement_score);
    expect(res.body).toHaveProperty('days_since_last_interaction');
  });
});
