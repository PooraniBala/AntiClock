// ---------------------------------------------------------------------------
// Enums
// ---------------------------------------------------------------------------

export enum LeadSource {
  WEBSITE = "WEBSITE",
  REFERRAL = "REFERRAL",
  COLD_OUTREACH = "COLD_OUTREACH",
  SOCIAL_MEDIA = "SOCIAL_MEDIA",
  EVENT = "EVENT",
  PAID_AD = "PAID_AD",
  PARTNER = "PARTNER",
  OTHER = "OTHER",
}

export enum QualificationStage {
  NEW = "NEW",
  MQL = "MQL",
  SQL = "SQL",
  UNQUALIFIED = "UNQUALIFIED",
  CONVERTED = "CONVERTED",
}

export enum LeadStatus {
  ACTIVE = "ACTIVE",
  INCOMPLETE = "INCOMPLETE",
  CONVERTED = "CONVERTED",
  ARCHIVED = "ARCHIVED",
  UNASSIGNED = "UNASSIGNED",
}

export enum LeadActionType {
  CREATED = "CREATED",
  STAGE_CHANGED = "STAGE_CHANGED",
  SCORE_UPDATED = "SCORE_UPDATED",
  MERGED = "MERGED",
  CONVERTED = "CONVERTED",
  NOTE = "NOTE",
  EMAIL = "EMAIL",
  CALL = "CALL",
  ASSIGNED = "ASSIGNED",
}

export enum EntityType {
  ACCOUNT = "ACCOUNT",
  CONTACT = "CONTACT",
}

export enum RuleType {
  TERRITORY = "TERRITORY",
  SERVICE_TYPE = "SERVICE_TYPE",
  ROUND_ROBIN = "ROUND_ROBIN",
}

// ---------------------------------------------------------------------------
// Interfaces
// ---------------------------------------------------------------------------

/** BANT qualification data collected during the sales process. */
export interface BantData {
  budget?: string;
  authority?: string;
  need?: string;
  timeline?: string;
}

/** Full lead record — mirrors the leads database table. */
export interface Lead {
  id: string;
  firstName: string;
  lastName: string;
  email: string;
  phone?: string;
  companyName?: string;
  jobTitle?: string;
  leadSource: LeadSource;
  utmParams?: Record<string, string>;
  assignedRepId?: string;
  qualificationStage: QualificationStage;
  leadScore: number;
  bant: BantData;
  status: LeadStatus;
  converted: boolean;
  convertedAt?: Date;
  accountId?: string;
  contactId?: string;
  opportunityId?: string;
  createdAt: Date;
  updatedAt: Date;
}

/** Input required to create a new lead. All optional fields may be omitted. */
export interface CreateLeadInput {
  firstName: string;
  lastName: string;
  email: string;
  leadSource: LeadSource;
  phone?: string;
  companyName?: string;
  jobTitle?: string;
  utmParams?: Record<string, string>;
  assignedRepId?: string;
  qualificationStage?: QualificationStage;
  leadScore?: number;
  bant?: BantData;
  status?: LeadStatus;
}

/**
 * Fields that may be updated on an existing lead.
 * All fields are optional — callers supply only what they want to change.
 */
export type UpdateLeadInput = Partial<
  Pick<
    Lead,
    | "firstName"
    | "lastName"
    | "email"
    | "phone"
    | "companyName"
    | "jobTitle"
    | "leadSource"
    | "utmParams"
    | "assignedRepId"
    | "qualificationStage"
    | "leadScore"
    | "bant"
    | "status"
    | "converted"
    | "convertedAt"
    | "accountId"
    | "contactId"
    | "opportunityId"
  >
>;

/** Mirrors the lead_activities database table. */
export interface LeadActivity {
  id: string;
  leadId: string;
  actionType: LeadActionType;
  performedBy?: string;
  metadata?: Record<string, unknown>;
  createdAt: Date;
}

/** Mirrors the entity_activities database table. */
export interface EntityActivity {
  id: string;
  entityType: EntityType;
  entityId: string;
  actionType: LeadActionType;
  performedBy?: string;
  metadata?: Record<string, unknown>;
  createdAt: Date;
}

// ---------------------------------------------------------------------------
// Pagination
// ---------------------------------------------------------------------------

export interface PaginationMeta {
  page: number;
  limit: number;
  total: number;
  totalPages: number;
}

export interface PaginatedResult<T> {
  data: T[];
  meta: PaginationMeta;
}
