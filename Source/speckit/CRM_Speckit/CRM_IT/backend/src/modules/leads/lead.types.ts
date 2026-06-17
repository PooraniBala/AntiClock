export enum QualificationStage {
  NEW = 'NEW',
  MQL = 'MQL',
  SQL = 'SQL',
  UNQUALIFIED = 'UNQUALIFIED',
  CONVERTED = 'CONVERTED',
}

export enum LeadSource {
  WEB_FORM = 'WEB_FORM',
  EMAIL = 'EMAIL',
  LINKEDIN = 'LINKEDIN',
  REFERRAL = 'REFERRAL',
  MANUAL = 'MANUAL',
}

export enum LeadStatus {
  ACTIVE = 'ACTIVE',
  INCOMPLETE = 'INCOMPLETE',
  CONVERTED = 'CONVERTED',
  ARCHIVED = 'ARCHIVED',
}

export enum ActionType {
  CREATED = 'CREATED',
  STAGE_CHANGED = 'STAGE_CHANGED',
  NOTE_ADDED = 'NOTE_ADDED',
  EMAIL_LOGGED = 'EMAIL_LOGGED',
  CALL_LOGGED = 'CALL_LOGGED',
  SCORE_UPDATED = 'SCORE_UPDATED',
  ASSIGNED = 'ASSIGNED',
  CONVERTED = 'CONVERTED',
  MERGED = 'MERGED',
}

export enum AssignmentRuleType {
  TERRITORY = 'TERRITORY',
  SERVICE_TYPE = 'SERVICE_TYPE',
  ROUND_ROBIN = 'ROUND_ROBIN',
}

export interface UtmParams {
  source?: string;
  medium?: string;
  campaign?: string;
  term?: string;
  content?: string;
}

export interface Lead {
  id: string;
  first_name: string;
  last_name: string;
  email: string;
  phone: string | null;
  company_name: string;
  job_title: string | null;
  lead_source: LeadSource;
  utm_params: UtmParams | null;
  assigned_to: string | null;
  qualification_stage: QualificationStage;
  lead_score: number;
  bant_budget: string | null;
  bant_authority: string | null;
  bant_need: string | null;
  bant_timeline: string | null;
  status: LeadStatus;
  converted: boolean;
  converted_account_id: string | null;
  converted_contact_id: string | null;
  converted_opportunity_id: string | null;
  converted_at: Date | null;
  created_by: string;
  created_at: Date;
  updated_at: Date;
}

export interface LeadActivity {
  id: string;
  lead_id: string;
  actor_id: string;
  action_type: ActionType;
  previous_value: string | null;
  new_value: string | null;
  detail: string | null;
  created_at: Date;
}

export interface AssignmentRule {
  id: string;
  name: string;
  rule_type: AssignmentRuleType;
  criteria: Record<string, string>;
  target_user_id: string | null;
  target_team_id: string | null;
  priority: number;
  active: boolean;
  created_by: string;
  created_at: Date;
  updated_at: Date;
}

export interface ScoringCriterion {
  id: string;
  criterion_key: string;
  criterion_label: string;
  weight: number;
  value_map: Record<string, number>;
  mql_threshold: number;
  sql_threshold: number;
  active: boolean;
  updated_by: string;
  updated_at: Date;
}

export interface CreateLeadDto {
  first_name: string;
  last_name: string;
  email: string;
  phone?: string;
  company_name: string;
  job_title?: string;
  lead_source: LeadSource;
  utm_params?: UtmParams;
  bant_budget?: string;
  bant_authority?: string;
  bant_need?: string;
  bant_timeline?: string;
}

export interface UpdateLeadDto {
  first_name?: string;
  last_name?: string;
  phone?: string;
  company_name?: string;
  job_title?: string;
  qualification_stage?: QualificationStage;
  assigned_to?: string;
  bant_budget?: string;
  bant_authority?: string;
  bant_need?: string;
  bant_timeline?: string;
}

export interface ConvertLeadDto {
  account_name: string;
  existing_account_id?: string;
  contact_first_name: string;
  contact_last_name: string;
  contact_email: string;
  opportunity_name: string;
  opportunity_value?: number;
}

export interface ConversionResult {
  lead_id: string;
  account_id: string;
  contact_id: string;
  opportunity_id: string;
  converted_at: Date;
}

export interface PaginationMeta {
  page: number;
  limit: number;
  total: number;
  total_pages: number;
}

export interface PaginatedResult<T> {
  data: T[];
  meta: PaginationMeta;
}

export interface LeadListFilters {
  stage?: QualificationStage;
  assigned_to?: string;
  source?: LeadSource;
  search?: string;
  page?: number;
  limit?: number;
  sort?: string;
}

export interface ImportJobStatus {
  import_job_id: string;
  status: 'QUEUED' | 'PROCESSING' | 'COMPLETED' | 'FAILED';
  total_rows: number;
  imported: number;
  duplicates: number;
  errors: number;
  error_report_url?: string;
}
