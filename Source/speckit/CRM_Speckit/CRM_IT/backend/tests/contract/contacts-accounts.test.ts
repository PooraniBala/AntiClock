import request from 'supertest';
import app from '../../src/app';

const SALES_TOKEN = 'Bearer test-sales-executive-token';
const ADMIN_TOKEN = 'Bearer test-admin-token';
const TEST_ACCOUNT_ID = '11111111-1111-1111-1111-111111111111';

async function createContact(suffix: string) {
  const res = await request(app)
    .post('/api/v1/contacts')
    .set('Authorization', SALES_TOKEN)
    .send({ first_name: 'Acct', last_name: suffix, email: `acct.${suffix}.${Date.now()}@test.com` });
  return res.body;
}

describe('POST /api/v1/contacts/:id/accounts', () => {
  it('returns 201 for valid account link', async () => {
    const contact = await createContact('link1');
    const res = await request(app)
      .post(`/api/v1/contacts/${contact.id}/accounts`)
      .set('Authorization', SALES_TOKEN)
      .send({ account_id: TEST_ACCOUNT_ID, role_tag: 'DECISION_MAKER' });
    expect(res.status).toBe(201);
  });

  it('returns 409 for duplicate account link', async () => {
    const contact = await createContact('link-dup');
    await request(app)
      .post(`/api/v1/contacts/${contact.id}/accounts`)
      .set('Authorization', SALES_TOKEN)
      .send({ account_id: TEST_ACCOUNT_ID, role_tag: 'DECISION_MAKER' });
    const res = await request(app)
      .post(`/api/v1/contacts/${contact.id}/accounts`)
      .set('Authorization', SALES_TOKEN)
      .send({ account_id: TEST_ACCOUNT_ID, role_tag: 'INFLUENCER' });
    expect(res.status).toBe(409);
    expect(res.body.error).toBe('ALREADY_LINKED');
  });

  it('returns 422 for invalid role_tag', async () => {
    const contact = await createContact('link-invalid');
    const res = await request(app)
      .post(`/api/v1/contacts/${contact.id}/accounts`)
      .set('Authorization', SALES_TOKEN)
      .send({ account_id: TEST_ACCOUNT_ID, role_tag: 'BOSS' });
    expect(res.status).toBe(422);
  });
});

describe('PATCH /api/v1/contacts/:id/accounts/:accountId', () => {
  it('returns 200 and updated role_tag', async () => {
    const contact = await createContact('link-patch');
    await request(app)
      .post(`/api/v1/contacts/${contact.id}/accounts`)
      .set('Authorization', SALES_TOKEN)
      .send({ account_id: TEST_ACCOUNT_ID, role_tag: 'DECISION_MAKER' });
    const res = await request(app)
      .patch(`/api/v1/contacts/${contact.id}/accounts/${TEST_ACCOUNT_ID}`)
      .set('Authorization', SALES_TOKEN)
      .send({ role_tag: 'INFLUENCER' });
    expect(res.status).toBe(200);
  });
});

describe('DELETE /api/v1/contacts/:id/accounts/:accountId', () => {
  it('returns 403 for non-admin', async () => {
    const contact = await createContact('link-del-sales');
    await request(app)
      .post(`/api/v1/contacts/${contact.id}/accounts`)
      .set('Authorization', SALES_TOKEN)
      .send({ account_id: TEST_ACCOUNT_ID, role_tag: 'END_USER' });
    const res = await request(app)
      .delete(`/api/v1/contacts/${contact.id}/accounts/${TEST_ACCOUNT_ID}`)
      .set('Authorization', SALES_TOKEN);
    expect(res.status).toBe(403);
  });

  it('returns 200 for CRM Admin', async () => {
    const contact = await createContact('link-del-admin');
    await request(app)
      .post(`/api/v1/contacts/${contact.id}/accounts`)
      .set('Authorization', SALES_TOKEN)
      .send({ account_id: TEST_ACCOUNT_ID, role_tag: 'END_USER' });
    const res = await request(app)
      .delete(`/api/v1/contacts/${contact.id}/accounts/${TEST_ACCOUNT_ID}`)
      .set('Authorization', ADMIN_TOKEN);
    expect(res.status).toBe(200);
  });
});
