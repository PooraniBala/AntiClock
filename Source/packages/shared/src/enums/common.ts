export const Priority = {
  LOW: 'LOW',
  MEDIUM: 'MEDIUM',
  HIGH: 'HIGH',
  CRITICAL: 'CRITICAL',
} as const;
export type Priority = (typeof Priority)[keyof typeof Priority];

export const UserRole = {
  SUPER_ADMIN: 'SUPER_ADMIN',
  ADMIN: 'ADMIN',
  SALES_MANAGER: 'SALES_MANAGER',
  SALES_REP: 'SALES_REP',
  SUPPORT_AGENT: 'SUPPORT_AGENT',
  SUPPORT_MANAGER: 'SUPPORT_MANAGER',
  PROJECT_MANAGER: 'PROJECT_MANAGER',
  FINANCE: 'FINANCE',
  MARKETING: 'MARKETING',
  VIEWER: 'VIEWER',
} as const;
export type UserRole = (typeof UserRole)[keyof typeof UserRole];

export const TaskStatus = {
  TODO: 'TODO',
  IN_PROGRESS: 'IN_PROGRESS',
  DONE: 'DONE',
  CANCELLED: 'CANCELLED',
} as const;
export type TaskStatus = (typeof TaskStatus)[keyof typeof TaskStatus];

export const TaskPriority = {
  LOW: 'LOW',
  MEDIUM: 'MEDIUM',
  HIGH: 'HIGH',
  URGENT: 'URGENT',
} as const;
export type TaskPriority = (typeof TaskPriority)[keyof typeof TaskPriority];

export const TicketStatus = {
  OPEN: 'OPEN',
  IN_PROGRESS: 'IN_PROGRESS',
  PENDING_CUSTOMER: 'PENDING_CUSTOMER',
  RESOLVED: 'RESOLVED',
  CLOSED: 'CLOSED',
  REOPENED: 'REOPENED',
} as const;
export type TicketStatus = (typeof TicketStatus)[keyof typeof TicketStatus];

export const TicketPriority = {
  LOW: 'LOW',
  MEDIUM: 'MEDIUM',
  HIGH: 'HIGH',
  CRITICAL: 'CRITICAL',
} as const;
export type TicketPriority = (typeof TicketPriority)[keyof typeof TicketPriority];

export const TicketCategory = {
  BUG: 'BUG',
  FEATURE_REQUEST: 'FEATURE_REQUEST',
  SUPPORT: 'SUPPORT',
  BILLING: 'BILLING',
  GENERAL: 'GENERAL',
  ONBOARDING: 'ONBOARDING',
} as const;
export type TicketCategory = (typeof TicketCategory)[keyof typeof TicketCategory];

export const TicketChannel = {
  EMAIL: 'EMAIL',
  PHONE: 'PHONE',
  CHAT: 'CHAT',
  PORTAL: 'PORTAL',
  SOCIAL: 'SOCIAL',
  IN_PERSON: 'IN_PERSON',
} as const;
export type TicketChannel = (typeof TicketChannel)[keyof typeof TicketChannel];

export const DealStage = {
  PROSPECTING: 'PROSPECTING',
  QUALIFICATION: 'QUALIFICATION',
  PROPOSAL: 'PROPOSAL',
  NEGOTIATION: 'NEGOTIATION',
  CLOSED_WON: 'CLOSED_WON',
  CLOSED_LOST: 'CLOSED_LOST',
  ON_HOLD: 'ON_HOLD',
} as const;
export type DealStage = (typeof DealStage)[keyof typeof DealStage];

export const ProjectStatus = {
  PLANNING: 'PLANNING',
  ACTIVE: 'ACTIVE',
  ON_HOLD: 'ON_HOLD',
  COMPLETED: 'COMPLETED',
  CANCELLED: 'CANCELLED',
  DELAYED: 'DELAYED',
} as const;
export type ProjectStatus = (typeof ProjectStatus)[keyof typeof ProjectStatus];

export const InvoiceStatus = {
  DRAFT: 'DRAFT',
  SENT: 'SENT',
  PARTIALLY_PAID: 'PARTIALLY_PAID',
  PAID: 'PAID',
  OVERDUE: 'OVERDUE',
  CANCELLED: 'CANCELLED',
  VOID: 'VOID',
} as const;
export type InvoiceStatus = (typeof InvoiceStatus)[keyof typeof InvoiceStatus];

export const ContractStatus = {
  DRAFT: 'DRAFT',
  ACTIVE: 'ACTIVE',
  EXPIRED: 'EXPIRED',
  TERMINATED: 'TERMINATED',
  PENDING_RENEWAL: 'PENDING_RENEWAL',
  RENEWED: 'RENEWED',
} as const;
export type ContractStatus = (typeof ContractStatus)[keyof typeof ContractStatus];

export const CampaignType = {
  EMAIL: 'EMAIL',
  SMS: 'SMS',
  SOCIAL_MEDIA: 'SOCIAL_MEDIA',
  WEBINAR: 'WEBINAR',
  EVENT: 'EVENT',
  CONTENT: 'CONTENT',
  PAID_ADS: 'PAID_ADS',
} as const;
export type CampaignType = (typeof CampaignType)[keyof typeof CampaignType];

export const AccountTier = {
  STRATEGIC: 'STRATEGIC',
  ENTERPRISE: 'ENTERPRISE',
  MID_MARKET: 'MID_MARKET',
  SMB: 'SMB',
  STARTUP: 'STARTUP',
} as const;
export type AccountTier = (typeof AccountTier)[keyof typeof AccountTier];

export const NotificationType = {
  MENTION: 'MENTION',
  TASK_ASSIGNED: 'TASK_ASSIGNED',
  TICKET_UPDATED: 'TICKET_UPDATED',
  DEAL_STAGE_CHANGED: 'DEAL_STAGE_CHANGED',
  SLA_BREACH: 'SLA_BREACH',
  CONTRACT_EXPIRING: 'CONTRACT_EXPIRING',
  INVOICE_OVERDUE: 'INVOICE_OVERDUE',
  GENERAL: 'GENERAL',
} as const;
export type NotificationType = (typeof NotificationType)[keyof typeof NotificationType];

export const ActivityType = {
  CALL: 'CALL',
  EMAIL: 'EMAIL',
  MEETING: 'MEETING',
  DEMO: 'DEMO',
  FOLLOW_UP: 'FOLLOW_UP',
  NOTE: 'NOTE',
  TASK: 'TASK',
  OTHER: 'OTHER',
} as const;
export type ActivityType = (typeof ActivityType)[keyof typeof ActivityType];
