import request from 'supertest';
import app from '../../src/app';

const AUTH = 'Bearer test-sales-executive-token';

const validConvertPayload = {
  account_name: 'Acme Corp',
  contact_first_name: 'Ravi',
  contact_last_name: 'Kumar',
  contact_email: 'ravi@acmecorp.com',
  opportunity_name: 'Acme Corp - AMS Deal',
};

describe('POST /api/v1/leads/:id/convert', () => {
  it('returns 422 when required convert fields missing', async () => {
    const res = await request(app)
      .post('/api/v1/leads/00000000-0000-0000-0000-000000000001/convert')
      .set('Authorization', AUTH)
      .send({});
    expect(res.status).toBe(422);
    expect(res.body.error).toBe('VALIDATION_ERROR');
  });

  it('returns 404 when lead does not exist', async () => {
    const res = await request(app)
      .post('/api/v1/leads/00000000-0000-0000-0000-000000000001/convert')
      .set('Authorization', AUTH)
      .send(validConvertPayload);
    expect(res.status).toBe(404);
  });

  it('returns 403 for MARKETING role (not authorised to convert)', async () => {
    const res = await request(app)
      .post('/api/v1/leads/00000000-0000-0000-0000-000000000001/convert')
      .set('Authorization', 'Bearer test-marketing-token')
      .send(validConvertPayload);
    expect(res.status).toBe(403);
  });
});
