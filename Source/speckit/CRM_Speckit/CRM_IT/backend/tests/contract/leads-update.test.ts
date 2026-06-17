import request from 'supertest';
import app from '../../src/app';

const AUTH = 'Bearer test-sales-executive-token';

describe('PATCH /api/v1/leads/:id', () => {
  it('returns 422 for invalid qualification_stage value', async () => {
    const res = await request(app)
      .patch('/api/v1/leads/00000000-0000-0000-0000-000000000001')
      .set('Authorization', AUTH)
      .send({ qualification_stage: 'INVALID_STAGE' });
    expect(res.status).toBe(422);
    expect(res.body.error).toBe('VALIDATION_ERROR');
  });

  it('returns 404 when lead not found', async () => {
    const res = await request(app)
      .patch('/api/v1/leads/00000000-0000-0000-0000-000000000001')
      .set('Authorization', AUTH)
      .send({ qualification_stage: 'MQL' });
    expect(res.status).toBe(404);
  });
});
