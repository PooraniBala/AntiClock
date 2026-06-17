import path from 'path';
import fs from 'fs';
import { createError } from '../../middleware/errorHandler';
import { AuthUser } from '../../middleware/auth';
import {
  insertAccount, findAccountById, findAccountByExactName, updateAccount,
  archiveAccount, changeStatus, reassignOwner, listAccounts,
  getAccountWithEngagement, insertAuditLogs, listAuditLog,
  setParentAccount, getAncestorIds, getHierarchyTree,
  insertAccountNote, listAccountNotes, getAccountTimeline,
  insertDocument, listDocuments, findDocumentById, deleteDocument,
} from './account.model';
import {
  CreateAccountDto, UpdateAccountDto, ListAccountsQuery,
  AccountStatus, DocumentType, UploadDocumentDto,
} from './account.types';

const ALLOWED_MIME_TYPES = new Set([
  'application/pdf',
  'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
  'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
  'image/png',
  'image/jpeg',
]);

const UPLOAD_DIR = path.resolve(process.cwd(), 'uploads', 'accounts');

const VALID_TRANSITIONS: Record<AccountStatus, AccountStatus[]> = {
  [AccountStatus.ACTIVE]: [AccountStatus.INACTIVE, AccountStatus.CHURNED],
  [AccountStatus.INACTIVE]: [AccountStatus.ACTIVE, AccountStatus.CHURNED],
  [AccountStatus.CHURNED]: [],
};

// ── Account CRUD ──────────────────────────────────────────────────────────────

export async function createAccount(dto: CreateAccountDto, user: AuthUser) {
  const existing = await findAccountByExactName(dto.name);
  const duplicate_warning = !!existing;

  const account = await insertAccount({ ...dto, created_by: user.id });

  await insertAuditLogs(account.id, user.id, {
    name: { old: null, new: dto.name },
    account_type: { old: null, new: dto.account_type },
    status: { old: null, new: 'ACTIVE' },
    owner_id: { old: null, new: dto.owner_id },
  });

  return { ...account, duplicate_warning };
}

export async function patchAccount(id: string, changes: UpdateAccountDto, user: AuthUser) {
  const existing = await findAccountById(id);
  if (!existing) throw createError('Account not found', 404, 'ACCOUNT_NOT_FOUND');

  if (user.role === 'SALES_EXECUTIVE' && existing.owner_id !== user.id) {
    throw createError('You can only edit your own accounts', 403, 'FORBIDDEN');
  }

  const updated = await updateAccount(id, changes);

  const auditChanges: Record<string, { old: unknown; new: unknown }> = {};
  for (const [key, newVal] of Object.entries(changes)) {
    const oldVal = (existing as unknown as Record<string, unknown>)[key];
    if (oldVal !== newVal) auditChanges[key] = { old: oldVal, new: newVal };
  }
  if (Object.keys(auditChanges).length > 0) {
    await insertAuditLogs(id, user.id, auditChanges);
  }

  return updated;
}

export async function archiveAccountById(id: string, user: AuthUser) {
  const existing = await findAccountById(id);
  if (!existing) throw createError('Account not found', 404, 'ACCOUNT_NOT_FOUND');

  const archived = await archiveAccount(id);
  await insertAuditLogs(id, user.id, {
    archived_at: { old: null, new: new Date().toISOString() },
  });
  return archived;
}

export async function changeAccountStatus(id: string, newStatus: AccountStatus, user: AuthUser) {
  const existing = await findAccountById(id);
  if (!existing) throw createError('Account not found', 404, 'ACCOUNT_NOT_FOUND');

  if (newStatus === AccountStatus.CHURNED && user.role !== 'CRM_ADMIN') {
    throw createError('Only CRM Admin can set status to CHURNED', 403, 'FORBIDDEN');
  }

  const validNext = VALID_TRANSITIONS[existing.status as AccountStatus];
  if (!validNext.includes(newStatus)) {
    throw createError(
      `Cannot transition from ${existing.status} to ${newStatus}`,
      400,
      'INVALID_TRANSITION',
    );
  }

  const updated = await changeStatus(id, newStatus);
  await insertAuditLogs(id, user.id, {
    status: { old: existing.status, new: newStatus },
  });
  return updated;
}

export async function reassignAccountOwner(id: string, owner_id: string, user: AuthUser) {
  const existing = await findAccountById(id);
  if (!existing) throw createError('Account not found', 404, 'ACCOUNT_NOT_FOUND');

  const updated = await reassignOwner(id, owner_id);
  await insertAuditLogs(id, user.id, {
    owner_id: { old: existing.owner_id, new: owner_id },
  });
  return updated;
}

export async function getAccounts(query: ListAccountsQuery) {
  return listAccounts(query);
}

export async function getAccountById(id: string) {
  const account = await getAccountWithEngagement(id);
  if (!account) throw createError('Account not found', 404, 'ACCOUNT_NOT_FOUND');
  return account;
}

