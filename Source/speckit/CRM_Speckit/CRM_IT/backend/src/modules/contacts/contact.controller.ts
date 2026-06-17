import { Request, Response, NextFunction } from 'express';
import {
  createContact,
  patchContact,
  archiveContactById,
  getContacts,
  getContactById,
  mergeContactsService,
  linkAccount,
  updateAccountLinkService,
  unlinkAccount,
  logActivity,
  getActivities,
  createTask,
  getTasks,
  completeOrUpdateTask,
  removeTask,
  getMyTasks,
  processEmailWebhook,
  getUnmatchedEmails,
  reviewUnmatchedEmail,
} from './contact.service';
import {
  createContactSchema,
  updateContactSchema,
  mergeContactSchema,
  listContactsSchema,
  accountLinkSchema,
  updateAccountLinkSchema,
  createActivitySchema,
  createTaskSchema,
  updateTaskSchema,
  emailWebhookSchema,
  resolveUnmatchedEmailSchema,
} from './contact.validator';
import { createError } from '../../middleware/errorHandler';
import { RoleTag } from './contact.types';

// ─── Contacts ─────────────────────────────────────────────────────────────────

export async function handleCreateContact(req: Request, res: Response, next: NextFunction) {
  try {
    const dto = createContactSchema.parse(req.body);
    const contact = await createContact(dto, req.user!.id);
    res.status(201).json({ id: contact.id, email: contact.email, status: contact.status });
  } catch (err) {
    next(err);
  }
}

export async function handleListContacts(req: Request, res: Response, next: NextFunction) {
  try {
    const query = listContactsSchema.parse(req.query);
    const result = await getContacts(query);
    res.json(result);
  } catch (err) {
    next(err);
  }
}

export async function handleGetContact(req: Request, res: Response, next: NextFunction) {
  try {
    const contact = await getContactById(req.params.id);
    res.json(contact);
  } catch (err) {
    next(err);
  }
}

export async function handlePatchContact(req: Request, res: Response, next: NextFunction) {
  try {
    const dto = updateContactSchema.parse(req.body);
    const contact = await patchContact(req.params.id, dto, req.user!.id, req.user!.role);
    res.json(contact);
  } catch (err) {
    next(err);
  }
}

export async function handleArchiveContact(req: Request, res: Response, next: NextFunction) {
  try {
    const contact = await archiveContactById(req.params.id);
    res.json({ id: contact.id, status: contact.status });
  } catch (err) {
    next(err);
  }
}

export async function handleMergeContact(req: Request, res: Response, next: NextFunction) {
  try {
    const dto = mergeContactSchema.parse(req.body);
    const contact = await mergeContactsService(req.params.id, dto, req.user!.id);
    res.json(contact);
  } catch (err) {
    next(err);
  }
}

// ─── Account Links ─────────────────────────────────────────────────────────────

export async function handleLinkAccount(req: Request, res: Response, next: NextFunction) {
  try {
    const dto = accountLinkSchema.parse(req.body);
    const link = await linkAccount(req.params.id, dto.account_id, dto.role_tag as RoleTag, req.user!.id);
    res.status(201).json(link);
  } catch (err) {
    next(err);
  }
}

export async function handleUpdateAccountLink(req: Request, res: Response, next: NextFunction) {
  try {
    const dto = updateAccountLinkSchema.parse(req.body);
    const link = await updateAccountLinkService(req.params.id, req.params.accountId, dto.role_tag as RoleTag);
    res.json(link);
  } catch (err) {
    next(err);
  }
}

export async function handleUnlinkAccount(req: Request, res: Response, next: NextFunction) {
  try {
    await unlinkAccount(req.params.id, req.params.accountId);
    res.json({ message: 'Account link removed' });
  } catch (err) {
    next(err);
  }
}

// ─── Activities ────────────────────────────────────────────────────────────────

export async function handleListActivities(req: Request, res: Response, next: NextFunction) {
  try {
    const page = parseInt(req.query.page as string) || 1;
    const limit = Math.min(parseInt(req.query.limit as string) || 25, 100);
    const type = req.query.type as string | undefined;
    const result = await getActivities(req.params.id, page, limit, type);
    res.json(result);
  } catch (err) {
    next(err);
  }
}

