import request from 'supertest';
import app from '../../src/app';

const AM_TOKEN = 'test-account-manager-token';
const SE_TOKEN = 'test-sales-executive-token';
const BASE = '/api/v1/accounts';

async function createAccount(name: string) {
  const res = await request(app)
    .post(BASE)
    .set('Authorization', `Bearer ${AM_TOKEN}`)
    .send({ name, account_type: 'CUSTOMER', owner_id: '00000000-0000-0000-0000-000000000002' });
  return res.body.id as string;
}

describe('PATCH /api/v1/accounts/:id/parent', () => {
  let parentId: string;
  let childId: string;

  beforeAll(async () => {
    parentId = await createAccount('Hierarchy Parent Corp');
    childId = await createAccount('Hierarchy Child Corp');
  });

  it('200 sets parent account', async () => {
    const res = await request(app)
      .patch(`${BASE}/${childId}/parent`)
      .set('Authorization', `Bearer ${AM_TOKEN}`)
      .send({ parent_account_id: parentId });
    expect(res.status).toBe(200);
    expect(res.body.parent_account_id).toBe(parentId);
  });

  it('200 removes parent (null)', async () => {
    const res = await request(app)
      .patch(`${BASE}/${childId}/parent`)
      .set('Authorization', `Bearer ${AM_TOKEN}`)
      .send({ parent_account_id: null });
    expect(res.status).toBe(200);
    expect(res.body.parent_account_id).toBeNull();
  });

  it('400 circular reference: child as parent of parent', async () => {
    // Set up: parentId → childId
    await request(app)
      .patch(`${BASE}/${childId}/parent`)
      .set('Authorization', `Bearer ${AM_TOKEN}`)
      .send({ parent_account_id: parentId });

    // Attempt: parentId → childId (circular)
    const res = await request(app)
      .patch(`${BASE}/${parentId}/parent`)
      .set('Authorization', `Bearer ${AM_TOKEN}`)
      .send({ parent_account_id: childId });
    expect(res.status).toBe(400);
    expect(res.body.error).toBe('CIRCULAR_REFERENCE');
  });

  it('400 self-parent', async () => {
    const res = await request(app)
      .patch(`${BASE}/${parentId}/parent`)
      .set('Authorization', `Bearer ${AM_TOKEN}`)
      .send({ parent_account_id: parentId });
    expect(res.status).toBe(400);
    expect(res.body.error).toBe('CIRCULAR_REFERENCE');
  });

  it('404 parent account not found', async () => {
    const res = await request(app)
      .patch(`${BASE}/${childId}/parent`)
      .set('Authorization', `Bearer ${AM_TOKEN}`)
      .send({ parent_account_id: '00000000-0000-0000-0000-000000000099' });
    expect(res.status).toBe(404);
    expect(res.body.error).toBe('PARENT_NOT_FOUND');
  });

  it('403 SE cannot set parent', async () => {
    const res = await request(app)
      .patch(`${BASE}/${childId}/parent`)
      .set('Authorization', `Bearer ${SE_TOKEN}`)
      .send({ parent_account_id: parentId });
    expect(res.status).toBe(403);
  });
});

describe('GET /api/v1/accounts/:id/hierarchy', () => {
  let parentId: string;
  let childId: string;

  beforeAll(async () => {
    parentId = await createAccount('Hierarchy Tree Parent');
    childId = await createAccount('Hierarchy Tree Child');
    await request(app)
      .patch(`${BASE}/${childId}/parent`)
      .set('Authorization', `Bearer ${AM_TOKEN}`)
      .send({ parent_account_id: parentId });
  });

  it('200 returns hierarchy tree structure', async () => {
    const res = await request(app)
      .get(`${BASE}/${parentId}/hierarchy`)
      .set('Authorization', `Bearer ${AM_TOKEN}`);
    expect(res.status).toBe(200);
    expect(res.body).toHaveProperty('account_id');
    expect(res.body).toHaveProperty('ancestors');
    expect(res.body).toHaveProperty('children');
    expect(Array.isArray(res.body.children)).toBe(true);
    expect(res.body.children.some((c: { id: string }) => c.id === childId)).toBe(true);
  });

  it('200 SE can view hierarchy', async () => {
    const res = await request(app)
      .get(`${BASE}/${parentId}/hierarchy`)
      .set('Authorization', `Bearer ${SE_TOKEN}`);
    expect(res.status).toBe(200);
  });
});
