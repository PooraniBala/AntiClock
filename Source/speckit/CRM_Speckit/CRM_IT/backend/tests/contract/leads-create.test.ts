import request from 'supertest';
import app from '../../src/app';

const SALES_TOKEN = 'Bearer test-sales-executive-token';
const ADMIN_TOKEN = 'Bearer test-admin-token';

describe('POST /api/v1/leads', () => {
  const validPayload = {
    first_name: 'Ravi',
    last_name: 'Kumar',
    email: `ravi.${Date.now()}@acmecorp.com`,
    company_name: 'Acme Corp',
    lead_source: 'MANUAL',
  };

  it('returns 401 without auth token', async () => {
    const res = await request(app).post('/api/v1/leads').send(validPayload);
    expect(res.status).toBe(401);
  });

  it('returns 422 for invalid email', async () => {
    const res = await request(app)
      .post('/api/v1/leads')
      .set('Authorization', SALES_TOKEN)
      .send({ ...validPayload, email: 'not-an-email' });
    expect(res.status).toBe(422);
    expect(res.body.error).toBe('VALIDATION_ERROR');
  });

  it('returns 422 for missing required fields', async () => {
    const res = await request(app)
      .post('/api/v1/leads')
      .set('Authorization', SALES_TOKEN)
      .send({ first_name: 'Only' });
    expect(res.status).toBe(422);
    expect(res.body.error).toBe('VALIDATION_ERROR');
  });

  it('returns 201 and lead data for valid payload', async () => {
    const res = await request(app)
      .post('/api/v1/leads')
      .set('Authorization', SALES_TOKEN)
      .send(validPayload);
    expect(res.status).toBe(201);
    expect(res.body).toHaveProperty('id');
    expect(res.body).toHaveProperty('qualification_stage');
    expect(res.body).toHaveProperty('lead_score');
  });

  it('returns 409 DUPLICATE_LEAD when same email submitted twice', async () => {
    const email = `dup.${Date.now()}@test.com`;
    await request(app)
      .post('/api/v1/leads')
      .set('Authorization', SALES_TOKEN)
      .send({ ...validPayload, email });
    const res = await request(app)
      .post('/api/v1/leads')
      .set('Authorization', SALES_TOKEN)
      .send({ ...validPayload, email });
    expect(res.status).toBe(409);
    expect(res.body.error).toBe('DUPLICATE_LEAD');
    expect(res.body).toHaveProperty('existing_id');
  });
});
