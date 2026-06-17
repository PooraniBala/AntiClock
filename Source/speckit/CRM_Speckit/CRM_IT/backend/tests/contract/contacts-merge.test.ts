import request from 'supertest';
import app from '../../src/app';

const SALES_TOKEN = 'Bearer test-sales-executive-token';
const ADMIN_TOKEN = 'Bearer test-admin-token';

async function createContact(suffix: string) {
  const res = await request(app)
    .post('/api/v1/contacts')
    .set('Authorization', SALES_TOKEN)
    .send({ first_name: 'Test', last_name: suffix, email: `${suffix}.${Date.now()}@test.com` });
  return res.body;
}

describe('PATCH /api/v1/contacts/:id', () => {
  it('returns 200 for valid partial update', async () => {
    const contact = await createContact('patch');
    const res = await request(app)
      .patch(`/api/v1/contacts/${contact.id}`)
      .set('Authorization', SALES_TOKEN)
      .send({ designation: 'VP Engineering' });
    expect(res.status).toBe(200);
    expect(res.body.designation).toBe('VP Engineering');
  });

  it('returns 404 for non-existent contact', async () => {
    const res = await request(app)
      .patch('/api/v1/contacts/00000000-0000-0000-0000-000000000000')
      .set('Authorization', SALES_TOKEN)
      .send({ designation: 'CTO' });
    expect(res.status).toBe(404);
  });
});

describe('DELETE /api/v1/contacts/:id (archive)', () => {
  it('returns 403 for Sales Executive', async () => {
    const contact = await createContact('del-sales');
    const res = await request(app)
      .delete(`/api/v1/contacts/${contact.id}`)
      .set('Authorization', SALES_TOKEN);
    expect(res.status).toBe(403);
  });

  it('returns 200 and ARCHIVED status for CRM Admin', async () => {
    const contact = await createContact('del-admin');
    const res = await request(app)
      .delete(`/api/v1/contacts/${contact.id}`)
      .set('Authorization', ADMIN_TOKEN);
    expect(res.status).toBe(200);
    expect(res.body.status).toBe('ARCHIVED');
  });
});

describe('POST /api/v1/contacts/:id/merge', () => {
  it('returns 400 when source and target are the same', async () => {
    const contact = await createContact('merge-same');
    const res = await request(app)
      .post(`/api/v1/contacts/${contact.id}/merge`)
      .set('Authorization', SALES_TOKEN)
      .send({ target_contact_id: contact.id });
    expect(res.status).toBe(400);
  });

  it('returns 404 when target does not exist', async () => {
    const contact = await createContact('merge-notfound');
    const res = await request(app)
      .post(`/api/v1/contacts/${contact.id}/merge`)
      .set('Authorization', SALES_TOKEN)
      .send({ target_contact_id: '00000000-0000-0000-0000-000000000000' });
    expect(res.status).toBe(404);
  });

  it('returns 200 and archives source after merge', async () => {
    const source = await createContact('merge-src');
    const target = await createContact('merge-tgt');
    const res = await request(app)
      .post(`/api/v1/contacts/${source.id}/merge`)
      .set('Authorization', SALES_TOKEN)
      .send({ target_contact_id: target.id });
    expect(res.status).toBe(200);
    expect(res.body.id).toBe(target.id);

    const srcRes = await request(app)
      .get(`/api/v1/contacts/${source.id}`)
      .set('Authorization', SALES_TOKEN);
    expect(srcRes.body.status).toBe('ARCHIVED');
  });
});
