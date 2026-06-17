import { z } from "zod";
import { LeadSource, QualificationStage, LeadStatus } from "../../types/lead.types";

// ---------------------------------------------------------------------------
// Create lead schema
// ---------------------------------------------------------------------------

export const createLeadSchema = z.object({
  firstName: z.string().min(1, "firstName is required"),
  lastName: z.string().min(1, "lastName is required"),
  email: z.string().email("Invalid email address"),
  leadSource: z.nativeEnum(LeadSource),
  phone: z.string().optional(),
  companyName: z.string().optional(),
  jobTitle: z.string().optional(),
  utmParams: z.record(z.string()).optional(),
});

export type CreateLeadBody = z.infer<typeof createLeadSchema>;

// ---------------------------------------------------------------------------
// Update lead schema (all fields optional)
// ---------------------------------------------------------------------------

const bantSchema = z.object({
  budget: z.string().optional(),
  authority: z.string().optional(),
  need: z.string().optional(),
  timeline: z.string().optional(),
}).optional();

export const updateLeadSchema = createLeadSchema
  .partial()
  .extend({
    qualificationStage: z.nativeEnum(QualificationStage).optional(),
    leadScore: z.number().optional(),
    bant: bantSchema,
    status: z.nativeEnum(LeadStatus).optional(),
    assignedRepId: z.string().optional(),
  });

export type UpdateLeadBody = z.infer<typeof updateLeadSchema>;

// ---------------------------------------------------------------------------
// Merge lead schema
// ---------------------------------------------------------------------------

export const mergeLeadSchema = z.object({
  sourceLeadId: z.string().uuid("sourceLeadId must be a valid UUID"),
});

export type MergeLeadBody = z.infer<typeof mergeLeadSchema>;

// ---------------------------------------------------------------------------
// Import schema (file upload metadata)
// ---------------------------------------------------------------------------

export const importSchema = z.object({
  fileName: z.string().min(1, "fileName is required"),
  mimeType: z.string().optional(),
  rowCount: z.number().int().positive().optional(),
});

export type ImportBody = z.infer<typeof importSchema>;
