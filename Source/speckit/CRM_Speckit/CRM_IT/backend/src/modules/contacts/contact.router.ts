import { Router } from 'express';
import { authenticate } from '../../middleware/auth';
import { requireRoles } from '../../middleware/rbac';
import {
  handleCreateContact,
  handleListContacts,
  handleGetContact,
  handlePatchContact,
  handleArchiveContact,
  handleMergeContact,
  handleLinkAccount,
  handleUpdateAccountLink,
  handleUnlinkAccount,
  handleListActivities,
  handleCreateActivity,
  handleActivityNotAllowed,
  handleListTasks,
  handleCreateTask,
  handleUpdateTask,
  handleDeleteTask,
  handleMyTasks,
  handleListUnmatchedEmails,
  handleResolveUnmatchedEmail,
  handleEmailWebhook,
} from './contact.controller';

const router = Router();

// ─── Email webhook (no JWT — uses webhook secret) ─────────────────────────────
router.post('/email-webhook', handleEmailWebhook);

// ─── Contacts CRUD ─────────────────────────────────────────────────────────────
router.post('/', authenticate, requireRoles('SALES_EXECUTIVE', 'ACCOUNT_MANAGER', 'CRM_ADMIN'), handleCreateContact);
router.get('/', authenticate, handleListContacts);
router.get('/:id', authenticate, handleGetContact);
router.patch('/:id', authenticate, requireRoles('SALES_EXECUTIVE', 'ACCOUNT_MANAGER', 'CRM_ADMIN'), handlePatchContact);
router.delete('/:id', authenticate, requireRoles('CRM_ADMIN'), handleArchiveContact);
router.post('/:id/merge', authenticate, requireRoles('SALES_EXECUTIVE', 'ACCOUNT_MANAGER', 'CRM_ADMIN'), handleMergeContact);

// ─── Account links ─────────────────────────────────────────────────────────────
router.post('/:id/accounts', authenticate, requireRoles('SALES_EXECUTIVE', 'ACCOUNT_MANAGER', 'CRM_ADMIN'), handleLinkAccount);
router.patch('/:id/accounts/:accountId', authenticate, requireRoles('SALES_EXECUTIVE', 'ACCOUNT_MANAGER', 'CRM_ADMIN'), handleUpdateAccountLink);
router.delete('/:id/accounts/:accountId', authenticate, requireRoles('CRM_ADMIN'), handleUnlinkAccount);

// ─── Activities (append-only) ─────────────────────────────────────────────────
router.get('/:id/activities', authenticate, handleListActivities);
router.post('/:id/activities', authenticate, requireRoles('SALES_EXECUTIVE', 'ACCOUNT_MANAGER', 'CRM_ADMIN'), handleCreateActivity);
router.put('/:id/activities/:activityId', handleActivityNotAllowed);
router.patch('/:id/activities/:activityId', handleActivityNotAllowed);
router.delete('/:id/activities/:activityId', handleActivityNotAllowed);

// ─── Tasks ─────────────────────────────────────────────────────────────────────
router.get('/:id/tasks', authenticate, handleListTasks);
router.post('/:id/tasks', authenticate, requireRoles('SALES_EXECUTIVE', 'ACCOUNT_MANAGER', 'CRM_ADMIN'), handleCreateTask);
router.patch('/:id/tasks/:taskId', authenticate, requireRoles('SALES_EXECUTIVE', 'ACCOUNT_MANAGER', 'CRM_ADMIN'), handleUpdateTask);
router.delete('/:id/tasks/:taskId', authenticate, handleDeleteTask);

// ─── My Tasks (mounted at /api/v1/my) ─────────────────────────────────────────
export const myTasksRouter = Router();
myTasksRouter.get('/tasks', authenticate, handleMyTasks);

// ─── Unmatched Emails (mounted at /api/v1/unmatched-emails) ───────────────────
export const unmatchedEmailsRouter = Router();
unmatchedEmailsRouter.get('/', authenticate, requireRoles('CRM_ADMIN'), handleListUnmatchedEmails);
unmatchedEmailsRouter.patch('/:id', authenticate, requireRoles('CRM_ADMIN'), handleResolveUnmatchedEmail);

export default router;
