import { z } from 'zod';
import { ContactStatus, InteractionType, RoleTag, TaskPriority, TaskStatus } from './contact.types';

const LINKEDIN_RE = /^https:\/\/(www\.)?linkedin\.com\//;

export const createContactSchema = z.object({
  first_name: z.string().min(1).max(100),
  last_name: z.string().min(1).max(100),
  email: z.string().email().max(255),
  phone: z.string().max(30).optional(),
  designation: z.string().max(150).optional(),
  linkedin_url: z.string().url().regex(LINKEDIN_RE, 'Must be a LinkedIn URL').max(500).optional(),
  timezone: z.string().max(80).optional(),
  notes: z.string().optional(),
});

export const updateContactSchema = z.object({
  first_name: z.string().min(1).max(100).optional(),
  last_name: z.string().min(1).max(100).optional(),
  phone: z.string().max(30).optional(),
  designation: z.string().max(150).optional(),
  linkedin_url: z.string().url().regex(LINKEDIN_RE, 'Must be a LinkedIn URL').max(500).optional(),
  timezone: z.string().max(80).optional(),
  notes: z.string().optional(),
}).refine((data) => Object.keys(data).length > 0, { message: 'At least one field required' });

export const mergeContactSchema = z.object({
  target_contact_id: z.string().uuid(),
});

export const createActivitySchema = z.object({
  interaction_type: z.nativeEnum(InteractionType),
  occurred_at: z.string().datetime(),
  duration_minutes: z.number().int().min(1).optional(),
  outcome: z.string().max(255).optional(),
  detail: z.string().optional(),
}).refine((data) => {
  if (data.interaction_type === InteractionType.CALL || data.interaction_type === InteractionType.MEETING) {
    return data.duration_minutes !== undefined;
  }
  return true;
}, { message: 'duration_minutes required for CALL and MEETING', path: ['duration_minutes'] });

export const createTaskSchema = z.object({
  title: z.string().min(1).max(255),
  description: z.string().optional(),
  due_date: z.string().datetime(),
  priority: z.nativeEnum(TaskPriority).default(TaskPriority.MEDIUM),
  assignee_id: z.string().uuid(),
});

export const updateTaskSchema = z.object({
  title: z.string().min(1).max(255).optional(),
  description: z.string().optional(),
  due_date: z.string().datetime().optional(),
  priority: z.nativeEnum(TaskPriority).optional(),
  assignee_id: z.string().uuid().optional(),
  status: z.nativeEnum(TaskStatus).optional(),
}).refine((data) => Object.keys(data).length > 0, { message: 'At least one field required' });

export const listContactsSchema = z.object({
  search: z.string().optional(),
  account_id: z.string().uuid().optional(),
  role_tag: z.nativeEnum(RoleTag).optional(),
  status: z.nativeEnum(ContactStatus).default(ContactStatus.ACTIVE),
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(100).default(25),
  sort: z.string().default('created_at:desc'),
});

export const accountLinkSchema = z.object({
  account_id: z.string().uuid(),
  role_tag: z.nativeEnum(RoleTag),
});

export const updateAccountLinkSchema = z.object({
  role_tag: z.nativeEnum(RoleTag),
});

export const emailWebhookSchema = z.object({
  from: z.string().email(),
  to: z.string().email(),
  subject: z.string().max(500).optional(),
  received_at: z.string().datetime(),
  body_preview: z.string().max(500).optional(),
});

export const resolveUnmatchedEmailSchema = z.union([
  z.object({ contact_id: z.string().uuid() }),
  z.object({ dismissed: z.literal(true) }),
]);
