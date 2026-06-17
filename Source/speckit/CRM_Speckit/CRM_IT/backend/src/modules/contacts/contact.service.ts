import { createError } from '../../middleware/errorHandler';
import { db } from '../../db/knex';
import {
  insertContact,
  findContactById,
  findContactByEmail,
  updateContact,
  archiveContact,
  listContacts,
  mergeContacts,
  insertAccountLink,
  updateAccountLink,
  deleteAccountLink,
  getAccountLinksForContact,
  insertActivity,
  listActivities,
  insertTask,
  listTasks,
  getTaskById,
  updateTask,
  deleteOpenTask,
  listMyTasks,
  insertUnmatchedEmail,
  listUnmatchedEmails,
  resolveUnmatchedEmail as resolveUnmatchedEmailModel,
} from './contact.model';
import {
  Contact,
  ContactActivity,
  ContactTask,
  CreateContactDto,
  UpdateContactDto,
  MergeContactDto,
  CreateActivityDto,
  CreateTaskDto,
  UpdateTaskDto,
  ListContactsQuery,
  PaginatedResult,
  RoleTag,
  InteractionType,
  TaskStatus,
  EmailWebhookDto,
  UnmatchedEmail,
} from './contact.types';
import db from '../../db/knex';

// ─── Contact CRUD ─────────────────────────────────────────────────────────────

export async function detectDuplicate(email: string): Promise<Contact | null> {
  return findContactByEmail(email);
}

export async function createContact(dto: CreateContactDto, createdBy: string): Promise<Contact> {
  const existing = await detectDuplicate(dto.email);
  if (existing) {
    throw createError('A contact with this email already exists', 409, 'DUPLICATE_CONTACT', {
      existing_id: existing.id,
      merge_url: `/api/v1/contacts/${existing.id}/merge`,
    });
  }
  return insertContact({ ...dto, created_by: createdBy });
}

export async function patchContact(
  id: string,
  dto: UpdateContactDto,
  requesterId: string,
  requesterRole: string
): Promise<Contact> {
  const contact = await findContactById(id);
  if (!contact) throw createError('Contact not found', 404, 'NOT_FOUND');

  // Sales Executive and Account Manager can only update their own contacts
  if (requesterRole !== 'CRM_ADMIN' && contact.created_by !== requesterId) {
    throw createError('You can only update contacts you created', 403, 'FORBIDDEN');
  }

  const updated = await updateContact(id, dto);
  if (!updated) throw createError('Contact not found', 404, 'NOT_FOUND');
  return updated;
}

export async function archiveContactById(id: string): Promise<Contact> {
  const contact = await findContactById(id);
  if (!contact) throw createError('Contact not found', 404, 'NOT_FOUND');
  const archived = await archiveContact(id);
  if (!archived) throw createError('Contact not found', 404, 'NOT_FOUND');
  return archived;
}

export async function getContacts(query: ListContactsQuery): Promise<PaginatedResult<Contact>> {
  return listContacts(query);
}

export async function getContactById(id: string): Promise<Contact> {
  const contact = await findContactById(id);
  if (!contact) throw createError('Contact not found', 404, 'NOT_FOUND');
  return contact;
}

export async function mergeContactsService(
  sourceId: string,
  dto: MergeContactDto,
  requesterId: string
): Promise<Contact> {
  if (sourceId === dto.target_contact_id) {
    throw createError('Source and target must be different contacts', 400, 'INVALID_MERGE');
  }
  const source = await findContactById(sourceId);
  if (!source) throw createError('Source contact not found', 404, 'NOT_FOUND');
  const target = await findContactById(dto.target_contact_id);
  if (!target) throw createError('Target contact not found', 404, 'NOT_FOUND');

  const merged = await mergeContacts(sourceId, dto.target_contact_id);
  if (!merged) throw createError('Merge operation failed', 500, 'MERGE_FAILED');
  return merged;
}

// ─── Account Links ────────────────────────────────────────────────────────────

export async function linkAccount(
  contactId: string,
  accountId: string,
  roleTag: RoleTag,
  linkedBy: string
) {
  const contact = await findContactById(contactId);
  if (!contact) throw createError('Contact not found', 404, 'NOT_FOUND');

  const links = await getAccountLinksForContact(contactId);
  const exists = links.find((l) => l.account_id === accountId);
  if (exists) throw createError('Contact is already linked to this account', 409, 'ALREADY_LINKED');

  return insertAccountLink(contactId, accountId, roleTag, linkedBy);
}

export async function updateAccountLinkService(
  contactId: string,
  accountId: string,
  roleTag: RoleTag
) {
  const updated = await updateAccountLink(contactId, accountId, roleTag);
  if (!updated) throw createError('Account link not found', 404, 'NOT_FOUND');
  return updated;
}

