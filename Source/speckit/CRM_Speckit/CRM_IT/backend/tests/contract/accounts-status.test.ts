import request from 'supertest';
import app from '../../src/app';

const AM_TOKEN = 'test-account-manager-token';
const SE_TOKEN = 'test-sales-executive-token';
const ADMIN_TOKEN = 'test-admin-token';
const BASE = '/api/v1/accounts';

describe('PATCH /api/v1/accounts/:id/status', () => {
  let accountId: string;

  beforeEach(async () => {
    const res = await request(app)
      .post(BASE)
      .set('Authorization', `Bearer ${AM_TOKEN}`)
      .send({ name: 'Status Test Corp', account_type: 'CUSTOMER', owner_id: '00000000-0000-0000-0000-000000000002' });
    accountId = res.body.id;
  });

  it('200 AM can change ACTIVE to INACTIVE', async () => {
    const res = await request(app)
      .patch(`${BASE}/${accountId}/status`)
      .set('Authorization', `Bearer ${AM_TOKEN}`)
      .send({ status: 'INACTIVE' });
    expect(res.status).toBe(200);
    expect(res.body.status).toBe('INACTIVE');
  });

  it('403 non-admin cannot change to CHURNED', async () => {
    const res = await request(app)
      .patch(`${BASE}/${accountId}/status`)
      .set('Authorization', `Bearer ${AM_TOKEN}`)
      .send({ status: 'CHURNED' });
    expect(res.status).toBe(403);
  });

  it('200 Admin can change to CHURNED', async () => {
    const res = await request(app)
      .patch(`${BASE}/${accountId}/status`)
      .set('Authorization', `Bearer ${ADMIN_TOKEN}`)
      .send({ status: 'CHURNED' });
    expect(res.status).toBe(200);
    expect(res.body.status).toBe('CHURNED');
  });

  it('400 invalid transition CHURNED to ACTIVE', async () => {
    await request(app)
      .patch(`${BASE}/${accountId}/status`)
      .set('Authorization', `Bearer ${ADMIN_TOKEN}`)
      .send({ status: 'CHURNED' });
    const res = await request(app)
      .patch(`${BASE}/${accountId}/status`)
      .set('Authorization', `Bearer ${ADMIN_TOKEN}`)
      .send({ status: 'ACTIVE' });
    expect(res.status).toBe(400);
    expect(res.body.error).toBe('INVALID_TRANSITION');
  });
});

describe('PATCH /api/v1/accounts/:id/owner', () => {
  let accountId: string;

  beforeAll(async () => {
    const res = await request(app)
      .post(BASE)
      .set('Authorization', `Bearer ${AM_TOKEN}`)
      .send({ name: 'Owner Test Corp', account_type: 'CUSTOMER', owner_id: '00000000-0000-0000-0000-000000000002' });
    accountId = res.body.id;
  });

  it('200 AM can reassign owner', async () => {
    const res = await request(app)
      .patch(`${BASE}/${accountId}/owner`)
      .set('Authorization', `Bearer ${AM_TOKEN}`)
      .send({ owner_id: '00000000-0000-0000-0000-000000000001' });
    expect(res.status).toBe(200);
    expect(res.body.owner_id).toBe('00000000-0000-0000-0000-000000000001');
  });

  it('403 SE cannot reassign owner', async () => {
    const res = await request(app)
      .patch(`${BASE}/${accountId}/owner`)
      .set('Authorization', `Bearer ${SE_TOKEN}`)
      .send({ owner_id: '00000000-0000-0000-0000-000000000003' });
    expect(res.status).toBe(403);
  });
});

describe('DELETE /api/v1/accounts/:id', () => {
  it('403 SE cannot archive account', async () => {
    const createRes = await request(app)
      .post(BASE)
      .set('Authorization', `Bearer ${AM_TOKEN}`)
      .send({ name: 'Archive Test Corp', account_type: 'CUSTOMER', owner_id: '00000000-0000-0000-0000-000000000002' });
    const res = await request(app)
      .delete(`${BASE}/${createRes.body.id}`)
      .set('Authorization', `Bearer ${SE_TOKEN}`);
    expect(res.status).toBe(403);
  });

  it('204 Admin can archive account', async () => {
    const createRes = await request(app)
      .post(BASE)
      .set('Authorization', `Bearer ${AM_TOKEN}`)
      .send({ name: 'Admin Archive Corp', account_type: 'CUSTOMER', owner_id: '00000000-0000-0000-0000-000000000002' });
    const res = await request(app)
      .delete(`${BASE}/${createRes.body.id}`)
      .set('Authorization', `Bearer ${ADMIN_TOKEN}`);
    expect(res.status).toBe(204);
  });

  it('404 on unknown id', async () => {
    const res = await request(app)
      .delete(`${BASE}/00000000-0000-0000-0000-000000000099`)
      .set('Authorization', `Bearer ${ADMIN_TOKEN}`);
    expect(res.status).toBe(404);
  });
});
