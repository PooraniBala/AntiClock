import request from 'supertest';
import app from '../../src/app';
import path from 'path';
import fs from 'fs';

const AM_TOKEN = 'test-account-manager-token';
const SE_TOKEN = 'test-sales-executive-token';
const ADMIN_TOKEN = 'test-admin-token';
const BASE = '/api/v1/accounts';

async function createTestAccount() {
  const res = await request(app)
    .post(BASE)
    .set('Authorization', `Bearer ${AM_TOKEN}`)
    .send({ name: 'Docs Test Corp', account_type: 'CUSTOMER', owner_id: '00000000-0000-0000-0000-000000000002' });
  return res.body.id as string;
}

const SMALL_PDF = Buffer.from('%PDF-1.4 small test file');

describe('POST /api/v1/accounts/:id/documents', () => {
  let accountId: string;

  beforeAll(async () => { accountId = await createTestAccount(); });

  it('201 uploads a document with valid fields', async () => {
    const res = await request(app)
      .post(`${BASE}/${accountId}/documents`)
      .set('Authorization', `Bearer ${AM_TOKEN}`)
      .attach('file', SMALL_PDF, { filename: 'contract.pdf', contentType: 'application/pdf' })
      .field('document_type', 'CONTRACT')
      .field('version_label', 'v1.0');
    expect(res.status).toBe(201);
    expect(res.body).toHaveProperty('id');
    expect(res.body.file_name).toBe('contract.pdf');
    expect(res.body.document_type).toBe('CONTRACT');
    expect(res.body.version_label).toBe('v1.0');
  });

  it('422 on unsupported MIME type', async () => {
    const res = await request(app)
      .post(`${BASE}/${accountId}/documents`)
      .set('Authorization', `Bearer ${AM_TOKEN}`)
      .attach('file', Buffer.from('test'), { filename: 'script.exe', contentType: 'application/octet-stream' })
      .field('document_type', 'OTHER');
    expect(res.status).toBe(422);
    expect(res.body.error).toBe('INVALID_FILE_TYPE');
  });

  it('400 on missing file', async () => {
    const res = await request(app)
      .post(`${BASE}/${accountId}/documents`)
      .set('Authorization', `Bearer ${AM_TOKEN}`)
      .field('document_type', 'OTHER');
    expect(res.status).toBe(400);
  });
});

describe('GET /api/v1/accounts/:id/documents', () => {
  let accountId: string;

  beforeAll(async () => {
    accountId = await createTestAccount();
    await request(app)
      .post(`${BASE}/${accountId}/documents`)
      .set('Authorization', `Bearer ${AM_TOKEN}`)
      .attach('file', SMALL_PDF, { filename: 'proposal.pdf', contentType: 'application/pdf' })
      .field('document_type', 'PROPOSAL');
  });

  it('200 lists documents', async () => {
    const res = await request(app)
      .get(`${BASE}/${accountId}/documents`)
      .set('Authorization', `Bearer ${AM_TOKEN}`);
    expect(res.status).toBe(200);
    expect(Array.isArray(res.body.data)).toBe(true);
    expect(res.body.total).toBeGreaterThan(0);
  });
});

describe('DELETE /api/v1/accounts/:id/documents/:docId', () => {
  let accountId: string;
  let docId: string;

  beforeAll(async () => {
    accountId = await createTestAccount();
    const uploadRes = await request(app)
      .post(`${BASE}/${accountId}/documents`)
      .set('Authorization', `Bearer ${AM_TOKEN}`)
      .attach('file', SMALL_PDF, { filename: 'nda.pdf', contentType: 'application/pdf' })
      .field('document_type', 'NDA');
    docId = uploadRes.body.id;
  });

  it('403 SE cannot delete document', async () => {
    const res = await request(app)
      .delete(`${BASE}/${accountId}/documents/${docId}`)
      .set('Authorization', `Bearer ${SE_TOKEN}`);
    expect(res.status).toBe(403);
  });

  it('204 Admin can delete document', async () => {
    const res = await request(app)
      .delete(`${BASE}/${accountId}/documents/${docId}`)
      .set('Authorization', `Bearer ${ADMIN_TOKEN}`);
    expect(res.status).toBe(204);
  });

  it('404 after deletion', async () => {
    const res = await request(app)
      .get(`${BASE}/${accountId}/documents/${docId}/download`)
      .set('Authorization', `Bearer ${AM_TOKEN}`);
    expect(res.status).toBe(404);
  });
});

describe('GET /api/v1/accounts/:id/documents/:docId/download', () => {
  let accountId: string;
  let docId: string;

  beforeAll(async () => {
    accountId = await createTestAccount();
    const uploadRes = await request(app)
      .post(`${BASE}/${accountId}/documents`)
      .set('Authorization', `Bearer ${AM_TOKEN}`)
      .attach('file', SMALL_PDF, { filename: 'sow.pdf', contentType: 'application/pdf' })
      .field('document_type', 'SOW');
    docId = uploadRes.body.id;
  });

  it('200 download returns file with Content-Disposition header', async () => {
    const res = await request(app)
      .get(`${BASE}/${accountId}/documents/${docId}/download`)
      .set('Authorization', `Bearer ${AM_TOKEN}`);
    expect(res.status).toBe(200);
    expect(res.headers['content-disposition']).toContain('sow.pdf');
  });
});