export async function unlinkAccount(contactId: string, accountId: string) {
  const deleted = await deleteAccountLink(contactId, accountId);
  if (!deleted) throw createError('Account link not found', 404, 'NOT_FOUND');
}

// ─── Activities ───────────────────────────────────────────────────────────────

export async function logActivity(
  contactId: string,
  actorId: string,
  dto: CreateActivityDto
): Promise<ContactActivity> {
  const contact = await findContactById(contactId);
  if (!contact) throw createError('Contact not found', 404, 'NOT_FOUND');
  return insertActivity(contactId, actorId, dto);
}

export async function getActivities(
  contactId: string,
  page: number,
  limit: number,
  type?: string
): Promise<PaginatedResult<ContactActivity>> {
  const contact = await findContactById(contactId);
  if (!contact) throw createError('Contact not found', 404, 'NOT_FOUND');
  return listActivities(contactId, page, limit, type);
}

// ─── Tasks ────────────────────────────────────────────────────────────────────

export async function createTask(
  contactId: string,
  createdBy: string,
  dto: CreateTaskDto
): Promise<ContactTask> {
  const contact = await findContactById(contactId);
  if (!contact) throw createError('Contact not found', 404, 'NOT_FOUND');

  if (new Date(dto.due_date) <= new Date()) {
    throw createError('due_date must be in the future', 422, 'VALIDATION_ERROR');
  }

  return insertTask(contactId, createdBy, dto);
}

export async function getTasks(
  contactId: string,
  page: number,
  limit: number,
  status?: string
): Promise<PaginatedResult<ContactTask>> {
  const contact = await findContactById(contactId);
  if (!contact) throw createError('Contact not found', 404, 'NOT_FOUND');
  return listTasks(contactId, page, limit, status);
}

export async function completeOrUpdateTask(
  taskId: string,
  dto: UpdateTaskDto,
  requesterId: string
): Promise<ContactTask> {
  const task = await getTaskById(taskId);
  if (!task) throw createError('Task not found', 404, 'NOT_FOUND');
  const updated = await updateTask(taskId, dto);
  if (!updated) throw createError('Task not found', 404, 'NOT_FOUND');
  return updated;
}

export async function removeTask(
  taskId: string,
  requesterId: string,
  requesterRole: string
): Promise<void> {
  const task = await getTaskById(taskId);
  if (!task) throw createError('Task not found', 404, 'NOT_FOUND');
  if (task.created_by !== requesterId && requesterRole !== 'CRM_ADMIN') {
    throw createError('Only task creator or CRM Admin can delete tasks', 403, 'FORBIDDEN');
  }
  const deleted = await deleteOpenTask(taskId);
  if (!deleted) throw createError('Only OPEN tasks can be deleted', 400, 'INVALID_OPERATION');
}

export async function getMyTasks(
  assigneeId: string,
  page: number,
  limit: number,
  priority?: string,
  status?: string
) {
  return listMyTasks(assigneeId, page, limit, priority, status);
}

// ─── Email Webhook ────────────────────────────────────────────────────────────

export async function processEmailWebhook(dto: EmailWebhookDto): Promise<void> {
  const addresses = [dto.from, dto.to];
  let matched = false;

  for (const addr of addresses) {
    const contact = await findContactByEmail(addr);
    if (contact) {
      await insertActivity(contact.id, contact.created_by, {
        interaction_type: InteractionType.EMAIL_AUTO_LOGGED,
        occurred_at: dto.received_at,
        detail: dto.body_preview,
        outcome: dto.subject,
      });
      matched = true;
      break;
    }
  }

  if (!matched) {
    await insertUnmatchedEmail({
      from_address: dto.from,
      to_address: dto.to,
      subject: dto.subject,
      received_at: dto.received_at,
      raw_preview: dto.body_preview,
    });
  }
}

export async function getUnmatchedEmails(page: number, limit: number) {
  return listUnmatchedEmails(page, limit);
}

export async function reviewUnmatchedEmail(
  id: string,
  reviewedBy: string,
  contactId?: string,
  dismissed?: boolean
): Promise<UnmatchedEmail> {
  if (contactId) {
    const contact = await findContactById(contactId);
    if (!contact) throw createError('Contact not found', 404, 'NOT_FOUND');
    const email = await db('unmatched_emails').where({ id }).first();
    if (!email) throw createError('Unmatched email not found', 404, 'NOT_FOUND');
    // Create activity on the linked contact
    await insertActivity(contactId, reviewedBy, {
      interaction_type: InteractionType.EMAIL_AUTO_LOGGED,
      occurred_at: email.received_at,
      detail: email.raw_preview,
      outcome: email.subject,
    });
  }
  const updated = await resolveUnmatchedEmailModel(id, reviewedBy, contactId);
  if (!updated) throw createError('Unmatched email not found', 404, 'NOT_FOUND');
  return updated;
}
