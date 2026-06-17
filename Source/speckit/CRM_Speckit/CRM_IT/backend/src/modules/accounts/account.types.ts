export enum AccountType {
  PROSPECT = 'PROSPECT',
  CUSTOMER = 'CUSTOMER',
  PARTNER = 'PARTNER',
  VENDOR = 'VENDOR',
}

export enum AccountStatus {
  ACTIVE = 'ACTIVE',
  INACTIVE = 'INACTIVE',
  CHURNED = 'CHURNED',
}

export enum AccountSource {
  DIRECT = 'DIRECT',
  CONVERTED = 'CONVERTED',
  IMPORTED = 'IMPORTED',
}

export enum DocumentType {
  CONTRACT = 'CONTRACT',
  PROPOSAL = 'PROPOSAL',
  SOW = 'SOW',
  NDA = 'NDA',
  OTHER = 'OTHER',
}

export type EngagementScore = 'HIGH' | 'MEDIUM' | 'LOW';

export interface Account {
  id: string;
  name: string;
  industry: string | null;
  account_type: AccountType;
  website: string | null;
  billing_street: string | null;
  billing_city: string | null;
  billing_state: string | null;
  billing_country: string | null;
  billing_postal_code: string | null;
  employee_count: number | null;
  annual_revenue: number | null;
  status: AccountStatus;
  source: AccountSource;
  converted_from_lead_id: string | null;
  owner_id: string;
  parent_account_id: string | null;
  created_by: string;
  created_at: string;
  updated_at: string;
  archived_at: string | null;
}

export interface AccountWithEngagement extends Account {
  engagement_score: EngagementScore;
  days_since_last_interaction: number | null;
}

export interface AccountAuditLog {
  id: string;
  account_id: string;
  changed_by: string;
  changed_at: string;
  field_name: string;
  old_value: string | null;
  new_value: string | null;
}

export interface AccountNote {
  id: string;
  account_id: string;
  author_id: string;
  content: string;
  created_at: string;
}

export interface AccountDocument {
  id: string;
  account_id: string;
  file_name: string;
  document_type: DocumentType;
  version_label: string | null;
  file_size: number;
  storage_path: string;
  mime_type: string;
  uploaded_by: string;
  uploaded_at: string;
}

export interface HierarchyNode {
  id: string;
  name: string;
  level: number;
  children?: HierarchyNode[];
}

export interface AccountHierarchy {
  account_id: string;
  ancestors: HierarchyNode[];
  children: HierarchyNode[];
}

export interface TimelineEntry {
  source: 'ACCOUNT_NOTE' | 'CONTACT_ACTIVITY';
  id: string;
  occurred_at: string;
  // Account note fields
  content?: string;
  author_id?: string;
  // Contact activity fields
  contact_id?: string;
  contact_name?: string;
  interaction_type?: string;
  notes?: string;
  duration_minutes?: number | null;
}

export interface PaginatedResult<T> {
  data: T[];
  total: number;
  page: number;
  limit: number;
}

export interface CreateAccountDto {
  name: string;
  industry?: string;
  account_type: AccountType;
  website?: string;
  billing_street?: string;
  billing_city?: string;
  billing_state?: string;
  billing_country?: string;
  billing_postal_code?: string;
  employee_count?: number;
  annual_revenue?: number;
  owner_id: string;
  parent_account_id?: string | null;
  source?: AccountSource;
  converted_from_lead_id?: string | null;
}

export interface UpdateAccountDto {
  name?: string;
  industry?: string;
  account_type?: AccountType;
  website?: string;
  billing_street?: string;
  billing_city?: string;
  billing_state?: string;
  billing_country?: string;
  billing_postal_code?: string;
  employee_count?: number;
  annual_revenue?: number;
}

export interface ListAccountsQuery {
  q?: string;
  account_type?: AccountType;
  status?: AccountStatus;
  owner_id?: string;
  page?: number;
  limit?: number;
}

export interface CreateNoteDto {
  content: string;
}

export interface UploadDocumentDto {
  document_type: DocumentType;
  version_label?: string;
}
