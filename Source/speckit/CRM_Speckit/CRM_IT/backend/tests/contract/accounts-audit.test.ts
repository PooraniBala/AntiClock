import request from 'supertest';
import app from '../../src/app';

const AM_TOKEN = 'test-account-manager-token';
const SE_TOKEN = 'test-sales-executive-token';
const ADMIN_TOKEN = 'test-admin-token';
const BASE = '/api/v1/accounts';

describe('GET /api/v1/accounts/:id/audit-log', () => {
  let accountId: string;

  beforeAll(async () => {
    const res = await request(app)
      .post(BASE)
      .set('Authorization', `Bearer ${AM_TOKEN}`)
      .send({ name: 'Audit Test Corp', account_type: 'CUSTOMER', owner_id: '00000000-0000-0000-0000-000000000002' });
    accountId = res.body.id;
    // Make a change to generate audit entries
    await request(app)
      .patch(`${BASE}/${accountId}`)
      .set('Authorization', `Bearer ${AM_TOKEN}`)
      .send({ industry: 'IT Services' });
  });

  it('200 AM can view audit log', async () => {
    const res = await request(app)
      .get(`${BASE}/${accountId}/audit-log`)
      .set('Authorization', `Bearer ${AM_TOKEN}`);
    expect(res.status).toBe(200);
    expect(Array.isArray(res.body.data)).toBe(true);
    expect(res.body).toHaveProperty('total');
    if (res.body.data.length > 0) {
      expect(res.body.data[0]).toHaveProperty('field_name');
      expect(res.body.data[0]).toHaveProperty('changed_at');
    }
  });

  it('403 SE cannot view audit log', async () => {
    const res = await request(app)
      .get(`${BASE}/${accountId}/audit-log`)
      .set('Authorization', `Bearer ${SE_TOKEN}`);
    expect(res.status).toBe(403);
  });

  it('404 on unknown account', async () => {
    const res = await request(app)
      .get(`${BASE}/00000000-0000-0000-0000-000000000099/audit-log`)
      .set('Authorization', `Bearer ${ADMIN_TOKEN}`);
    expect(res.status).toBe(404);
  });
});
