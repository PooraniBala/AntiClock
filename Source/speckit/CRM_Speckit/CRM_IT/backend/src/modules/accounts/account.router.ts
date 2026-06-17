import { Router } from 'express';
import multer from 'multer';
import { authenticate } from '../../middleware/auth';
import { requireRoles, Role } from '../../middleware/rbac';
import {
  handleCreateAccount, handleListAccounts, handleGetAccount,
  handlePatchAccount, handleChangeStatus, handleReassignOwner,
  handleArchiveAccount, handleGetAuditLog,
  handleSetParent, handleGetHierarchy,
  handleAddNote, handleGetNotes, handleNoteNotAllowed, handleGetTimeline,
  handleUploadDocument, handleListDocuments, handleDownloadDocument, handleDeleteDocument,
} from './account.controller';

const router = Router();

const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 25 * 1024 * 1024 },
});

const ALL_ROLES: Role[] = ['SALES_EXECUTIVE', 'ACCOUNT_MANAGER', 'CRM_ADMIN'];
const AM_ADMIN: Role[] = ['ACCOUNT_MANAGER', 'CRM_ADMIN'];
const ADMIN_ONLY: Role[] = ['CRM_ADMIN'];

router.use(authenticate);

// ── Account CRUD ──────────────────────────────────────────────────────────────
router.post('/', requireRoles(...ALL_ROLES), handleCreateAccount);
router.get('/', requireRoles(...ALL_ROLES), handleListAccounts);
router.get('/:id', requireRoles(...ALL_ROLES), handleGetAccount);
router.patch('/:id', requireRoles(...ALL_ROLES), handlePatchAccount);
router.patch('/:id/status', requireRoles(...AM_ADMIN), handleChangeStatus);
router.patch('/:id/owner', requireRoles(...AM_ADMIN), handleReassignOwner);
router.delete('/:id', requireRoles(...ADMIN_ONLY), handleArchiveAccount);
router.get('/:id/audit-log', requireRoles(...AM_ADMIN), handleGetAuditLog);

// ── Hierarchy ─────────────────────────────────────────────────────────────────
router.patch('/:id/parent', requireRoles(...AM_ADMIN), handleSetParent);
router.get('/:id/hierarchy', requireRoles(...ALL_ROLES), handleGetHierarchy);

// ── Notes (append-only) ───────────────────────────────────────────────────────
router.post('/:id/notes', requireRoles(...ALL_ROLES), handleAddNote);
router.get('/:id/notes', requireRoles(...ALL_ROLES), handleGetNotes);
router.delete('/:id/notes/:noteId', handleNoteNotAllowed);
router.put('/:id/notes/:noteId', handleNoteNotAllowed);
router.patch('/:id/notes/:noteId', handleNoteNotAllowed);

// ── Activity Timeline ─────────────────────────────────────────────────────────
router.get('/:id/activities', requireRoles(...ALL_ROLES), handleGetTimeline);

// ── Documents ─────────────────────────────────────────────────────────────────
router.post('/:id/documents', requireRoles(...ALL_ROLES), upload.single('file'), handleUploadDocument);
router.get('/:id/documents', requireRoles(...ALL_ROLES), handleListDocuments);
router.get('/:id/documents/:docId/download', requireRoles(...ALL_ROLES), handleDownloadDocument);
router.delete('/:id/documents/:docId', requireRoles(...ADMIN_ONLY), handleDeleteDocument);

export default router;
