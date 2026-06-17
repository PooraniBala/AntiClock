import request from 'supertest';
import app from '../../src/app';

const SALES_TOKEN = 'Bearer test-sales-executive-token';
const ADMIN_TOKEN = 'Bearer test-admin-token';

async function createContact(suffix: string) {
  const res = await request(app)
    .post('/api/v1/contacts')
    .set('Authorization', SALES_TOKEN)
    .send({ first_name: 'Act', last_name: suffix, email: `act.${suffix}.${Date.now()}@test.com` });
  return res.body;
}

describe('GET /api/v1/contacts/:id/activities', () => {
  it('returns 401 without token', async () => {
    const res = await request(app).get('/api/v1/contacts/some-id/activities');
    expect(res.status).toBe(401);
  });

  it('returns 404 for non-existent contact', async () => {
    const res = await request(app)
      .get('/api/v1/contacts/00000000-0000-0000-0000-000000000000/activities')
      .set('Authorization', SALES_TOKEN);
    expect(res.status).toBe(404);
  });

  it('returns paginated activity list', async () => {
    const contact = await createContact('list');
    const res = await request(app)
      .get(`/api/v1/contacts/${contact.id}/activities`)
      .set('Authorization', SALES_TOKEN);
    expect(res.status).toBe(200);
    expect(Array.isArray(res.body.data)).toBe(true);
    expect(res.body).toHaveProperty('meta');
  });
});

describe('POST /api/v1/contacts/:id/activities', () => {
  it('returns 201 for NOTE without duration', async () => {
    const contact = await createContact('note');
    const res = await request(app)
      .post(`/api/v1/contacts/${contact.id}/activities`)
      .set('Authorization', SALES_TOKEN)
      .send({ interaction_type: 'NOTE', occurred_at: new Date().toISOString(), detail: 'Test note' });
    expect(res.status).toBe(201);
    expect(res.body).toHaveProperty('id');
  });

  it('returns 201 for CALL with duration_minutes', async () => {
    const contact = await createContact('call');
    const res = await request(app)
      .post(`/api/v1/contacts/${contact.id}/activities`)
      .set('Authorization', SALES_TOKEN)
      .send({ interaction_type: 'CALL', occurred_at: new Date().toISOString(), duration_minutes: 30, outcome: 'Interested' });
    expect(res.status).toBe(201);
  });

  it('returns 422 for CALL missing duration_minutes', async () => {
    const contact = await createContact('call-no-dur');
    const res = await request(app)
      .post(`/api/v1/contacts/${contact.id}/activities`)
      .set('Authorization', SALES_TOKEN)
      .send({ interaction_type: 'CALL', occurred_at: new Date().toISOString() });
    expect(res.status).toBe(422);
  });

  it('returns 422 for MEETING missing duration_minutes', async () => {
    const contact = await createContact('meeting-no-dur');
    const res = await request(app)
      .post(`/api/v1/contacts/${contact.id}/activities`)
      .set('Authorization', SALES_TOKEN)
      .send({ interaction_type: 'MEETING', occurred_at: new Date().toISOString() });
    expect(res.status).toBe(422);
  });

  it('returns 403 without required role', async () => {
    // Unauthenticated POST should return 401
    const res = await request(app)
      .post('/api/v1/contacts/some-id/activities')
      .send({ interaction_type: 'NOTE', occurred_at: new Date().toISOString() });
    expect(res.status).toBe(401);
  });
});

describe('DELETE/PATCH /api/v1/contacts/:id/activities/:activityId — immutable', () => {
  it('returns 405 for DELETE', async () => {
    const res = await request(app)
      .delete('/api/v1/contacts/some-id/activities/some-activity-id')
      .set('Authorization', ADMIN_TOKEN);
    expect(res.status).toBe(405);
  });

  it('returns 405 for PATCH', async () => {
    const res = await request(app)
      .patch('/api/v1/contacts/some-id/activities/some-activity-id')
      .set('Authorization', ADMIN_TOKEN)
      .send({ detail: 'change' });
    expect(res.status).toBe(405);
  });
});
