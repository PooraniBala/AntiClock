import { db } from '../../db/knex';
import {
  Contact,
  ContactActivity,
  ContactAccountLink,
  ContactTask,
  UnmatchedEmail,
  CreateContactDto,
  UpdateContactDto,
  CreateActivityDto,
  CreateTaskDto,
  UpdateTaskDto,
  ListContactsQuery,
  PaginatedResult,
  RoleTag,
  ContactStatus,
  TaskStatus,
} from './contact.types';

// ─── Contacts ────────────────────────────────────────────────────────────────

export async function insertContact(
  dto: CreateContactDto & { source?: string; created_by: string }
): Promise<Contact> {
  const [row] = await db('contacts')
    .insert({
      ...dto,
      email: dto.email.trim().toLowerCase(),
      source: dto.source ?? 'MANUAL',
    })
    .returning('*');
  return { ...row, accounts: [] };
}

export async function findContactById(id: string): Promise<Contact | null> {
  const row = await db('contacts').where({ id }).first();
  if (!row) return null;
  const accounts = await getAccountLinksForContact(id);
  return { ...row, accounts };
}

export async function findContactByEmail(email: string): Promise<Contact | null> {
  const row = await db('contacts')
    .whereRaw('lower(email) = ?', [email.trim().toLowerCase()])
    .first();
  if (!row) return null;
  return { ...row, accounts: [] };
}

export async function updateContact(id: string, dto: UpdateContactDto): Promise<Contact | null> {
  const [row] = await db('contacts')
    .where({ id })
    .update({ ...dto, updated_at: db.fn.now() })
    .returning('*');
  if (!row) return null;
  const accounts = await getAccountLinksForContact(id);
  return { ...row, accounts };
}

export async function archiveContact(id: string): Promise<Contact | null> {
  const [row] = await db('contacts')
    .where({ id })
    .update({ status: ContactStatus.ARCHIVED, updated_at: db.fn.now() })
    .returning('*');
  if (!row) return null;
  return { ...row, accounts: [] };
}

export async function listContacts(query: ListContactsQuery): Promise<PaginatedResult<Contact>> {
  const { search, account_id, role_tag, status, page = 1, limit = 25, sort = 'created_at:desc' } = query;
  const [sortField, sortDir] = sort.split(':');

  let q = db('contacts').where({ status });

  if (search) {
    q = q.whereRaw(
      `to_tsvector('english', first_name || ' ' || last_name || ' ' || email || ' ' || coalesce(designation,'')) @@ plainto_tsquery('english', ?)`,
      [search]
    );
  }

  if (account_id) {
    q = q.whereIn('id', db('contact_account_links').select('contact_id').where({ account_id }));
  }

  if (role_tag) {
    q = q.whereIn(
      'id',
      db('contact_account_links').select('contact_id').where({ role_tag })
    );
  }

  const [{ count }] = await q.clone().count('* as count');
  const total = parseInt(count as string, 10);

  const rows = await q
    .orderBy(sortField ?? 'created_at', (sortDir ?? 'desc') as 'asc' | 'desc')
    .limit(limit)
    .offset((page - 1) * limit)
    .select('contacts.*');

  const data: Contact[] = await Promise.all(
    rows.map(async (r: any) => ({ ...r, accounts: await getAccountLinksForContact(r.id) }))
  );

  return { data, meta: { page, limit, total, total_pages: Math.ceil(total / limit) } };
}

// ─── Merge ───────────────────────────────────────────────────────────────────

export async function mergeContacts(sourceId: string, targetId: string): Promise<Contact | null> {
  await db.transaction(async (trx) => {
    // Re-link activities
    await trx('contact_activities').where({ contact_id: sourceId }).update({ contact_id: targetId });

    // Re-link tasks
    await trx('contact_tasks').where({ contact_id: sourceId }).update({ contact_id: targetId });

    // Merge account links — skip duplicates
    const sourceLinks = await trx('contact_account_links').where({ contact_id: sourceId });
    for (const link of sourceLinks) {
      const exists = await trx('contact_account_links')
        .where({ contact_id: targetId, account_id: link.account_id })
        .first();
      if (!exists) {
        await trx('contact_account_links').insert({ ...link, contact_id: targetId });
      }
    }

    // Archive source
    await trx('contacts')
      .where({ id: sourceId })
      .update({ status: ContactStatus.ARCHIVED, updated_at: trx.fn.now() });
  });

  return findContactById(targetId);
}

// ─── Account Links ───────────────────────────────────────────────────────────

export async function getAccountLinksForContact(contactId: string): Promise<any[]> {
  return db('contact_account_links').where({ contact_id: contactId });
}

export async function insertAccountLink(
  contactId: string,
  accountId: string,
  roleTag: RoleTag,
  linkedBy: string
): Promise<ContactAccountLink> {
  const [row] = await db('contact_account_links')
    .insert({ contact_id: contactId, account_id: accountId, role_tag: roleTag, linked_by: linkedBy })
    .returning('*');
  return row;
}

export async function updateAccountLink(
  contactId: string,
  accountId: string,
  roleTag: RoleTag
): Promise<ContactAccountLink | null> {
  const [row] = await db('contact_account_links')
    .where({ contact_id: contactId, account_id: accountId })
    .update({ role_tag: roleTag })
    .returning('*');
  return row ?? null;
}

export async function deleteAccountLink(contactId: string, accountId: string): Promise<boolean> {
  const count = await db('contact_account_links')
    .where({ contact_id: contactId, account_id: accountId })
    .delete();
  return count > 0;
}

// ─── Activities ──────────────────────────────────────────────────────────────

