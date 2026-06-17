import { db } from '../../db/knex';
import {
  Account, AccountAuditLog, AccountNote, AccountDocument,
  AccountWithEngagement, PaginatedResult, ListAccountsQuery,
  CreateAccountDto, UpdateAccountDto, EngagementScore,
} from './account.types';

// ── Helpers ──────────────────────────────────────────────────────────────────

function computeEngagementScore(count: number): EngagementScore {
  if (count >= 5) return 'HIGH';
  if (count >= 2) return 'MEDIUM';
  return 'LOW';
}

// ── Account CRUD ──────────────────────────────────────────────────────────────

export async function insertAccount(dto: CreateAccountDto & { created_by: string }): Promise<Account> {
  const [row] = await db('accounts').insert(dto).returning('*');
  return row;
}

export async function findAccountById(id: string): Promise<Account | null> {
  const row = await db('accounts').where({ id }).first();
  return row ?? null;
}

export async function findAccountByExactName(name: string): Promise<Account | null> {
  const row = await db('accounts').whereRaw('lower(name) = lower(?)', [name]).first();
  return row ?? null;
}

export async function updateAccount(id: string, changes: Partial<UpdateAccountDto>): Promise<Account | null> {
  const [row] = await db('accounts')
    .where({ id })
    .update({ ...changes, updated_at: db.fn.now() })
    .returning('*');
  return row ?? null;
}

export async function archiveAccount(id: string): Promise<Account | null> {
  const [row] = await db('accounts')
    .where({ id })
    .update({ archived_at: db.fn.now(), updated_at: db.fn.now() })
    .returning('*');
  return row ?? null;
}

export async function changeStatus(id: string, status: string): Promise<Account | null> {
  const [row] = await db('accounts')
    .where({ id })
    .update({ status, updated_at: db.fn.now() })
    .returning('*');
  return row ?? null;
}

export async function reassignOwner(id: string, owner_id: string): Promise<Account | null> {
  const [row] = await db('accounts')
    .where({ id })
    .update({ owner_id, updated_at: db.fn.now() })
    .returning('*');
  return row ?? null;
}

export async function listAccounts(query: ListAccountsQuery): Promise<PaginatedResult<Account>> {
  const { q, account_type, status = 'ACTIVE', owner_id, page = 1, limit = 25 } = query;
  let qb = db('accounts').whereNull('archived_at');

  if (status) qb = qb.where('status', status);
  if (account_type) qb = qb.where('account_type', account_type);
  if (owner_id) qb = qb.where('owner_id', owner_id);
  if (q) {
    qb = qb.whereRaw(
      `to_tsvector('english', name || ' ' || COALESCE(industry,'') || ' ' || account_type::text) @@ plainto_tsquery('english', ?)`,
      [q],
    );
  }

  const [{ count }] = await qb.clone().count<[{ count: string }]>('* as count');
  const data = await qb
    .select('*')
    .orderBy('created_at', 'desc')
    .limit(limit)
    .offset((page - 1) * limit);

  return { data, total: parseInt(count, 10), page, limit };
}

export async function getAccountWithEngagement(id: string): Promise<AccountWithEngagement | null> {
  const account = await findAccountById(id);
  if (!account) return null;

  const linkedContactIds = await db('contact_account_links')
    .where('account_id', id)
    .pluck('contact_id');

  let activityCount = 0;
  let lastActivity: string | null = null;

  if (linkedContactIds.length > 0) {
    const [row] = await db('contact_activities')
      .whereIn('contact_id', linkedContactIds)
      .where('occurred_at', '>=', db.raw(`NOW() - INTERVAL '30 days'`))
      .count<[{ count: string }]>('* as count');
    activityCount = parseInt(row.count, 10);

    const latest = await db('contact_activities')
      .whereIn('contact_id', linkedContactIds)
      .max('occurred_at as latest')
      .first();
    lastActivity = latest?.latest ?? null;
  }

  const daysSince = lastActivity
    ? Math.floor((Date.now() - new Date(lastActivity).getTime()) / (1000 * 60 * 60 * 24))
    : null;

  return {
    ...account,
    engagement_score: computeEngagementScore(activityCount),
    days_since_last_interaction: daysSince,
  };
}

