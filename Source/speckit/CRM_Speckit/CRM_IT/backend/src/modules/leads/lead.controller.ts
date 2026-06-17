import { Request, Response, NextFunction } from 'express';
import {
  createLead, getLead, getLeads, patchLead, mergeLeads, convertLead, getLeadActivities,
} from './lead.service';
import {
  createLeadSchema, updateLeadSchema, mergeLeadSchema,
  convertLeadSchema, listLeadsSchema,
} from './lead.validator';
import { getKanbanStageCounts, listLeads } from './lead.model';
import { QualificationStage, LeadSource } from './lead.types';
import { importQueue } from '../../config/queues';

function isAdmin(role: string): boolean {
  return role === 'CRM_ADMIN';
}

function isAdminOrManager(role: string): boolean {
  return role === 'CRM_ADMIN' || role === 'MANAGEMENT';
}

// POST /api/v1/leads
export async function createLeadHandler(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const parsed = createLeadSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(422).json({ error: 'VALIDATION_ERROR', message: 'Invalid input', details: parsed.error.flatten().fieldErrors });
      return;
    }
    const lead = await createLead(parsed.data, req.user!.id);
    res.status(201).json({ id: lead.id, lead_score: lead.lead_score, qualification_stage: lead.qualification_stage, assigned_to: lead.assigned_to });
  } catch (err: unknown) {
    const appErr = err as { code?: string; details?: Record<string, unknown>; message?: string; statusCode?: number };
    if (appErr.code === 'DUPLICATE_LEAD') {
      res.status(409).json({ error: 'DUPLICATE_LEAD', message: appErr.message, ...appErr.details });
      return;
    }
    next(err);
  }
}

// GET /api/v1/leads
export async function listLeadsHandler(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const parsed = listLeadsSchema.safeParse(req.query);
    if (!parsed.success) {
      res.status(422).json({ error: 'VALIDATION_ERROR', message: 'Invalid query', details: parsed.error.flatten().fieldErrors });
      return;
    }
    const result = await getLeads(
      { ...parsed.data, stage: parsed.data.stage as QualificationStage | undefined, source: parsed.data.source as LeadSource | undefined },
      req.user!.id,
      isAdminOrManager(req.user!.role)
    );
    res.json(result);
  } catch (err) { next(err); }
}

// GET /api/v1/leads/:id
export async function getLeadHandler(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const lead = await getLead(req.params.id!, req.user!.id, isAdminOrManager(req.user!.role));
    res.json(lead);
  } catch (err) { next(err); }
}

// PATCH /api/v1/leads/:id
export async function updateLeadHandler(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const parsed = updateLeadSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(422).json({ error: 'VALIDATION_ERROR', message: 'Invalid input', details: parsed.error.flatten().fieldErrors });
      return;
    }
    const lead = await patchLead(req.params.id!, parsed.data, req.user!.id, req.user!.role);
    res.json(lead);
  } catch (err) { next(err); }
}

// POST /api/v1/leads/:id/convert
export async function convertLeadHandler(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const parsed = convertLeadSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(422).json({ error: 'VALIDATION_ERROR', message: 'Invalid input', details: parsed.error.flatten().fieldErrors });
      return;
    }
    const result = await convertLead(req.params.id!, parsed.data, req.user!.id);
    res.status(201).json(result);
  } catch (err) { next(err); }
}

// POST /api/v1/leads/:id/merge
export async function mergeLeadHandler(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const parsed = mergeLeadSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(422).json({ error: 'VALIDATION_ERROR', message: 'Invalid input', details: parsed.error.flatten().fieldErrors });
      return;
    }
    const lead = await mergeLeads(req.params.id!, parsed.data.target_lead_id, req.user!.id);
    res.json(lead);
  } catch (err) { next(err); }
}

// GET /api/v1/leads/kanban
export async function kanbanHandler(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const assignedTo = isAdminOrManager(req.user!.role) ? (req.query.assigned_to as string | undefined) : req.user!.id;
    const limitPerStage = Number(req.query.limit_per_stage ?? 25);
    const page = Number(req.query.page_per_stage ?? 1);

    const stageCounts = await getKanbanStageCounts(assignedTo);
    const stages: Record<string, unknown> = {};

    for (const { qualification_stage, lead_count } of stageCounts) {
      const leads = await listLeads(
        { stage: qualification_stage as QualificationStage, assigned_to: assignedTo, page, limit: limitPerStage },
        assignedTo ?? req.user!.id,
        isAdminOrManager(req.user!.role)
      );
      stages[qualification_stage] = { total: lead_count, leads: leads.data };
    }

    res.json({ stages });
  } catch (err) { next(err); }
}

// GET /api/v1/leads/unassigned
export async function unassignedHandler(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const result = await listLeads({ assigned_to: undefined, page: 1, limit: 25 }, req.user!.id, true);
    const unassigned = { ...result, data: result.data.filter(l => !l.assigned_to) };
    res.json(unassigned);
  } catch (err) { next(err); }
}

// POST /api/v1/leads/import
export async function importLeadsHandler(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    if (!req.file) {
      res.status(422).json({ error: 'VALIDATION_ERROR', message: 'CSV file required' });
      return;
    }
    const job = await importQueue.add({ filePath: req.file.path, actorId: req.user!.id });
    res.status(202).json({
      import_job_id: job.id,
      status: 'QUEUED',
      status_url: `/api/v1/leads/import/${job.id}/status`,
    });
  } catch (err) { next(err); }
}

// GET /api/v1/leads/import/:jobId/status
export async function importStatusHandler(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const job = await importQueue.getJob(req.params.jobId!);
    if (!job) { res.status(404).json({ error: 'NOT_FOUND', message: 'Import job not found' }); return; }
    const state = await job.getState();
    const progress = job.progress() as Record<string, number> | number;
    res.json({ import_job_id: job.id, status: state.toUpperCase(), ...(typeof progress === 'object' ? progress : {}) });
  } catch (err) { next(err); }
}

// GET /api/v1/leads/:id/activities
export async function activitiesHandler(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const activities = await getLeadActivities(req.params.id!);
    res.json({ data: activities, meta: { total: activities.length } });
  } catch (err) { next(err); }
}
