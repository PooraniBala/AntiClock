import request from 'supertest';
import app from '../../src/app';

const SALES_TOKEN = 'Bearer test-sales-executive-token';
const ADMIN_TOKEN = 'Bearer test-admin-token';

async function createContact(suffix: string) {
  const res = await request(app)
    .post('/api/v1/contacts')
    .set('Authorization', SALES_TOKEN)
    .send({ first_name: 'Task', last_name: suffix, email: `task.${suffix}.${Date.now()}@test.com` });
  return res.body;
}

function futureDate(minutes = 60) {
  return new Date(Date.now() + minutes * 60 * 1000).toISOString();
}

describe('POST /api/v1/contacts/:id/tasks', () => {
  it('returns 201 with valid payload', async () => {
    const contact = await createContact('create');
    const res = await request(app)
      .post(`/api/v1/contacts/${contact.id}/tasks`)
      .set('Authorization', SALES_TOKEN)
      .send({ title: 'Send proposal', due_date: futureDate(), assignee_id: '00000000-0000-0000-0000-000000000001' });
    expect(res.status).toBe(201);
    expect(res.body.status).toBe('OPEN');
  });

  it('returns 422 for past due_date', async () => {
    const contact = await createContact('past');
    const res = await request(app)
      .post(`/api/v1/contacts/${contact.id}/tasks`)
      .set('Authorization', SALES_TOKEN)
      .send({ title: 'Old task', due_date: '2020-01-01T00:00:00Z', assignee_id: '00000000-0000-0000-0000-000000000001' });
    expect(res.status).toBe(422);
  });

  it('returns 422 for missing required fields', async () => {
    const contact = await createContact('missing');
    const res = await request(app)
      .post(`/api/v1/contacts/${contact.id}/tasks`)
      .set('Authorization', SALES_TOKEN)
      .send({ title: 'No due date' });
    expect(res.status).toBe(422);
  });
});

describe('GET /api/v1/contacts/:id/tasks', () => {
  it('returns task list with meta', async () => {
    const contact = await createContact('list');
    const res = await request(app)
      .get(`/api/v1/contacts/${contact.id}/tasks`)
      .set('Authorization', SALES_TOKEN);
    expect(res.status).toBe(200);
    expect(Array.isArray(res.body.data)).toBe(true);
  });
});

describe('PATCH /api/v1/contacts/:id/tasks/:taskId', () => {
  it('marks task as COMPLETE', async () => {
    const contact = await createContact('complete');
    const createRes = await request(app)
      .post(`/api/v1/contacts/${contact.id}/tasks`)
      .set('Authorization', SALES_TOKEN)
      .send({ title: 'Done task', due_date: futureDate(), assignee_id: '00000000-0000-0000-0000-000000000001' });
    const taskId = createRes.body.id;
    const res = await request(app)
      .patch(`/api/v1/contacts/${contact.id}/tasks/${taskId}`)
      .set('Authorization', SALES_TOKEN)
      .send({ status: 'COMPLETE' });
    expect(res.status).toBe(200);
    expect(res.body.status).toBe('COMPLETE');
    expect(res.body.completed_at).not.toBeNull();
  });
});

describe('GET /api/v1/my/tasks', () => {
  it('returns 401 without token', async () => {
    const res = await request(app).get('/api/v1/my/tasks');
    expect(res.status).toBe(401);
  });

  it('returns task list for authenticated user', async () => {
    const res = await request(app)
      .get('/api/v1/my/tasks')
      .set('Authorization', SALES_TOKEN);
    expect(res.status).toBe(200);
    expect(Array.isArray(res.body.data)).toBe(true);
  });
});

describe('GET /api/v1/unmatched-emails', () => {
  it('returns 403 for Sales Executive', async () => {
    const res = await request(app)
      .get('/api/v1/unmatched-emails')
      .set('Authorization', SALES_TOKEN);
    expect(res.status).toBe(403);
  });

  it('returns 200 for CRM Admin', async () => {
    const res = await request(app)
      .get('/api/v1/unmatched-emails')
      .set('Authorization', ADMIN_TOKEN);
    expect(res.status).toBe(200);
  });
});

describe('POST /api/v1/contacts/email-webhook', () => {
  it('returns 202 always (fire-and-forget)', async () => {
    const res = await request(app)
      .post('/api/v1/contacts/email-webhook')
      .send({
        from: 'client@external.com',
        to: 'rep@crm.internal',
        subject: 'Re: Proposal',
        received_at: new Date().toISOString(),
        body_preview: 'Thanks for the proposal.',
      });
    expect(res.status).toBe(202);
  });
});
