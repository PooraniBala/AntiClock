import { z } from 'zod';
import { LeadSource, QualificationStage } from './lead.types';

export const createLeadSchema = z.object({
  first_name: z.string().min(1).max(100),
  last_name: z.string().min(1).max(100),
  email: z.string().email(),
  phone: z.string().max(30).optional(),
  company_name: z.string().min(1).max(255),
  job_title: z.string().max(150).optional(),
  lead_source: z.nativeEnum(LeadSource),
  utm_params: z.object({
    source: z.string().optional(),
    medium: z.string().optional(),
    campaign: z.string().optional(),
    term: z.string().optional(),
    content: z.string().optional(),
  }).optional(),
  bant_budget: z.string().max(100).optional(),
  bant_authority: z.string().max(100).optional(),
  bant_need: z.string().optional(),
  bant_timeline: z.string().max(100).optional(),
});

export const updateLeadSchema = z.object({
  first_name: z.string().min(1).max(100).optional(),
  last_name: z.string().min(1).max(100).optional(),
  phone: z.string().max(30).optional(),
  company_name: z.string().min(1).max(255).optional(),
  job_title: z.string().max(150).optional(),
  qualification_stage: z.nativeEnum(QualificationStage).optional(),
  assigned_to: z.string().uuid().optional(),
  bant_budget: z.string().max(100).optional(),
  bant_authority: z.string().max(100).optional(),
  bant_need: z.string().optional(),
  bant_timeline: z.string().max(100).optional(),
});

export const mergeLeadSchema = z.object({
  target_lead_id: z.string().uuid(),
});

export const convertLeadSchema = z.object({
  account_name: z.string().min(1).max(255),
  existing_account_id: z.string().uuid().optional(),
  contact_first_name: z.string().min(1).max(100),
  contact_last_name: z.string().min(1).max(100),
  contact_email: z.string().email(),
  opportunity_name: z.string().min(1).max(255),
  opportunity_value: z.number().positive().optional(),
});

export const listLeadsSchema = z.object({
  stage: z.nativeEnum(QualificationStage).optional(),
  assigned_to: z.string().uuid().optional(),
  source: z.nativeEnum(LeadSource).optional(),
  search: z.string().max(200).optional(),
  page: z.coerce.number().int().positive().default(1),
  limit: z.coerce.number().int().min(1).max(100).default(25),
  sort: z.string().default('created_at:desc'),
});

export type CreateLeadInput = z.infer<typeof createLeadSchema>;
export type UpdateLeadInput = z.infer<typeof updateLeadSchema>;
export type MergeLeadInput = z.infer<typeof mergeLeadSchema>;
export type ConvertLeadInput = z.infer<typeof convertLeadSchema>;
export type ListLeadsInput = z.infer<typeof listLeadsSchema>;