export async function getAuditLogForAccount(id: string, page: number, limit: number) {
  const existing = await findAccountById(id);
  if (!existing) throw createError('Account not found', 404, 'ACCOUNT_NOT_FOUND');
  return listAuditLog(id, page, limit);
}

// ── Hierarchy ─────────────────────────────────────────────────────────────────

export async function setAccountParent(id: string, parent_account_id: string | null, user: AuthUser) {
  const existing = await findAccountById(id);
  if (!existing) throw createError('Account not found', 404, 'ACCOUNT_NOT_FOUND');

  if (parent_account_id !== null) {
    const parent = await findAccountById(parent_account_id);
    if (!parent) throw createError('Parent account not found', 404, 'PARENT_NOT_FOUND');

    if (parent_account_id === id) {
      throw createError('An account cannot be its own parent', 400, 'CIRCULAR_REFERENCE');
    }

    const ancestorIds = await getAncestorIds(parent_account_id);
    if (ancestorIds.includes(id)) {
      throw createError('Circular parent reference detected', 400, 'CIRCULAR_REFERENCE');
    }
  }

  const updated = await setParentAccount(id, parent_account_id);
  await insertAuditLogs(id, user.id, {
    parent_account_id: { old: existing.parent_account_id, new: parent_account_id },
  });
  return updated;
}

export async function getAccountHierarchy(id: string) {
  const existing = await findAccountById(id);
  if (!existing) throw createError('Account not found', 404, 'ACCOUNT_NOT_FOUND');
  const tree = await getHierarchyTree(id);
  return { account_id: id, ...tree };
}

// ── Notes ─────────────────────────────────────────────────────────────────────

export async function addAccountNote(id: string, content: string, user: AuthUser) {
  const existing = await findAccountById(id);
  if (!existing) throw createError('Account not found', 404, 'ACCOUNT_NOT_FOUND');
  return insertAccountNote(id, user.id, content);
}

export async function getAccountNotes(id: string, page: number, limit: number) {
  const existing = await findAccountById(id);
  if (!existing) throw createError('Account not found', 404, 'ACCOUNT_NOT_FOUND');
  return listAccountNotes(id, page, limit);
}

export async function getAccountTimelines(id: string, page: number, limit: number) {
  const existing = await findAccountById(id);
  if (!existing) throw createError('Account not found', 404, 'ACCOUNT_NOT_FOUND');
  return getAccountTimeline(id, page, limit);
}

// ── Documents ─────────────────────────────────────────────────────────────────

export async function uploadDocument(
  id: string,
  file: Express.Multer.File,
  dto: UploadDocumentDto,
  user: AuthUser,
) {
  const existing = await findAccountById(id);
  if (!existing) throw createError('Account not found', 404, 'ACCOUNT_NOT_FOUND');

  if (!ALLOWED_MIME_TYPES.has(file.mimetype)) {
    throw createError('Unsupported file type', 422, 'INVALID_FILE_TYPE');
  }

  fs.mkdirSync(UPLOAD_DIR, { recursive: true });
  const fileName = `${Date.now()}-${file.originalname.replace(/[^a-zA-Z0-9._-]/g, '_')}`;
  const storagePath = path.join('accounts', fileName);
  const absolutePath = path.join(UPLOAD_DIR, fileName);
  fs.writeFileSync(absolutePath, file.buffer);

  return insertDocument({
    account_id: id,
    file_name: file.originalname,
    document_type: dto.document_type,
    version_label: dto.version_label ?? null,
    file_size: file.size,
    storage_path: storagePath,
    mime_type: file.mimetype,
    uploaded_by: user.id,
  });
}

export async function getDocuments(id: string) {
  const existing = await findAccountById(id);
  if (!existing) throw createError('Account not found', 404, 'ACCOUNT_NOT_FOUND');
  const data = await listDocuments(id);
  return { data, total: data.length };
}

export async function downloadDocument(accountId: string, docId: string) {
  const doc = await findDocumentById(docId);
  if (!doc || doc.account_id !== accountId) {
    throw createError('Document not found', 404, 'DOCUMENT_NOT_FOUND');
  }
  const absolutePath = path.join(UPLOAD_DIR, path.basename(doc.storage_path));
  return { absolutePath, fileName: doc.file_name };
}

export async function removeDocument(accountId: string, docId: string) {
  const doc = await findDocumentById(docId);
  if (!doc || doc.account_id !== accountId) {
    throw createError('Document not found', 404, 'DOCUMENT_NOT_FOUND');
  }
  try {
    const absolutePath = path.join(UPLOAD_DIR, path.basename(doc.storage_path));
    fs.unlinkSync(absolutePath);
  } catch {
    // File already gone — continue with DB deletion
  }
  await deleteDocument(docId);
}
