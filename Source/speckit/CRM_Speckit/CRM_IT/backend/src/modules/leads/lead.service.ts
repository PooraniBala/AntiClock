import {
  insertLead, findLeadById, findLeadByEmail, findLeadByPhone,
  updateLead, listLeads, insertActivity, listActivities,
  linkActivityToEntity, getActiveAssignmentRules, getActiveScoringConfig,
  getRoundRobinIndex, incrementRoundRobinIndex, getAllActiveLeads,
} from './lead.model';
import {
  Lead, ActionType, QualificationStage, LeadStatus, AssignmentRuleType,
  ConversionResult, CreateLeadDto, UpdateLeadDto, LeadListFilters,
  PaginatedResult, LeadActivity, ScoringCriterion,
} from './lead.types';
import { createError } from '../../middleware/errorHandler';

// ─── Duplicate detection ──────────────────────────────────────────────────────

export async function detectDuplicate(email: string, phone?: string): Promise<Lead | null> {
  const byEmail = await findLeadByEmail(email);
  if (byEmail) return byEmail;
  if (phone) {
    const normalised = normalisePhone(phone);
    if (normalised) {
      const byPhone = await findLeadByPhone(normalised);
      if (byPhone) return byPhone;
    }
  }
  return null;
}

function normalisePhone(phone: string): string | null {
  const digits = phone.replace(/\D/g, '');
  if (digits.length >= 10) return `+${digits}`;
  return null;
}

// ─── Assignment ───────────────────────────────────────────────────────────────

export async function assignLead(lead: Partial<CreateLeadDto>): Promise<string | null> {
  const rules = await getActiveAssignmentRules();
  for (const rule of rules) {
    if (!rule.active) continue;

    if (rule.rule_type === AssignmentRuleType.TERRITORY) {
      // Simplified territory match — extend with geo lookup in Phase 2
      if (rule.target_user_id) return rule.target_user_id;
    }

    if (rule.rule_type === AssignmentRuleType.SERVICE_TYPE) {
      if (rule.target_user_id) return rule.target_user_id;
    }

    if (rule.rule_type === AssignmentRuleType.ROUND_ROBIN && rule.target_team_id) {
      return roundRobinAssign(rule.target_team_id);
    }
  }
  return null; // Unassigned
}

async function roundRobinAssign(teamId: string): Promise<string | null> {
  // Fetch team members — placeholder; real impl queries users table
  const teamMembers: string[] = []; // injected via dependency in production
  if (teamMembers.length === 0) return null;
  const index = await getRoundRobinIndex(teamId);
  const assignedTo = teamMembers[index % teamMembers.length];
  await incrementRoundRobinIndex(teamId, (index + 1) % teamMembers.length);
  return assignedTo ?? null;
}

// ─── Scoring ──────────────────────────────────────────────────────────────────

export async function calculateLeadScore(lead: Partial<Lead>): Promise<{ score: number; stage: QualificationStage }> {
  const criteria = await getActiveScoringConfig();
  if (criteria.length === 0) return { score: 0, stage: QualificationStage.NEW };

  let totalScore = 0;
  let mqlThreshold = 40;
  let sqlThreshold = 70;

  const leadRecord: Record<string, string | null | undefined> = {
    company_size: undefined, // extend Lead entity with company_size in next iteration
    bant_budget: lead.bant_budget,
    bant_authority: lead.bant_authority,
    bant_need: lead.bant_need,
    bant_timeline: lead.bant_timeline,
  };

  for (const criterion of criteria) {
    mqlThreshold = criterion.mql_threshold;
    sqlThreshold = criterion.sql_threshold;
    const fieldValue = leadRecord[criterion.criterion_key];
    if (fieldValue && criterion.value_map[fieldValue] !== undefined) {
      totalScore += criterion.value_map[fieldValue] ?? 0;
    }
  }

  const score = Math.min(totalScore, 1000);
  let stage: QualificationStage;
  if (score >= sqlThreshold) stage = QualificationStage.SQL;
  else if (score >= mqlThreshold) stage = QualificationStage.MQL;
  else stage = QualificationStage.UNQUALIFIED;

  return { score, stage };
}

// ─── State transition guard ───────────────────────────────────────────────────

