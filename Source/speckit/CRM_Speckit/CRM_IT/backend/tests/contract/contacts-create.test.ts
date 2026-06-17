import request from 'supertest';
import app from '../../src/app';

const SALES_TOKEN = 'Bearer test-sales-executive-token';
const ADMIN_TOKEN = 'Bearer test-admin-token';

describe('POST /api/v1/contacts', () => {
  const validPayload = {
    first_name: 'Priya',
    last_name: 'Nair',
    email: `priya.${Date.now()}@techcorp.com`,
    designation: 'CTO',
    timezone: 'Asia/Kolkata',
  };

  it('returns 401 without auth token', async () => {
    const res = await request(app).post('/api/v1/contacts').send(validPayload);
    expect(res.status).toBe(401);
  });

  it('returns 422 for invalid email', async () => {
    const res = await request(app)
      .post('/api/v1/contacts')
      .set('Authorization', SALES_TOKEN)
      .send({ ...validPayload, email: 'not-an-email' });
    expect(res.status).toBe(422);
    expect(res.body.error).toBe('VALIDATION_ERROR');
  });

  it('returns 422 for missing required fields', async () => {
    const res = await request(app)
      .post('/api/v1/contacts')
      .set('Authorization', SALES_TOKEN)
      .send({ first_name: 'Priya' });
    expect(res.status).toBe(422);
    expect(res.body.error).toBe('VALIDATION_ERROR');
  });

  it('returns 422 for invalid linkedin_url', async () => {
    const res = await request(app)
      .post('/api/v1/contacts')
      .set('Authorization', SALES_TOKEN)
      .send({ ...validPayload, linkedin_url: 'https://twitter.com/user' });
    expect(res.status).toBe(422);
  });

  it('returns 201 with valid payload', async () => {
    const res = await request(app)
      .post('/api/v1/contacts')
      .set('Authorization', SALES_TOKEN)
      .send(validPayload);
    expect(res.status).toBe(201);
    expect(res.body).toHaveProperty('id');
    expect(res.body.status).toBe('ACTIVE');
  });

  it('returns 409 for duplicate email', async () => {
    const email = `dup.${Date.now()}@techcorp.com`;
    await request(app)
      .post('/api/v1/contacts')
      .set('Authorization', SALES_TOKEN)
      .send({ first_name: 'A', last_name: 'B', email });
    const res = await request(app)
      .post('/api/v1/contacts')
      .set('Authorization', SALES_TOKEN)
      .send({ first_name: 'C', last_name: 'D', email });
    expect(res.status).toBe(409);
    expect(res.body.error).toBe('DUPLICATE_CONTACT');
    expect(res.body).toHaveProperty('existing_id');
    expect(res.body).toHaveProperty('merge_url');
  });

  it('returns 409 for duplicate email case-insensitive', async () => {
    const email = `case.${Date.now()}@techcorp.com`;
    await request(app)
      .post('/api/v1/contacts')
      .set('Authorization', SALES_TOKEN)
      .send({ first_name: 'A', last_name: 'B', email: email.toLowerCase() });
    const res = await request(app)
      .post('/api/v1/contacts')
      .set('Authorization', SALES_TOKEN)
      .send({ first_name: 'C', last_name: 'D', email: email.toUpperCase() });
    expect(res.status).toBe(409);
  });
});
