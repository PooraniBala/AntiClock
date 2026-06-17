import request from 'supertest';
import app from '../../src/app';

const AUTH = 'Bearer test-sales-executive-token';

describe('GET /api/v1/leads', () => {
  it('returns 401 without auth', async () => {
    const res = await request(app).get('/api/v1/leads');
    expect(res.status).toBe(401);
  });

  it('returns 200 with paginated data structure', async () => {
    const res = await request(app).get('/api/v1/leads').set('Authorization', AUTH);
    expect(res.status).toBe(200);
    expect(res.body).toHaveProperty('data');
    expect(res.body).toHaveProperty('meta');
    expect(res.body.meta).toHaveProperty('page');
    expect(res.body.meta).toHaveProperty('total');
    expect(Array.isArray(res.body.data)).toBe(true);
  });

  it('accepts valid query params without error', async () => {
    const res = await request(app)
      .get('/api/v1/leads?stage=NEW&limit=10&page=1')
      .set('Authorization', AUTH);
    expect([200, 200]).toContain(res.status);
  });
});

describe('GET /api/v1/leads/:id', () => {
  it('returns 404 for non-existent lead', async () => {
    const res = await request(app)
      .get('/api/v1/leads/00000000-0000-0000-0000-000000000000')
      .set('Authorization', AUTH);
    expect(res.status).toBe(404);
  });
});
