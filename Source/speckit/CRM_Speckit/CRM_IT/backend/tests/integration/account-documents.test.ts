import request from 'supertest';
import app from '../../src/app';

const AM_TOKEN = 'test-account-manager-token';
const ADMIN_TOKEN = 'test-admin-token';
const BASE = '/api/v1/accounts';
const SMALL_PDF = Buffer.from('%PDF-1.4 integration test');

describe('Account Documents — full lifecycle integration', () => {
  let accountId: string;
  let docId: string;

  it('creates account', async () => {
    const res = await request(app)
      .post(BASE)
      .set('Authorization', `Bearer ${AM_TOKEN}`)
      .send({ name: 'Doc Integration Corp', account_type: 'CUSTOMER', owner_id: '00000000-0000-0000-0000-000000000002' });
    expect(res.status).toBe(201);
    accountId = res.body.id;
  });

  it('uploads a PDF document', async () => {
    const res = await request(app)
      .post(`${BASE}/${accountId}/documents`)
      .set('Authorization', `Bearer ${AM_TOKEN}`)
      .attach('file', SMALL_PDF, { filename: 'integration-contract.pdf', contentType: 'application/pdf' })
      .field('document_type', 'CONTRACT')
      .field('version_label', 'v1.0');
    expect(res.status).toBe(201);
    expect(res.body.file_name).toBe('integration-contract.pdf');
    docId = res.body.id;
  });

  it('lists document in account documents', async () => {
    const res = await request(app)
      .get(`${BASE}/${accountId}/documents`)
      .set('Authorization', `Bearer ${AM_TOKEN}`);
    expect(res.status).toBe(200);
    const found = res.body.data.find((d: { id: string }) => d.id === docId);
    expect(found).toBeDefined();
  });

  it('downloads document successfully', async () => {
    const res = await request(app)
      .get(`${BASE}/${accountId}/documents/${docId}/download`)
      .set('Authorization', `Bearer ${AM_TOKEN}`);
    expect(res.status).toBe(200);
    expect(res.headers['content-disposition']).toContain('integration-contract.pdf');
  });

  it('admin deletes document', async () => {
    const res = await request(app)
      .delete(`${BASE}/${accountId}/documents/${docId}`)
      .set('Authorization', `Bearer ${ADMIN_TOKEN}`);
    expect(res.status).toBe(204);
  });

  it('document no longer accessible after delete', async () => {
    const res = await request(app)
      .get(`${BASE}/${accountId}/documents/${docId}/download`)
      .set('Authorization', `Bearer ${AM_TOKEN}`);
    expect(res.status).toBe(404);
  });
});