export async function insertActivity(
  contactId: string,
  actorId: string,
  dto: CreateActivityDto
): Promise<ContactActivity> {
  const [row] = await db('contact_activities')
    .insert({
      contact_id: contactId,
      actor_id: actorId,
      interaction_type: dto.interaction_type,
      occurred_at: dto.occurred_at,
      duration_minutes: dto.duration_minutes ?? null,
      outcome: dto.outcome ?? null,
      detail: dto.detail ?? null,
    })
    .returning('*');
  return row;
}

export async function listActivities(
  contactId: string,
  page = 1,
  limit = 25,
  type?: string
): Promise<PaginatedResult<ContactActivity>> {
  let q = db('contact_activities').where({ contact_id: contactId });
  if (type) q = q.where({ interaction_type: type });

  const [{ count }] = await q.clone().count('* as count');
  const total = parseInt(count as string, 10);

  const data = await q
    .orderBy('occurred_at', 'desc')
    .limit(limit)
    .offset((page - 1) * limit);

  return { data, meta: { page, limit, total, total_pages: Math.ceil(total / limit) } };
}

// ─── Tasks ───────────────────────────────────────────────────────────────────

export async function insertTask(
  contactId: string,
  createdBy: string,
  dto: CreateTaskDto
): Promise<ContactTask> {
  const [row] = await db('contact_tasks')
    .insert({
      contact_id: contactId,
      created_by: createdBy,
      title: dto.title,
      description: dto.description ?? null,
      due_date: dto.due_date,
      priority: dto.priority ?? 'MEDIUM',
      assignee_id: dto.assignee_id,
    })
    .returning('*');
  return row;
}

export async function listTasks(
  contactId: string,
  page = 1,
  limit = 25,
  status?: string
): Promise<PaginatedResult<ContactTask>> {
  let q = db('contact_tasks').where({ contact_id: contactId });
  if (status && status !== 'all') q = q.where({ status });

  const [{ count }] = await q.clone().count('* as count');
  const total = parseInt(count as string, 10);

  const data = await q.orderBy('due_date', 'asc').limit(limit).offset((page - 1) * limit);
  return { data, meta: { page, limit, total, total_pages: Math.ceil(total / limit) } };
}

export async function getTaskById(id: string): Promise<ContactTask | null> {
  return db('contact_tasks').where({ id }).first() ?? null;
}

export async function updateTask(id: string, dto: UpdateTaskDto): Promise<ContactTask | null> {
  const update: Record<string, any> = { ...dto, updated_at: db.fn.now() };
  if (dto.status === TaskStatus.COMPLETE) {
    update.completed_at = db.fn.now();
  }
  const [row] = await db('contact_tasks').where({ id }).update(update).returning('*');
  return row ?? null;
}

export async function deleteOpenTask(id: string): Promise<boolean> {
  const count = await db('contact_tasks')
    .where({ id })
    .whereIn('status', [TaskStatus.OPEN])
    .delete();
  return count > 0;
}

export async function listMyTasks(
  assigneeId: string,
  page = 1,
  limit = 25,
  priority?: string,
  status?: string
): Promise<PaginatedResult<ContactTask & { contact: any }>> {
  let q = db('contact_tasks as ct')
    .join('contacts as c', 'ct.contact_id', 'c.id')
    .where('ct.assignee_id', assigneeId);

  if (status) {
    q = q.whereIn('ct.status', status === 'all' ? [TaskStatus.OPEN, TaskStatus.OVERDUE, TaskStatus.COMPLETE] : [status]);
  } else {
    q = q.whereIn('ct.status', [TaskStatus.OPEN, TaskStatus.OVERDUE]);
  }

  if (priority) q = q.where('ct.priority', priority);

  const [{ count }] = await q.clone().count('* as count');
  const total = parseInt(count as string, 10);

  const rows = await q
    .orderBy('ct.due_date', 'asc')
    .limit(limit)
    .offset((page - 1) * limit)
    .select('ct.*', db.raw('json_build_object(\'id\', c.id, \'first_name\', c.first_name, \'last_name\', c.last_name) as contact'));

  return { data: rows, meta: { page, limit, total, total_pages: Math.ceil(total / limit) } };
}

export async function markTasksOverdue(): Promise<number> {
  const count = await db('contact_tasks')
    .where({ status: TaskStatus.OPEN })
    .where('due_date', '<', db.fn.now())
    .update({ status: TaskStatus.OVERDUE, updated_at: db.fn.now() });
  return count;
}

// ─── Unmatched Emails ────────────────────────────────────────────────────────

export async function insertUnmatchedEmail(data: {
  from_address: string;
  to_address: string;
  subject?: string;
  received_at: string;
  raw_preview?: string;
}): Promise<UnmatchedEmail> {
  const [row] = await db('unmatched_emails').insert(data).returning('*');
  return row;
}

export async function listUnmatchedEmails(
  page = 1,
  limit = 25
): Promise<PaginatedResult<UnmatchedEmail>> {
  const q = db('unmatched_emails').whereNull('reviewed_at');
  const [{ count }] = await q.clone().count('* as count');
  const total = parseInt(count as string, 10);
  const data = await q.orderBy('received_at', 'desc').limit(limit).offset((page - 1) * limit);
  return { data, meta: { page, limit, total, total_pages: Math.ceil(total / limit) } };
}

export async function resolveUnmatchedEmail(
  id: string,
  reviewedBy: string,
  contactId?: string
): Promise<UnmatchedEmail | null> {
  const [row] = await db('unmatched_emails')
    .where({ id })
    .update({ reviewed_by: reviewedBy, reviewed_at: db.fn.now() })
    .returning('*');
  return row ?? null;
}