export async function handleCreateActivity(req: Request, res: Response, next: NextFunction) {
  try {
    const dto = createActivitySchema.parse(req.body);
    const activity = await logActivity(req.params.id, req.user!.id, dto);
    res.status(201).json({ id: activity.id, interaction_type: activity.interaction_type, occurred_at: activity.occurred_at });
  } catch (err) {
    next(err);
  }
}

// Activities are immutable — no update or delete
export async function handleActivityNotAllowed(req: Request, res: Response) {
  res.status(405).json({ error: 'METHOD_NOT_ALLOWED', message: 'Activities are immutable' });
}

// ─── Tasks ─────────────────────────────────────────────────────────────────────

export async function handleListTasks(req: Request, res: Response, next: NextFunction) {
  try {
    const page = parseInt(req.query.page as string) || 1;
    const limit = Math.min(parseInt(req.query.limit as string) || 25, 100);
    const status = req.query.status as string | undefined;
    const result = await getTasks(req.params.id, page, limit, status);
    res.json(result);
  } catch (err) {
    next(err);
  }
}

export async function handleCreateTask(req: Request, res: Response, next: NextFunction) {
  try {
    const dto = createTaskSchema.parse(req.body);
    const task = await createTask(req.params.id, req.user!.id, dto);
    res.status(201).json({ id: task.id, status: task.status, due_date: task.due_date });
  } catch (err) {
    next(err);
  }
}

export async function handleUpdateTask(req: Request, res: Response, next: NextFunction) {
  try {
    const dto = updateTaskSchema.parse(req.body);
    const task = await completeOrUpdateTask(req.params.taskId, dto, req.user!.id);
    res.json(task);
  } catch (err) {
    next(err);
  }
}

export async function handleDeleteTask(req: Request, res: Response, next: NextFunction) {
  try {
    await removeTask(req.params.taskId, req.user!.id, req.user!.role);
    res.json({ message: 'Task deleted' });
  } catch (err) {
    next(err);
  }
}

// ─── My Tasks ──────────────────────────────────────────────────────────────────

export async function handleMyTasks(req: Request, res: Response, next: NextFunction) {
  try {
    const page = parseInt(req.query.page as string) || 1;
    const limit = Math.min(parseInt(req.query.limit as string) || 25, 100);
    const priority = req.query.priority as string | undefined;
    const status = req.query.status as string | undefined;
    const result = await getMyTasks(req.user!.id, page, limit, priority, status);
    res.json(result);
  } catch (err) {
    next(err);
  }
}

// ─── Unmatched Emails ──────────────────────────────────────────────────────────

export async function handleListUnmatchedEmails(req: Request, res: Response, next: NextFunction) {
  try {
    const page = parseInt(req.query.page as string) || 1;
    const limit = Math.min(parseInt(req.query.limit as string) || 25, 100);
    const result = await getUnmatchedEmails(page, limit);
    res.json(result);
  } catch (err) {
    next(err);
  }
}

export async function handleResolveUnmatchedEmail(req: Request, res: Response, next: NextFunction) {
  try {
    const body = resolveUnmatchedEmailSchema.parse(req.body);
    const contactId = 'contact_id' in body ? body.contact_id : undefined;
    const dismissed = 'dismissed' in body ? body.dismissed : false;
    const result = await reviewUnmatchedEmail(req.params.id, req.user!.id, contactId, dismissed);
    res.json(result);
  } catch (err) {
    next(err);
  }
}

// ─── Email Webhook ─────────────────────────────────────────────────────────────

export async function handleEmailWebhook(req: Request, res: Response, next: NextFunction) {
  try {
    const webhookSecret = process.env.EMAIL_WEBHOOK_SECRET;
    if (webhookSecret && req.headers['x-webhook-secret'] !== webhookSecret) {
      return res.status(401).json({ error: 'UNAUTHORIZED' });
    }
    const dto = emailWebhookSchema.parse(req.body);
    // Fire-and-forget — webhook must not block
    processEmailWebhook(dto).catch(() => {});
    res.status(202).json({ received: true });
  } catch (err) {
    next(err);
  }
}
