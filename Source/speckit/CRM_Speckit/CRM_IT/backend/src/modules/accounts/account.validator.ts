import { z } from 'zod';
import { AccountType, AccountStatus, AccountSource, DocumentType } from './account.types';

export const createAccountSchema = z.object({
  name: z.string().min(1).max(255),
  industry: z.string().max(100).optional(),
  account_type: z.nativeEnum(AccountType),
  website: z.string().url().max(500).optional().or(z.literal('')),
  billing_street: z.string().max(255).optional(),
  billing_city: z.string().max(100).optional(),
  billing_state: z.string().max(100).optional(),
  billing_country: z.string().max(100).optional(),
  billing_postal_code: z.string().max(20).optional(),
  employee_count: z.number().int().min(0).optional(),
  annual_revenue: z.number().min(0).optional(),
  owner_id: z.string().uuid(),
  parent_account_id: z.string().uuid().nullable().optional(),
  source: z.nativeEnum(AccountSource).optional(),
  converted_from_lead_id: z.string().uuid().nullable().optional(),
});

export const updateAccountSchema = z.object({
  name: z.string().min(1).max(255).optional(),
  industry: z.string().max(100).optional(),
  account_type: z.nativeEnum(AccountType).optional(),
  website: z.string().url().max(500).optional().or(z.literal('')),
  billing_street: z.string().max(255).optional(),
  billing_city: z.string().max(100).optional(),
  billing_state: z.string().max(100).optional(),
  billing_country: z.string().max(100).optional(),
  billing_postal_code: z.string().max(20).optional(),
  employee_count: z.number().int().min(0).optional(),
  annual_revenue: z.number().min(0).optional(),
});

export const statusSchema = z.object({
  status: z.nativeEnum(AccountStatus),
});

export const ownerSchema = z.object({
  owner_id: z.string().uuid(),
});

export const parentSchema = z.object({
  parent_account_id: z.string().uuid().nullable(),
});

export const listAccountsSchema = z.object({
  q: z.string().optional(),
  account_type: z.nativeEnum(AccountType).optional(),
  status: z.nativeEnum(AccountStatus).optional(),
  owner_id: z.string().uuid().optional(),
  page: z.coerce.number().int().min(1).optional().default(1),
  limit: z.coerce.number().int().min(1).max(100).optional().default(25),
});

export const createNoteSchema = z.object({
  content: z.string().min(1),
});

export const uploadDocumentSchema = z.object({
  document_type: z.nativeEnum(DocumentType),
  version_label: z.string().max(100).optional(),
});

export const paginationSchema = z.object({
  page: z.coerce.number().int().min(1).optional().default(1),
  limit: z.coerce.number().int().min(1).max(100).optional().default(25),
});
