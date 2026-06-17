import { Request, Response, NextFunction } from 'express';

// Helper to extract string param (Express types req.params values as string already)
const p = (val: string | string[]): string => Array.isArray(val) ? val[0] : val;
import {
  createAccountSchema, updateAccountSchema, statusSchema, ownerSchema,
  parentSchema, listAccountsSchema, createNoteSchema, uploadDocumentSchema, paginationSchema,
} from './account.validator';
import {
  createAccount, patchAccount, archiveAccountById, changeAccountStatus,
  reassignAccountOwner, getAccounts, getAccountById, getAuditLogForAccount,
  setAccountParent, getAccountHierarchy,
  addAccountNote, getAccountNotes, getAccountTimelines,
  uploadDocument, getDocuments, downloadDocument, removeDocument,
} from './account.service';

export async function handleCreateAccount(req: Request, res: Response, next: NextFunction) {
  try {
    const dto = createAccountSchema.parse(req.body);
    const result = await createAccount(dto as Parameters<typeof createAccount>[0], req.user!);
    res.status(201).json(result);
  } catch (err) {
    next(err);
  }
}

export async function handleListAccounts(req: Request, res: Response, next: NextFunction) {
  try {
    const query = listAccountsSchema.parse(req.query);
    const result = await getAccounts(query);
    res.json(result);
  } catch (err) {
    next(err);
  }
}

export async function handleGetAccount(req: Request, res: Response, next: NextFunction) {
  try {
    const account = await getAccountById(p(req.params.id));
    res.json(account);
  } catch (err) {
    next(err);
  }
}

export async function handlePatchAccount(req: Request, res: Response, next: NextFunction) {
  try {
    const changes = updateAccountSchema.parse(req.body);
    const updated = await patchAccount(p(req.params.id), changes, req.user!);
    res.json(updated);
  } catch (err) {
    next(err);
  }
}

export async function handleChangeStatus(req: Request, res: Response, next: NextFunction) {
  try {
    const { status } = statusSchema.parse(req.body);
    const updated = await changeAccountStatus(p(req.params.id), status, req.user!);
    res.json(updated);
  } catch (err) {
    next(err);
  }
}

export async function handleReassignOwner(req: Request, res: Response, next: NextFunction) {
  try {
    const { owner_id } = ownerSchema.parse(req.body);
    const updated = await reassignAccountOwner(p(req.params.id), owner_id, req.user!);
    res.json(updated);
  } catch (err) {
    next(err);
  }
}

export async function handleArchiveAccount(req: Request, res: Response, next: NextFunction) {
  try {
    await archiveAccountById(p(req.params.id), req.user!);
    res.status(204).send();
  } catch (err) {
    next(err);
  }
}

export async function handleGetAuditLog(req: Request, res: Response, next: NextFunction) {
  try {
    const { page, limit } = paginationSchema.parse(req.query);
    const result = await getAuditLogForAccount(p(req.params.id), page, limit);
    res.json(result);
  } catch (err) {
    next(err);
  }
}

export async function handleSetParent(req: Request, res: Response, next: NextFunction) {
  try {
    const { parent_account_id } = parentSchema.parse(req.body);
    const updated = await setAccountParent(p(req.params.id), parent_account_id, req.user!);
    res.json(updated);
  } catch (err) {
    next(err);
  }
}

export async function handleGetHierarchy(req: Request, res: Response, next: NextFunction) {
  try {
    const hierarchy = await getAccountHierarchy(p(req.params.id));
    res.json(hierarchy);
  } catch (err) {
    next(err);
  }
}

export async function handleAddNote(req: Request, res: Response, next: NextFunction) {
  try {
    const { content } = createNoteSchema.parse(req.body);
    const note = await addAccountNote(p(req.params.id), content, req.user!);
    res.status(201).json(note);
  } catch (err) {
    next(err);
  }
}

export async function handleGetNotes(req: Request, res: Response, next: NextFunction) {
  try {
    const { page, limit } = paginationSchema.parse(req.query);
    const result = await getAccountNotes(p(req.params.id), page, limit);
    res.json(result);
  } catch (err) {
    next(err);
  }
}

export function handleNoteNotAllowed(_req: Request, res: Response) {
  res.status(405).json({ error: 'METHOD_NOT_ALLOWED', message: 'Account notes are append-only' });
}

export async function handleGetTimeline(req: Request, res: Response, next: NextFunction) {
  try {
    const { page, limit } = paginationSchema.parse(req.query);
    const result = await getAccountTimelines(p(req.params.id), page, limit);
    res.json(result);
  } catch (err) {
    next(err);
  }
}

export async function handleUploadDocument(req: Request, res: Response, next: NextFunction) {
  try {
    if (!req.file) {
      res.status(400).json({ error: 'INVALID_INPUT', message: 'No file uploaded' });
      return;
    }
    const dto = uploadDocumentSchema.parse(req.body);
    const doc = await uploadDocument(p(req.params.id), req.file, dto as Parameters<typeof uploadDocument>[2], req.user!);
    res.status(201).json(doc);
  } catch (err) {
    next(err);
  }
}

export async function handleListDocuments(req: Request, res: Response, next: NextFunction) {
  try {
    const result = await getDocuments(p(req.params.id));
    res.json(result);
  } catch (err) {
    next(err);
  }
}

export async function handleDownloadDocument(req: Request, res: Response, next: NextFunction) {
  try {
    const { absolutePath, fileName } = await downloadDocument(p(req.params.id), p(req.params.docId));
    res.download(absolutePath, fileName);
  } catch (err) {
    next(err);
  }
}

export async function handleDeleteDocument(req: Request, res: Response, next: NextFunction) {
  try {
    await removeDocument(p(req.params.id), p(req.params.docId));
    res.status(204).send();
  } catch (err) {
    next(err);
  }
}
