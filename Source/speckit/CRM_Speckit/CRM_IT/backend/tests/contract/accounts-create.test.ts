import request from 'supertest';
import app from '../../src/app';

const AM_TOKEN = 'test-account-manager-token';
const SE_TOKEN = 'test-sales-executive-token';
const ADMIN_TOKEN = 'test-admin-token';

const BASE = '/api/v1/accounts';

const validPayload = {
  name: 'Acme Corp',
  account_type: 'CUSTOMER',
  owner_id: '00000000-0000-0000-0000-000000000002',
};

describe('POST /api/v1/accounts', () => {
  it('201 creates account with valid payload (AM)', async () => {
    const res = await request(app)
      .post(BASE)
      .set('Authorization', `Bearer ${AM_TOKEN}`)
      .send(validPayload);
    expect(res.status).toBe(201);
    expect(res.body).toHaveProperty('id');
    expect(res.body.status).toBe('ACTIVE');
    expect(res.body).toHaveProperty('duplicate_warning');
  });

  it('201 with duplicate_warning true when exact name exists', async () => {
    await request(app)
      .post(BASE)
      .set('Authorization', `Bearer ${AM_TOKEN}`)
      .send(validPayload);
    const res = await request(app)
      .post(BASE)
      .set('Authorization', `Bearer ${AM_TOKEN}`)
      .send({ ...validPayload, account_type: 'PROSPECT' });
    expect(res.status).toBe(201);
    expect(res.body.duplicate_warning).toBe(true);
  });

  it('400 on missing name', async () => {
    const res = await request(app)
      .post(BASE)
      .set('Authorization', `Bearer ${AM_TOKEN}`)
      .send({ account_type: 'CUSTOMER', owner_id: '00000000-0000-0000-0000-000000000002' });
    expect(res.status).toBe(422);
  });

  it('400 on invalid account_type', async () => {
    const res = await request(app)
      .post(BASE)
      .set('Authorization', `Bearer ${AM_TOKEN}`)
      .send({ ...validPayload, account_type: 'INVALID' });
    expect(res.status).toBe(422);
  });

  it('401 without token', async () => {
    const res = await request(app).post(BASE).send(validPayload);
    expect(res.status).toBe(401);
  });

  it('201 SE can create account', async () => {
    const res = await request(app)
      .post(BASE)
      .set('Authorization', `Bearer ${SE_TOKEN}`)
      .send({ ...validPayload, name: 'SE Created Corp' });
    expect(res.status).toBe(201);
  });

  it('201 Admin can create account', async () => {
    const res = await request(app)
      .post(BASE)
      .set('Authorization', `Bearer ${ADMIN_TOKEN}`)
      .send({ ...validPayload, name: 'Admin Created Corp' });
    expect(res.status).toBe(201);
  });
});