// ── Audit Log ─────────────────────────────────────────────────────────────────

export async function insertAuditLog(
  account_id: string,
  changed_by: string,
  field_name: string,
  old_value: string | null,
  new_value: string | null,
): Promise<void> {
  await db('account_audit_log').insert({ account_id, changed_by, field_name, old_value, new_value });
}

export async function insertAuditLogs(
  account_id: string,
  changed_by: string,
  changes: Record<string, { old: unknown; new: unknown }>,
): Promise<void> {
  const rows = Object.entries(changes).map(([field_name, { old: old_value, new: new_value }]) => ({
    account_id,
    changed_by,
    field_name,
    old_value: old_value != null ? String(old_value) : null,
    new_value: new_value != null ? String(new_value) : null,
  }));
  if (rows.length > 0) await db('account_audit_log').insert(rows);
}

export async function listAuditLog(
  account_id: string,
  page = 1,
  limit = 25,
): Promise<PaginatedResult<AccountAuditLog>> {
  const [{ count }] = await db('account_audit_log')
    .where({ account_id })
    .count<[{ count: string }]>('* as count');
  const data = await db('account_audit_log')
    .where({ account_id })
    .orderBy('changed_at', 'desc')
    .limit(limit)
    .offset((page - 1) * limit);
  return { data, total: parseInt(count, 10), page, limit };
}

// ── Hierarchy ─────────────────────────────────────────────────────────────────

export async function setParentAccount(id: string, parent_account_id: string | null): Promise<Account | null> {
  const [row] = await db('accounts')
    .where({ id })
    .update({ parent_account_id, updated_at: db.fn.now() })
    .returning('*');
  return row ?? null;
}

export async function getAncestorIds(id: string): Promise<string[]> {
  const result = await db.raw<{ rows: Array<{ id: string }> }>(`
    WITH RECURSIVE ancestors AS (
      SELECT id, parent_account_id FROM accounts WHERE id = ?
      UNION ALL
      SELECT a.id, a.parent_account_id
      FROM accounts a
      INNER JOIN ancestors anc ON a.id = anc.parent_account_id
    )
    SELECT id FROM ancestors WHERE id != ?
  `, [id, id]);
  return result.rows.map((r) => r.id);
}

export async function getHierarchyTree(id: string): Promise<{
  ancestors: Array<{ id: string; name: string; level: number }>;
  children: Array<{ id: string; name: string; level: number; children: unknown[] }>;
}> {
  const ancestorsResult = await db.raw<{ rows: Array<{ id: string; name: string; depth: number }> }>(`
    WITH RECURSIVE ancestors AS (
      SELECT id, name, parent_account_id, 1 AS depth
      FROM accounts WHERE id = (SELECT parent_account_id FROM accounts WHERE id = ?)
      UNION ALL
      SELECT a.id, a.name, a.parent_account_id, anc.depth + 1
      FROM accounts a
      INNER JOIN ancestors anc ON a.id = anc.parent_account_id
      WHERE anc.depth < 5
    )
    SELECT id, name, depth FROM ancestors ORDER BY depth DESC
  `, [id]);

  const ancestors = ancestorsResult.rows.map((r, i) => ({
    id: r.id,
    name: r.name,
    level: -(ancestorsResult.rows.length - i),
  }));

  const childrenResult = await db.raw<{ rows: Array<{ id: string; name: string; parent_account_id: string | null; depth: number }> }>(`
    WITH RECURSIVE descendants AS (
      SELECT id, name, parent_account_id, 1 AS depth
      FROM accounts WHERE parent_account_id = ?
      UNION ALL
      SELECT a.id, a.name, a.parent_account_id, d.depth + 1
      FROM accounts a
      INNER JOIN descendants d ON a.parent_account_id = d.id
      WHERE d.depth < 5
    )
    SELECT id, name, parent_account_id, depth FROM descendants ORDER BY depth, name
  `, [id]);

  function buildTree(
    rows: Array<{ id: string; name: string; parent_account_id: string | null; depth: number }>,
    parentId: string,
    depth: number,
  ): Array<{ id: string; name: string; level: number; children: unknown[] }> {
    return rows
      .filter((r) => r.parent_account_id === parentId && r.depth === depth)
      .map((r) => ({
        id: r.id,
        name: r.name,
        level: r.depth,
        children: buildTree(rows, r.id, r.depth + 1),
      }));
  }

  return {
    ancestors,
    children: buildTree(childrenResult.rows, id, 1),
  };
}

