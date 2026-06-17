import request from 'supertest';
import app from '../../src/app';

const SALES_TOKEN = 'Bearer test-sales-executive-token';

describe('GET /api/v1/contacts', () => {
  it('returns 401 without auth token', async () => {
    const res = await request(app).get('/api/v1/contacts');
    expect(res.status).toBe(401);
  });

  it('returns 200 with pagination meta', async () => {
    const res = await request(app)
      .get('/api/v1/contacts')
      .set('Authorization', SALES_TOKEN);
    expect(res.status).toBe(200);
    expect(res.body).toHaveProperty('data');
    expect(res.body).toHaveProperty('meta');
    expect(res.body.meta).toHaveProperty('page');
    expect(res.body.meta).toHaveProperty('limit');
    expect(res.body.meta).toHaveProperty('total');
    expect(Array.isArray(res.body.data)).toBe(true);
  });

  it('accepts search query param', async () => {
    const res = await request(app)
      .get('/api/v1/contacts?search=Priya')
      .set('Authorization', SALES_TOKEN);
    expect(res.status).toBe(200);
  });

  it('accepts pagination params', async () => {
    const res = await request(app)
      .get('/api/v1/contacts?page=1&limit=10')
      .set('Authorization', SALES_TOKEN);
    expect(res.status).toBe(200);
    expect(res.body.meta.limit).toBe(10);
  });

  it('rejects limit > 100', async () => {
    const res = await request(app)
      .get('/api/v1/contacts?limit=200')
      .set('Authorization', SALES_TOKEN);
    expect(res.status).toBe(422);
  });
});

describe('GET /api/v1/contacts/:id', () => {
  it('returns 401 without auth token', async () => {
    const res = await request(app).get('/api/v1/contacts/some-id');
    expect(res.status).toBe(401);
  });

  it('returns 404 for non-existent contact', async () => {
    const res = await request(app)
      .get('/api/v1/contacts/00000000-0000-0000-0000-000000000000')
      .set('Authorization', SALES_TOKEN);
    expect(res.status).toBe(404);
  });

  it('returns full contact detail for existing contact', async () => {
    const createRes = await request(app)
      .post('/api/v1/contacts')
      .set('Authorization', SALES_TOKEN)
      .send({ first_name: 'Test', last_name: 'Read', email: `read.${Date.now()}@test.com` });
    const id = createRes.body.id;

    const res = await request(app)
      .get(`/api/v1/contacts/${id}`)
      .set('Authorization', SALES_TOKEN);
    expect(res.status).toBe(200);
    expect(res.body.id).toBe(id);
    expect(res.body).toHaveProperty('accounts');
    expect(Array.isArray(res.body.accounts)).toBe(true);
  });
});