const VALID_TRANSITIONS: Record<QualificationStage, QualificationStage[]> = {
  [QualificationStage.NEW]: [QualificationStage.MQL, QualificationStage.UNQUALIFIED],
  [QualificationStage.MQL]: [QualificationStage.SQL, QualificationStage.UNQUALIFIED],
  [QualificationStage.SQL]: [QualificationStage.UNQUALIFIED, QualificationStage.CONVERTED],
  [QualificationStage.UNQUALIFIED]: [QualificationStage.MQL, QualificationStage.SQL],
  [QualificationStage.CONVERTED]: [],
};

export function validateStageTransition(from: QualificationStage, to: QualificationStage): void {
  const allowed = VALID_TRANSITIONS[from] ?? [];
  if (!allowed.includes(to)) {
    throw createError(
      `Invalid stage transition from ${from} to ${to}`,
      400,
      'INVALID_STAGE_TRANSITION',
      { from, to, allowed }
    );
  }
}

// ─── Create lead ──────────────────────────────────────────────────────────────

export async function createLead(
  dto: CreateLeadDto,
  actorId: string
): Promise<Lead> {
  const duplicate = await detectDuplicate(dto.email, dto.phone);
  if (duplicate) {
    const err = createError('Duplicate lead detected', 409, 'DUPLICATE_LEAD', {
      existing_id: duplicate.id,
      merge_url: `/api/v1/leads/${duplicate.id}/merge`,
    });
    throw err;
  }

  const assignedTo = await assignLead(dto);
  const { score, stage } = await calculateLeadScore({});

  const status = (dto.email && dto.company_name)
    ? LeadStatus.ACTIVE
    : LeadStatus.INCOMPLETE;

  const lead = await insertLead({
    ...dto,
    phone: dto.phone ? normalisePhone(dto.phone) ?? dto.phone : undefined,
    assigned_to: assignedTo,
    lead_score: score,
    qualification_stage: stage,
    status,
    created_by: actorId,
  });

  await insertActivity({
    lead_id: lead.id,
    actor_id: actorId,
    action_type: ActionType.CREATED,
    detail: `Lead created from ${dto.lead_source}`,
  });

  if (assignedTo) {
    await insertActivity({
      lead_id: lead.id,
      actor_id: actorId,
      action_type: ActionType.ASSIGNED,
      new_value: assignedTo,
    });
  }

  return lead;
}

// ─── Update lead ──────────────────────────────────────────────────────────────

export async function patchLead(
  id: string,
  dto: UpdateLeadDto,
  actorId: string,
  actorRole: string
): Promise<Lead> {
  const existing = await findLeadById(id);
  if (!existing) throw createError('Lead not found', 404, 'NOT_FOUND');

  const isAdmin = actorRole === 'CRM_ADMIN';
  const isOwner = existing.assigned_to === actorId;
  if (!isAdmin && !isOwner) throw createError('Forbidden', 403, 'FORBIDDEN');

  if (dto.qualification_stage && dto.qualification_stage !== existing.qualification_stage) {
    validateStageTransition(existing.qualification_stage, dto.qualification_stage);
    await insertActivity({
      lead_id: id,
      actor_id: actorId,
      action_type: ActionType.STAGE_CHANGED,
      previous_value: existing.qualification_stage,
      new_value: dto.qualification_stage,
    });
  }

  if (dto.assigned_to && dto.assigned_to !== existing.assigned_to) {
    await insertActivity({
      lead_id: id,
      actor_id: actorId,
      action_type: ActionType.ASSIGNED,
      previous_value: existing.assigned_to ?? undefined,
      new_value: dto.assigned_to,
    });
  }

  const bantChanged = dto.bant_budget || dto.bant_authority || dto.bant_need || dto.bant_timeline;
  let scoreUpdate: { lead_score?: number; qualification_stage?: QualificationStage } = {};
  if (bantChanged) {
    const merged = { ...existing, ...dto };
    const { score, stage } = await calculateLeadScore(merged);
    if (score !== existing.lead_score) {
      scoreUpdate = { lead_score: score, qualification_stage: stage };
      await insertActivity({
        lead_id: id,
        actor_id: actorId,
        action_type: ActionType.SCORE_UPDATED,
        previous_value: String(existing.lead_score),
        new_value: String(score),
      });
    }
  }

  return updateLead(id, { ...dto, ...scoreUpdate });
}

// ─── Merge leads ──────────────────────────────────────────────────────────────

