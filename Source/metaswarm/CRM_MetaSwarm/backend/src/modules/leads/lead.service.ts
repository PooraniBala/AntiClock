import { Lead, LeadActivity, CreateLeadInput, UpdateLeadInput, LeadStatus, LeadSource, QualificationStage, LeadActionType, PaginatedResult } from "../../types/lead.types";
import { ConflictError, NotFoundError, UnprocessableError } from "../../middleware/errorHandler";

// ---------------------------------------------------------------------------
// Minimal interfaces for injected dependencies
// ---------------------------------------------------------------------------

export interface ListFilters {
  page?: number;
  limit?: number;
  status?: LeadStatus;
  leadSource?: LeadSource;
  qualificationStage?: QualificationStage;
  assignedRepId?: string;
}

export interface LeadModelInterface {
  findByEmail(email: string): Promise<Lead | null>;
  create(input: CreateLeadInput & { qualificationStage: QualificationStage; leadScore: number; status: LeadStatus }): Promise<Lead>;
  findById(id: string): Promise<Lead | null>;
  update(id: string, input: Partial<Lead>): Promise<Lead | null>;
  merge(targetId: string, sourceId: string): Promise<Lead>;
  list(filters: ListFilters): Promise<PaginatedResult<Lead>>;
  markConverted(id: string, conversionData: { accountId: string; contactId: string; opportunityId?: string }): Promise<Lead | null>;
}

export interface QueueInterface {
  add(name: string, data: Record<string, unknown>): Promise<{ id: string | number }>;
}

export interface LeadActivityModelInterface {
  logActivity(leadId: string, actorId: string, action: LeadActionType, metadata?: Record<string, unknown>): Promise<void>;
  getActivities(leadId: string): Promise<LeadActivity[]>;
}

// ---------------------------------------------------------------------------
// LeadService
// ---------------------------------------------------------------------------

/**
 * Orchestrates lead creation, deduplication, merging and retrieval.
 * Dependencies are injected via the constructor for testability.
 */
export class LeadService {
  constructor(
    private readonly model: LeadModelInterface,
    private readonly queue?: QueueInterface,
    private readonly activityModel?: LeadActivityModelInterface
  ) {}

  /**
   * Creates a new lead.
   * - Validates for email duplicates (throws ConflictError on collision).
   * - Sets default qualificationStage and leadScore.
   * - Enqueues an assignment job if a queue is configured.
   */
  async createLead(input: CreateLeadInput): Promise<Lead> {
    // Deduplication check
    const existing = await this.model.findByEmail(input.email);
    if (existing !== null) {
      throw new ConflictError("Lead with this email already exists");
    }

    // Build the record with defaults
    const createData = {
      ...input,
      qualificationStage: input.qualificationStage ?? QualificationStage.NEW,
      leadScore: input.leadScore ?? 0,
      status: input.status ?? LeadStatus.ACTIVE,
    };

    const lead = await this.model.create(createData);

    // Enqueue assignment job if queue is available
    if (this.queue) {
      await this.queue.add("assign-lead", {
        leadId: lead.id,
        actionType: LeadActionType.CREATED,
      });
    }

    return lead;
  }

  /**
   * Merges sourceId into targetId.
   * - Throws if merging a lead with itself.
   * - Throws NotFoundError if either lead does not exist.
   * - Delegates merge logic to the model layer.
   */
  async mergeLead(targetId: string, sourceId: string): Promise<Lead> {
    if (targetId === sourceId) {
      throw new ConflictError("Cannot merge a lead with itself");
    }

    const target = await this.model.findById(targetId);
    if (target === null) {
      throw new NotFoundError(`Lead not found: ${targetId}`);
    }

    const source = await this.model.findById(sourceId);
    if (source === null) {
      throw new NotFoundError(`Lead not found: ${sourceId}`);
    }

    return this.model.merge(targetId, sourceId);
  }

