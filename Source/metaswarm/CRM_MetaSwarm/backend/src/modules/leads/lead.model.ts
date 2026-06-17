import knex from "../../db/knex";
import {
  Lead,
  LeadStatus,
  LeadSource,
  QualificationStage,
  BantData,
  CreateLeadInput,
  PaginatedResult,
} from "../../types/lead.types";

// ---------------------------------------------------------------------------
// Filters for list queries
// ---------------------------------------------------------------------------

export interface ListFilters {
  page?: number;
  limit?: number;
  status?: LeadStatus;
  leadSource?: LeadSource;
  assignedRepId?: string;
  qualificationStage?: QualificationStage;
}

// ---------------------------------------------------------------------------
// DB row shape (snake_case columns)
// ---------------------------------------------------------------------------

interface LeadRow {
  id: string;
  first_name: string;
  last_name: string;
  email: string;
  phone?: string;
  company_name?: string;
  job_title?: string;
  lead_source: string;
  utm_params?: string | null;
  assigned_rep_id?: string;
  qualification_stage: string;
  lead_score: number;
  bant?: string | null;
  status: string;
  converted: boolean;
  converted_at?: Date;
  account_id?: string;
  contact_id?: string;
  opportunity_id?: string;
  created_at: Date;
  updated_at: Date;
}

// ---------------------------------------------------------------------------
// Row → domain mapper
// ---------------------------------------------------------------------------

function rowToLead(row: LeadRow): Lead {
  return {
    id: row.id,
    firstName: row.first_name,
    lastName: row.last_name,
    email: row.email,
    phone: row.phone,
    companyName: row.company_name,
    jobTitle: row.job_title,
    leadSource: row.lead_source as LeadSource,
    utmParams:
      row.utm_params != null
        ? (JSON.parse(row.utm_params) as Record<string, string>)
        : undefined,
    assignedRepId: row.assigned_rep_id,
    qualificationStage: row.qualification_stage as QualificationStage,
    leadScore: row.lead_score,
    bant:
      row.bant != null
        ? (JSON.parse(row.bant) as BantData)
        : {},
    status: row.status as LeadStatus,
    converted: row.converted,
    convertedAt: row.converted_at,
    accountId: row.account_id,
    contactId: row.contact_id,
    opportunityId: row.opportunity_id,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

// ---------------------------------------------------------------------------
// LeadModel
// ---------------------------------------------------------------------------

export class LeadModel {
  async findById(id: string): Promise<Lead | null> {
    const row = await knex<LeadRow>("leads").where({ id }).first();
    return row ? rowToLead(row) : null;
  }

  async findByEmail(email: string): Promise<Lead | null> {
    const row = await knex<LeadRow>("leads").where({ email }).first();
    return row ? rowToLead(row) : null;
  }

  async findByPhone(phone: string): Promise<Lead | null> {
    const row = await knex<LeadRow>("leads").where({ phone }).first();
    return row ? rowToLead(row) : null;
  }

  async list(filters: ListFilters): Promise<PaginatedResult<Lead>> {
    const page = filters.page ?? 1;
    const limit = filters.limit ?? 20;
    const offset = (page - 1) * limit;

    const query = knex<LeadRow>("leads");

    if (filters.status) query.where({ status: filters.status });
    if (filters.leadSource) query.where({ lead_source: filters.leadSource });
    if (filters.assignedRepId)
      query.where({ assigned_rep_id: filters.assignedRepId });
    if (filters.qualificationStage)
      query.where({ qualification_stage: filters.qualificationStage });

    const [countResult, rows] = await Promise.all([
      query.clone().count<{ count: string }[]>("id as count").first(),
      query.offset(offset).limit(limit).select("*"),
    ]);

    const total = parseInt(String(countResult?.count ?? "0"), 10);

    return {
      data: rows.map(rowToLead),
      meta: {
        page,
        limit,
        total,
        totalPages: Math.ceil(total / limit),
      },
    };
  }

  async create(
    input: CreateLeadInput & {
      qualificationStage: QualificationStage;
      leadScore: number;
      status: LeadStatus;
    }
  ): Promise<Lead> {
    const [row] = await knex<LeadRow>("leads")
      .insert({
        first_name: input.firstName,
        last_name: input.lastName,
        email: input.email,
        phone: input.phone,
        company_name: input.companyName,
        job_title: input.jobTitle,
        lead_source: input.leadSource,
        utm_params: input.utmParams
          ? JSON.stringify(input.utmParams)
          : null,
        assigned_rep_id: input.assignedRepId,
        qualification_stage: input.qualificationStage,
        lead_score: input.leadScore,
        bant: input.bant ? JSON.stringify(input.bant) : null,
        status: input.status,
        converted: false,
      })
      .returning("*");

    return rowToLead(row);
  }

  async update(id: string, input: Partial<Lead>): Promise<Lead | null> {
    const patch: Partial<LeadRow> = {};

    if (input.firstName !== undefined) patch.first_name = input.firstName;
    if (input.lastName !== undefined) patch.last_name = input.lastName;
    if (input.email !== undefined) patch.email = input.email;
    if (input.phone !== undefined) patch.phone = input.phone;
    if (input.companyName !== undefined) patch.company_name = input.companyName;
    if (input.jobTitle !== undefined) patch.job_title = input.jobTitle;
    if (input.leadSource !== undefined) patch.lead_source = input.leadSource;
    if (input.utmParams !== undefined)
      patch.utm_params = JSON.stringify(input.utmParams);
    if (input.assignedRepId !== undefined)
      patch.assigned_rep_id = input.assignedRepId;
    if (input.qualificationStage !== undefined)
      patch.qualification_stage = input.qualificationStage;
    if (input.leadScore !== undefined) patch.lead_score = input.leadScore;
    if (input.bant !== undefined) patch.bant = JSON.stringify(input.bant);
    if (input.status !== undefined) patch.status = input.status;
    if (input.converted !== undefined) patch.converted = input.converted;
    if (input.convertedAt !== undefined) patch.converted_at = input.convertedAt;
    if (input.accountId !== undefined) patch.account_id = input.accountId;
    if (input.contactId !== undefined) patch.contact_id = input.contactId;
    if (input.opportunityId !== undefined)
      patch.opportunity_id = input.opportunityId;

    const [row] = await knex<LeadRow>("leads")
      .where({ id })
      .update(patch)
      .returning("*");

    return row ? rowToLead(row) : null;
  }

  async merge(
    targetId: string,
    sourceId: string
  ): Promise<Lead> {
    // Archive the source lead
    await knex<LeadRow>("leads")
      .where({ id: sourceId })
      .update({ status: LeadStatus.ARCHIVED });

    // Return the target lead
    const target = await this.findById(targetId);
    if (!target) {
      throw new Error(`Target lead not found: ${targetId}`);
    }
    return target;
  }

  async markConverted(
    id: string,
    conversionData: {
      accountId: string;
      contactId: string;
      opportunityId?: string;
    }
  ): Promise<Lead | null> {
    const [row] = await knex<LeadRow>("leads")
      .where({ id })
      .update({
        converted: true,
        converted_at: new Date(),
        account_id: conversionData.accountId,
        contact_id: conversionData.contactId,
        opportunity_id: conversionData.opportunityId,
        qualification_stage: QualificationStage.CONVERTED,
        status: LeadStatus.CONVERTED,
      })
      .returning("*");

    return row ? rowToLead(row) : null;
  }
}
