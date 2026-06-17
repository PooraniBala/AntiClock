import { Router } from 'express';
import multer from 'multer';
import { authenticate } from '../../middleware/auth';
import { requireRoles } from '../../middleware/rbac';
import {
  createLeadHandler, listLeadsHandler, getLeadHandler, updateLeadHandler,
  convertLeadHandler, mergeLeadHandler, kanbanHandler, unassignedHandler,
  importLeadsHandler, importStatusHandler, activitiesHandler,
} from './lead.controller';

const upload = multer({ dest: '/tmp/crm-imports/' });

export const leadRouter = Router();

leadRouter.use(authenticate);

// Special routes before /:id
leadRouter.get('/kanban', kanbanHandler);
leadRouter.get('/unassigned', requireRoles('CRM_ADMIN'), unassignedHandler);
leadRouter.post('/import', requireRoles('CRM_ADMIN', 'MARKETING'), upload.single('file'), importLeadsHandler);
leadRouter.get('/import/:jobId/status', requireRoles('CRM_ADMIN', 'MARKETING'), importStatusHandler);

// Core CRUD
leadRouter.post('/', requireRoles('SALES_EXECUTIVE', 'MARKETING', 'CRM_ADMIN'), createLeadHandler);
leadRouter.get('/', listLeadsHandler);
leadRouter.get('/:id', getLeadHandler);
leadRouter.patch('/:id', requireRoles('SALES_EXECUTIVE', 'CRM_ADMIN'), updateLeadHandler);

// Actions
leadRouter.post('/:id/convert', requireRoles('SALES_EXECUTIVE', 'CRM_ADMIN'), convertLeadHandler);
leadRouter.post('/:id/merge', requireRoles('SALES_EXECUTIVE', 'CRM_ADMIN'), mergeLeadHandler);
leadRouter.get('/:id/activities', activitiesHandler);