// ── Notes ─────────────────────────────────────────────────────────────────────

export async function insertAccountNote(
  account_id: string,
  author_id: string,
  content: string,
): Promise<AccountNote> {
  const [row] = await db('account_notes').insert({ account_id, author_id, content }).returning('*');
  return row;
}

export async function listAccountNotes(
  account_id: string,
  page = 1,
  limit = 25,
): Promise<PaginatedResult<AccountNote>> {
  const [{ count }] = await db('account_notes')
    .where({ account_id })
    .count<[{ count: string }]>('* as count');
  const data = await db('account_notes')
    .where({ account_id })
    .orderBy('created_at', 'desc')
    .limit(limit)
    .offset((page - 1) * limit);
  return { data, total: parseInt(count, 10), page, limit };
}

export async function getAccountTimeline(
  account_id: string,
  page = 1,
  limit = 25,
): Promise<PaginatedResult<unknown>> {
  const linkedContactIds = await db('contact_account_links')
    .where('account_id', account_id)
    .pluck('contact_id') as string[];

  // Fetch notes and activities separately then merge in application layer
  const notes = await db('account_notes')
    .where({ account_id })
    .select('id', 'created_at as occurred_at', 'content', 'author_id')
    .then((rows) => rows.map((r) => ({ ...r, source: 'ACCOUNT_NOTE' })));

  let activities: unknown[] = [];
  if (linkedContactIds.length > 0) {
    activities = await db('contact_activities as ca')
      .leftJoin('contacts as c', 'ca.contact_id', 'c.id')
      .whereIn('ca.contact_id', linkedContactIds)
      .select(
        'ca.id', 'ca.occurred_at', 'ca.contact_id', 'ca.interaction_type',
        'ca.notes', 'ca.duration_minutes',
        db.raw(`c.name as contact_name`),
      )
      .then((rows) => rows.map((r) => ({ ...r, source: 'CONTACT_ACTIVITY' })));
  }

  const all = [...notes, ...activities].sort((a, b) => {
    const ta = new Date((a as { occurred_at: string }).occurred_at).getTime();
    const tb = new Date((b as { occurred_at: string }).occurred_at).getTime();
    return tb - ta;
  });

  const total = all.length;
  const data = all.slice((page - 1) * limit, page * limit);

  return { data, total, page, limit };
}

// ── Documents ─────────────────────────────────────────────────────────────────

export async function insertDocument(doc: Omit<AccountDocument, 'id' | 'uploaded_at'>): Promise<AccountDocument> {
  const [row] = await db('account_documents').insert(doc).returning('*');
  return row;
}

export async function listDocuments(account_id: string): Promise<AccountDocument[]> {
  return db('account_documents').where({ account_id }).orderBy('uploaded_at', 'desc');
}

export async function findDocumentById(id: string): Promise<AccountDocument | null> {
  const row = await db('account_documents').where({ id }).first();
  return row ?? null;
}

export async function deleteDocument(id: string): Promise<void> {
  await db('account_documents').where({ id }).delete();
}
