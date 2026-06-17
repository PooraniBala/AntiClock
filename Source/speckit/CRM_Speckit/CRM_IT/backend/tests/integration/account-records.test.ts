import request from 'supertest';
import app from '../../src/app';

const AM_TOKEN = 'test-account-manager-token';
const ADMIN_TOKEN = 'test-admin-token';
const BASE = '/api/v1/accounts';

describe('Account Records — full lifecycle integration', () => {
  let accountId: string;

  it('creates account successfully', async () => {
    const res = await request(app)
      .post(BASE)
      .set('Authorization', `Bearer ${AM_TOKEN}`)
      .send({
        name: 'Integration Test Corp',
        industry: 'IT Services',
        account_type: 'CUSTOMER',
        website: 'https://itcorp.example.com',
        billing_city: 'Chennai',
        billing_country: 'India',
        owner_id: '00000000-0000-0000-0000-000000000002',
      });
    expect(res.status).toBe(201);
    accountId = res.body.id;
  });

  it('searches and finds the account', async () => {
    const res = await request(app)
      .get(`${BASE}?q=Integration`)
      .set('Authorization', `Bearer ${AM_TOKEN}`);
    expect(res.status).toBe(200);
    const found = res.body.data.find((a: { id: string }) => a.id === accountId);
    expect(found).toBeDefined();
  });

  it('updates account industry', async () => {
    const res = await request(app)
      .patch(`${BASE}/${accountId}`)
      .set('Authorization', `Bearer ${AM_TOKEN}`)
      .send({ industry: 'IT Services & Consulting' });
    expect(res.status).toBe(200);
    expect(res.body.industry).toBe('IT Services & Consulting');
  });

  it('changes status ACTIVE to INACTIVE', async () => {
    const res = await request(app)
      .patch(`${BASE}/${accountId}/status`)
      .set('Authorization', `Bearer ${AM_TOKEN}`)
      .send({ status: 'INACTIVE' });
    expect(res.status).toBe(200);
    expect(res.body.status).toBe('INACTIVE');
  });

  it('reassigns owner', async () => {
    const res = await request(app)
      .patch(`${BASE}/${accountId}/owner`)
      .set('Authorization', `Bearer ${AM_TOKEN}`)
      .send({ owner_id: '00000000-0000-0000-0000-000000000001' });
    expect(res.status).toBe(200);
    expect(res.body.owner_id).toBe('00000000-0000-0000-0000-000000000001');
  });

  it('audit log has field change entries', async () => {
    const res = await request(app)
      .get(`${BASE}/${accountId}/audit-log`)
      .set('Authorization', `Bearer ${AM_TOKEN}`);
    expect(res.status).toBe(200);
    expect(res.body.total).toBeGreaterThan(0);
    const fields = res.body.data.map((e: { field_name: string }) => e.field_name);
    expect(fields).toContain('industry');
  });

  it('admin archives account', async () => {
    const res = await request(app)
      .delete(`${BASE}/${accountId}`)
      .set('Authorization', `Bearer ${ADMIN_TOKEN}`);
    expect(res.status).toBe(204);
  });

  it('archived account not in default active list', async () => {
    const res = await request(app)
      .get(BASE)
      .set('Authorization', `Bearer ${AM_TOKEN}`);
    expect(res.status).toBe(200);
    const found = res.body.data.find((a: { id: string }) => a.id === accountId);
    expect(found).toBeUndefined();
  });
});
