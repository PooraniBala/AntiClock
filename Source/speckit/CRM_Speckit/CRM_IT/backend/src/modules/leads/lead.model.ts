import { db } from '../../db/knex';
import {
  Lead, LeadActivity, AssignmentRule, ScoringCriterion,
  CreateLeadDto, UpdateLeadDto, LeadListFilters, PaginatedResult, ActionType,
} from './lead.types';

export async function insertLead(data: CreateLeadDto & {
  id?: string;
  assigned_to: string | null;
  lead_score: number;
  qualification_stage: string;
  status: string;
  created_by: string;
}): Promise<Lead> {
  const [lead] = await db('leads').insert({
    ...data,
    email: data.email.toLowerCase().trim(),
  }).returning('*');
  return lead as Lead;
}

export async function findLeadById(id: string): Promise<Lead | undefined> {
  return db('leads').where({ id }).first() as Promise<Lead | undefined>;
}

export async function findLeadByEmail(email: string): Promise<Lead | undefined> {
  return db('leads').whereRaw('lower(email) = ?', [email.toLowerCase().trim()]).first() as Promise<Lead | undefined>;
}

export async function findLeadByPhone(phone: string): Promise<Lead | undefined> {
  return db('leads').where({ phone }).first() as Promise<Lead | undefined>;
}

export async function updateLead(id: string, data: Partial<UpdateLeadDto> & { updated_at?: Date; status?: string; converted?: boolean; converted_account_id?: string; converted_contact_id?: string; converted_opportunity_id?: string; converted_at?: Date; lead_score?: number; qualification_stage?: string }): Promise<Lead> {
  const [lead] = await db('leads').where({ id }).update({
    ...data,
    updated_at: new Date(),
  }).returning('*');
  return lead as Lead;
}

export async function listLeads(
  filters: LeadListFilters,
  actorId: string,
  isAdmin: boolean
): Promise<PaginatedResult<Lead>> {
  const { page = 1, limit = 25, stage, assigned_to, source, search, sort = 'created_at:desc' } = filters;
  const offset = (page - 1) * limit;

  let query = db('leads');

  if (!isAdmin) {
    query = query.where('assigned_to', actorId);
  } else if (assigned_to) {
    query = query.where('assigned_to', assigned_to);
  }

  if (stage) query = query.where('qualification_stage', stage);
  if (source) query = query.where('lead_source', source);
  if (search) {
    query = query.where((q) =>
      q.whereILike('first_name', `%${search}%`)
       .orWhereILike('last_name', `%${search}%`)
       .orWhereILike('email', `%${search}%`)
       .orWhereILike('company_name', `%${search}%`)
    );
  }

  const [sortField, sortDir] = sort.split(':');
  const countResult = await query.clone().count('* as count').first();
  const total = Number((countResult as { count: string })?.count ?? 0);

  const data = await query
    .orderBy(sortField ?? 'created_at', (sortDir ?? 'desc') as 'asc' | 'desc')
    .limit(limit)
    .offset(offset)
    .select('*') as Lead[];

  return {
    data,
    meta: { page, limit, total, total_pages: Math.ceil(total / limit) },
  };
}

export async function insertActivity(data: {
  lead_id: string;
  actor_id: string;
  action_type: ActionType;
  previous_value?: string | null;
  new_value?: string | null;
  detail?: string | null;
}): Promise<LeadActivity> {
  const [activity] = await db('lead_activities').insert(data).returning('*');
  return activity as LeadActivity;
}

export async function listActivities(leadId: string): Promise<LeadActivity[]> {
  return db('lead_activities')
    .where('lead_id', leadId)
    .orderBy('created_at', 'desc') as Promise<LeadActivity[]>;
}

export async function linkActivityToEntity(
  leadActivityId: string,
  entityType: 'ACCOUNT' | 'CONTACT',
  entityId: string
): Promise<void> {
  await db('entity_activities').insert({ lead_activity_id: leadActivityId, entity_type: entityType, entity_id: entityId });
}

export async function getActiveAssignmentRules(): Promise<AssignmentRule[]> {
  return db('lead_assignment_rules')
    .where('active', true)
    .orderBy('priority', 'asc') as Promise<AssignmentRule[]>;
}

export async function getActiveScoringConfig(): Promise<ScoringCriterion[]> {
  return db('lead_scoring_config').where('active', true) as Promise<ScoringCriterion[]>;
}

export async function getRoundRobinIndex(teamId: string): Promise<number> {
  const row = await db('round_robin_state').where('team_id', teamId).first();
  return (row as { current_index: number } | undefined)?.current_index ?? 0;
}

export async function incrementRoundRobinIndex(teamId: string, newIndex: number): Promise<void> {
  await db('round_robin_state')
    .insert({ team_id: teamId, current_index: newIndex, updated_at: new Date() })
    .onConflict('team_id')
    .merge(['current_index', 'updated_at']);
}

export async function getAllActiveLeads(): Promise<Lead[]> {
  return db('leads').whereNotIn('status', ['CONVERTED', 'ARCHIVED']) as Promise<Lead[]>;
}

export async function refreshMaterializedView(): Promise<void> {
  await db.raw('REFRESH MATERIALIZED VIEW CONCURRENTLY lead_stage_counts');
}

export async function getKanbanStageCounts(assignedTo?: string): Promise<{ qualification_stage: string; lead_count: number }[]> {
  let query = db('lead_stage_counts').select('qualification_stage', 'lead_count');
  if (assignedTo) query = query.where('assigned_to', assignedTo);
  return query as Promise<{ qualification_stage: string; lead_count: number }[]>;
}