  /** Lists leads with optional filters and pagination. */
  async listLeads(filters: {
    page?: number;
    limit?: number;
    status?: string;
    leadSource?: string;
    qualificationStage?: string;
    assignedRepId?: string;
  }): Promise<PaginatedResult<Lead>> {
    return this.model.list({
      page: filters.page ?? 1,
      limit: filters.limit ?? 20,
      status: filters.status as LeadStatus | undefined,
      leadSource: filters.leadSource as LeadSource | undefined,
      assignedRepId: filters.assignedRepId,
      qualificationStage: filters.qualificationStage as QualificationStage | undefined,
    });
  }

  /** Returns a lead by ID or throws NotFoundError. */
  async getLead(id: string): Promise<Lead> {
    const lead = await this.model.findById(id);
    if (lead === null) {
      throw new NotFoundError(`Lead not found: ${id}`);
    }
    return lead;
  }

  /**
   * Partially updates a lead (PATCH semantics).
   * - Throws NotFoundError if the lead does not exist.
   * - Only the supplied fields are overwritten; others remain unchanged.
   */
  async patchLead(id: string, input: UpdateLeadInput): Promise<Lead> {
    const existing = await this.model.findById(id);
    if (existing === null) {
      throw new NotFoundError(`Lead not found: ${id}`);
    }

    const updated = await this.model.update(id, input);
    if (updated === null) {
      throw new NotFoundError(`Lead not found: ${id}`);
    }

    return updated;
  }

  /**
   * Converts a lead to an opportunity.
   * - Throws NotFoundError if the lead does not exist.
   * - Throws ConflictError if the lead is already converted.
   * - Throws UnprocessableError if the lead is not SQL-qualified.
   * - Logs a conversion activity if an activityModel is configured.
   */
  async convertLead(id: string, input: { opportunityId?: string; accountId?: string; contactId?: string }): Promise<Lead> {
    const existing = await this.model.findById(id);
    if (existing === null) {
      throw new NotFoundError(`Lead not found: ${id}`);
    }
    if (existing.converted) {
      throw new ConflictError("Lead is already converted");
    }
    if (existing.qualificationStage !== QualificationStage.SQL) {
      throw new UnprocessableError("Only SQL-qualified leads can be converted");
    }

    const updated = await this.model.markConverted(id, {
      accountId: input.accountId ?? "",
      contactId: input.contactId ?? "",
      opportunityId: input.opportunityId,
    });
    if (updated === null) {
      throw new NotFoundError(`Lead not found: ${id}`);
    }

    if (this.activityModel) {
      await this.activityModel.logActivity(id, "system", LeadActionType.CONVERTED, {
        converted: true,
        opportunityId: input.opportunityId,
      });
    }

    return updated;
  }

  /**
   * Returns the activity log for a lead.
   * - Throws NotFoundError if the lead does not exist.
   */
  async getLeadActivities(id: string): Promise<LeadActivity[]> {
    const existing = await this.model.findById(id);
    if (existing === null) {
      throw new NotFoundError(`Lead not found: ${id}`);
    }
    if (!this.activityModel) {
      return [];
    }
    return this.activityModel.getActivities(id);
  }

  /**
   * Returns the Kanban board: one column per qualification stage, each with
   * a paginated list of leads and metadata.
   */
  async getKanbanBoard(params: {
    page?: number;
    limit?: number;
    assignedRepId?: string;
  }): Promise<
    Array<{
      stage: QualificationStage;
      leads: Lead[];
      meta: { page: number; limit: number; total: number; totalPages: number };
    }>
  > {
    const stages: QualificationStage[] = [
      QualificationStage.NEW,
      QualificationStage.MQL,
      QualificationStage.SQL,
      QualificationStage.UNQUALIFIED,
    ];

    const page = params.page ?? 1;
    const limit = params.limit ?? 25;

    return Promise.all(
      stages.map(async (stage) => {
        const result = await this.model.list({
          qualificationStage: stage,
          assignedRepId: params.assignedRepId,
          page,
          limit,
        });
        return { stage, leads: result.data, meta: result.meta };
      })
    );
  }
}