export async function mergeLeads(
  sourceId: string,
  targetId: string,
  actorId: string
): Promise<Lead> {
  if (sourceId === targetId) throw createError('Source and target must differ', 400, 'INVALID_MERGE');

  const [source, target] = await Promise.all([findLeadById(sourceId), findLeadById(targetId)]);
  if (!source) throw createError('Source lead not found', 404, 'NOT_FOUND');
  if (!target) throw createError('Target lead not found', 404, 'NOT_FOUND');

  const activities = await listActivities(sourceId);
  for (const act of activities) {
    await linkActivityToEntity(act.id, 'ACCOUNT', targetId);
  }

  await updateLead(sourceId, { status: LeadStatus.ARCHIVED } as UpdateLeadDto & { status: string });
  await insertActivity({
    lead_id: targetId,
    actor_id: actorId,
    action_type: ActionType.MERGED,
    detail: `Merged from lead ${sourceId}`,
  });

  return target;
}

// ─── Convert lead ─────────────────────────────────────────────────────────────

export async function convertLead(
  leadId: string,
  dto: {
    account_name: string;
    existing_account_id?: string;
    contact_first_name: string;
    contact_last_name: string;
    contact_email: string;
    opportunity_name: string;
    opportunity_value?: number;
  },
  actorId: string
): Promise<ConversionResult> {
  const lead = await findLeadById(leadId);
  if (!lead) throw createError('Lead not found', 404, 'NOT_FOUND');
  if (lead.converted) throw createError('Lead already converted', 400, 'CONVERSION_NOT_ALLOWED');
  if (lead.qualification_stage !== QualificationStage.SQL) {
    throw createError('Lead must be in SQL stage to convert', 400, 'CONVERSION_NOT_ALLOWED');
  }

  const convertedAt = new Date();

  // Placeholder UUIDs — real impl inserts into accounts/contacts/opportunities tables
  const accountId = dto.existing_account_id ?? `acc-${Date.now()}`;
  const contactId = `con-${Date.now()}`;
  const opportunityId = `opp-${Date.now()}`;

  await updateLead(leadId, {
    converted: true,
    status: LeadStatus.CONVERTED,
    qualification_stage: QualificationStage.CONVERTED,
    converted_account_id: accountId,
    converted_contact_id: contactId,
    converted_opportunity_id: opportunityId,
    converted_at: convertedAt,
  } as UpdateLeadDto & { converted: boolean; status: string; converted_account_id: string; converted_contact_id: string; converted_opportunity_id: string; converted_at: Date });

  const activities = await listActivities(leadId);
  for (const act of activities) {
    await linkActivityToEntity(act.id, 'ACCOUNT', accountId);
    await linkActivityToEntity(act.id, 'CONTACT', contactId);
  }

  const convActivity = await insertActivity({
    lead_id: leadId,
    actor_id: actorId,
    action_type: ActionType.CONVERTED,
    detail: `Converted to Account:${accountId} Contact:${contactId} Opportunity:${opportunityId}`,
  });

  await linkActivityToEntity(convActivity.id, 'ACCOUNT', accountId);
  await linkActivityToEntity(convActivity.id, 'CONTACT', contactId);

  return { lead_id: leadId, account_id: accountId, contact_id: contactId, opportunity_id: opportunityId, converted_at: convertedAt };
}

// ─── Read operations ──────────────────────────────────────────────────────────

export async function getLead(id: string, actorId: string, isAdmin: boolean): Promise<Lead> {
  const lead = await findLeadById(id);
  if (!lead) throw createError('Lead not found', 404, 'NOT_FOUND');
  if (!isAdmin && lead.assigned_to !== actorId) throw createError('Forbidden', 403, 'FORBIDDEN');
  return lead;
}

export async function getLeads(
  filters: LeadListFilters,
  actorId: string,
  isAdmin: boolean
): Promise<PaginatedResult<Lead>> {
  return listLeads(filters, actorId, isAdmin);
}

export async function getLeadActivities(leadId: string): Promise<LeadActivity[]> {
  return listActivities(leadId);
}

// ─── Bulk score recalculation ─────────────────────────────────────────────────

export async function recalculateAllScores(): Promise<void> {
  const leads = await getAllActiveLeads();
  const criteria: ScoringCriterion[] = await getActiveScoringConfig();
  if (criteria.length === 0) return;

  const BATCH_SIZE = 500;
  for (let i = 0; i < leads.length; i += BATCH_SIZE) {
    const batch = leads.slice(i, i + BATCH_SIZE);
    await Promise.all(batch.map(async (lead) => {
      const { score, stage } = await calculateLeadScore(lead);
      if (score !== lead.lead_score || stage !== lead.qualification_stage) {
        await updateLead(lead.id, { lead_score: score, qualification_stage: stage });
      }
    }));
  }
}
