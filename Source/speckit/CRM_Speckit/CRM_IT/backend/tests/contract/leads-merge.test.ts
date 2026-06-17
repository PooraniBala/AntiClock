import request from 'supertest';
import app from '../../src/app';

const AUTH = 'Bearer test-sales-executive-token';

describe('POST /api/v1/leads/:id/merge', () => {
  it('returns 422 when target_lead_id is not a valid UUID', async () => {
    const res = await request(app)
      .post('/api/v1/leads/00000000-0000-0000-0000-000000000001/merge')
      .set('Authorization', AUTH)
      .send({ target_lead_id: 'not-a-uuid' });
    expect(res.status).toBe(422);
    expect(res.body.error).toBe('VALIDATION_ERROR');
  });

  it('returns 400 when source and target are the same lead', async () => {
    const sameId = '00000000-0000-0000-0000-000000000002';
    const res = await request(app)
      .post(`/api/v1/leads/${sameId}/merge`)
      .set('Authorization', AUTH)
      .send({ target_lead_id: sameId });
    expect(res.status).toBe(400);
    expect(res.body.error).toBe('INVALID_MERGE');
  });

  it('returns 404 when source lead does not exist', async () => {
    const res = await request(app)
      .post('/api/v1/leads/00000000-0000-0000-0000-000000000001/merge')
      .set('Authorization', AUTH)
      .send({ target_lead_id: '00000000-0000-0000-0000-000000000002' });
    expect(res.status).toBe(404);
  });
});
