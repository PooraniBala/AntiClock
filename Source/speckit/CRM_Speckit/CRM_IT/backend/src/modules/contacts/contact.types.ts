export enum ContactStatus {
  ACTIVE = 'ACTIVE',
  ARCHIVED = 'ARCHIVED',
}

export enum ContactSource {
  MANUAL = 'MANUAL',
  CONVERTED = 'CONVERTED',
}

export enum RoleTag {
  DECISION_MAKER = 'DECISION_MAKER',
  INFLUENCER = 'INFLUENCER',
  END_USER = 'END_USER',
  TECHNICAL_POC = 'TECHNICAL_POC',
}

export enum InteractionType {
  EMAIL = 'EMAIL',
  CALL = 'CALL',
  MEETING = 'MEETING',
  DEMO = 'DEMO',
  NOTE = 'NOTE',
  SITE_VISIT = 'SITE_VISIT',
  EMAIL_AUTO_LOGGED = 'EMAIL_AUTO_LOGGED',
}

export enum TaskStatus {
  OPEN = 'OPEN',
  OVERDUE = 'OVERDUE',
  COMPLETE = 'COMPLETE',
}

export enum TaskPriority {
  HIGH = 'HIGH',
  MEDIUM = 'MEDIUM',
  LOW = 'LOW',
}

export interface ContactAccountSummary {
  id: string;
  name: string;
  role_tag: RoleTag;
}

export interface Contact {
  id: string;
  first_name: string;
  last_name: string;
  email: string;
  phone: string | null;
  designation: string | null;
  linkedin_url: string | null;
  timezone: string | null;
  notes: string | null;
  status: ContactStatus;
  source: ContactSource;
  accounts: ContactAccountSummary[];
  created_by: string;
  created_at: Date;
  updated_at: Date;
}

export interface ContactAccountLink {
  contact_id: string;
  account_id: string;
  role_tag: RoleTag;
  linked_at: Date;
  linked_by: string;
}

export interface ContactActivity {
  id: string;
  contact_id: string;
  actor_id: string;
  interaction_type: InteractionType;
  occurred_at: Date;
  duration_minutes: number | null;
  outcome: string | null;
  detail: string | null;
  created_at: Date;
}

export interface ContactTask {
  id: string;
  contact_id: string;
  title: string;
  description: string | null;
  due_date: Date;
  priority: TaskPriority;
  assignee_id: string;
  status: TaskStatus;
  completed_at: Date | null;
  created_by: string;
  created_at: Date;
  updated_at: Date;
}

export interface UnmatchedEmail {
  id: string;
  from_address: string;
  to_address: string;
  subject: string | null;
  received_at: Date;
  raw_preview: string | null;
  reviewed_by: string | null;
  reviewed_at: Date | null;
  created_at: Date;
}

export interface CreateContactDto {
  first_name: string;
  last_name: string;
  email: string;
  phone?: string;
  designation?: string;
  linkedin_url?: string;
  timezone?: string;
  notes?: string;
}

export interface UpdateContactDto {
  first_name?: string;
  last_name?: string;
  phone?: string;
  designation?: string;
  linkedin_url?: string;
  timezone?: string;
  notes?: string;
}

export interface MergeContactDto {
  target_contact_id: string;
}

export interface CreateActivityDto {
  interaction_type: InteractionType;
  occurred_at: string;
  duration_minutes?: number;
  outcome?: string;
  detail?: string;
}

export interface CreateTaskDto {
  title: string;
  description?: string;
  due_date: string;
  priority?: TaskPriority;
  assignee_id: string;
}

export interface UpdateTaskDto {
  title?: string;
  description?: string;
  due_date?: string;
  priority?: TaskPriority;
  assignee_id?: string;
  status?: TaskStatus;
}

export interface EmailWebhookDto {
  from: string;
  to: string;
  subject?: string;
  received_at: string;
  body_preview?: string;
}

export interface ListContactsQuery {
  search?: string;
  account_id?: string;
  role_tag?: RoleTag;
  status?: ContactStatus;
  page?: number;
  limit?: number;
  sort?: string;
}

export interface PaginatedResult<T> {
  data: T[];
  meta: {
    page: number;
    limit: number;
    total: number;
    total_pages: number;
  };
}
