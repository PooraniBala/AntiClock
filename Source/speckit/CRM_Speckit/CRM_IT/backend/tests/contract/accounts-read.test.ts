import request from 'supertest';
import app from '../../src/app';

const AM_TOKEN = 'test-account-manager-token';
const SE_TOKEN = 'test-sales-executive-token';
const BASE = '/api/v1/accounts';

describe('GET /api/v1/accounts', () => {
  it('200 returns paginated list', async () => {
    const res = await request(app)
      .get(BASE)
      .set('Authorization', `Bearer ${AM_TOKEN}`);
    expect(res.status).toBe(200);
    expect(res.body).toHaveProperty('data');
    expect(Array.isArray(res.body.data)).toBe(true);
    expect(res.body).toHaveProperty('total');
    expect(res.body).toHaveProperty('page');
    expect(res.body).toHaveProperty('limit');
  });

  it('200 filters by account_type', async () => {
    const res = await request(app)
      .get(`${BASE}?account_type=CUSTOMER`)
      .set('Authorization', `Bearer ${AM_TOKEN}`);
    expect(res.status).toBe(200);
    res.body.data.forEach((a: { account_type: string }) => {
      expect(a.account_type).toBe('CUSTOMER');
    });
  });

  it('200 search by name query', async () => {
    const res = await request(app)
      .get(`${BASE}?q=Acme`)
      .set('Authorization', `Bearer ${AM_TOKEN}`);
    expect(res.status).toBe(200);
  });

  it('401 without token', async () => {
    const res = await request(app).get(BASE);
    expect(res.status).toBe(401);
  });
});

describe('GET /api/v1/accounts/:id', () => {
  let accountId: string;

  beforeAll(async () => {
    const res = await request(app)
      .post(BASE)
      .set('Authorization', `Bearer ${AM_TOKEN}`)
      .send({ name: 'Read Test Corp', account_type: 'CUSTOMER', owner_id: '00000000-0000-0000-0000-000000000002' });
    accountId = res.body.id;
  });

  it('200 returns account with engagement fields', async () => {
    const res = await request(app)
      .get(`${BASE}/${accountId}`)
      .set('Authorization', `Bearer ${AM_TOKEN}`);
    expect(res.status).toBe(200);
    expect(res.body.id).toBe(accountId);
    expect(res.body).toHaveProperty('engagement_score');
    expect(res.body).toHaveProperty('days_since_last_interaction');
  });

  it('404 on unknown id', async () => {
    const res = await request(app)
      .get(`${BASE}/00000000-0000-0000-0000-000000000099`)
      .set('Authorization', `Bearer ${AM_TOKEN}`);
    expect(res.status).toBe(404);
  });

  it('200 SE can read account', async () => {
    const res = await request(app)
      .get(`${BASE}/${accountId}`)
      .set('Authorization', `Bearer ${SE_TOKEN}`);
    expect(res.status).toBe(200);
  });
});

describe('PATCH /api/v1/accounts/:id', () => {
  let accountId: string;

  beforeAll(async () => {
    const res = await request(app)
      .post(BASE)
      .set('Authorization', `Bearer ${AM_TOKEN}`)
      .send({ name: 'Patch Test Corp', account_type: 'PROSPECT', owner_id: '00000000-0000-0000-0000-000000000002' });
    accountId = res.body.id;
  });

  it('200 AM can update account fields', async () => {
    const res = await request(app)
      .patch(`${BASE}/${accountId}`)
      .set('Authorization', `Bearer ${AM_TOKEN}`)
      .send({ industry: 'IT Services' });
    expect(res.status).toBe(200);
    expect(res.body.industry).toBe('IT Services');
  });

  it('403 SE cannot edit another owners account', async () => {
    const res = await request(app)
      .patch(`${BASE}/${accountId}`)
      .set('Authorization', `Bearer ${SE_TOKEN}`)
      .send({ industry: 'Finance' });
    expect(res.status).toBe(403);
  });

  it('404 on unknown id', async () => {
    const res = await request(app)
      .patch(`${BASE}/00000000-0000-0000-0000-000000000099`)
      .set('Authorization', `Bearer ${AM_TOKEN}`)
      .send({ industry: 'Banking' });
    expect(res.status).toBe(404);
  });
});
