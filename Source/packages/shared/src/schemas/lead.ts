import { z } from 'zod';
import { LeadStatus, LeadSource } from '../enums/lead';

export const LeadSchema = z.object({
  id: z.string().optional(),
  firstName: z.string().min(1, 'First name is required'),
  lastName: z.string().min(1, 'Last name is required'),
  email: z.string().email('Invalid email'),
  phone: z.string().optional(),
  company: z.string().optional(),
  status: z.nativeEnum(LeadStatus).default(LeadStatus.NEW),
  source: z.nativeEnum(LeadSource).optional(),
  score: z.number().int().min(0).max(100).default(0),
  notes: z.string().optional(),
});

export type Lead = z.infer<typeof LeadSchema>;
