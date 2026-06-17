import { Router } from "express";
import { LeadModel } from "./lead.model";
import { LeadService } from "./lead.service";
import { LeadController, uploadMiddleware } from "./lead.controller";
import { authenticateToken as authenticate } from "../../middleware/auth";
import { importLimiter } from "../../middleware/rateLimiter";
import { leadImportQueue } from "../../config/queues";

const model = new LeadModel();
const service = new LeadService(model, leadImportQueue);
const controller = new LeadController(service);

export const leadsRouter = Router();

leadsRouter.use(authenticate);

// IMPORTANT: /import and /import/:jobId/status must be registered BEFORE /:id
// to prevent Express from treating "import" as an :id parameter.
leadsRouter.post("/import", importLimiter, uploadMiddleware, controller.importLeads);
leadsRouter.get("/import/:jobId/status", controller.getImportStatus);

leadsRouter.post("/", controller.createLead);
leadsRouter.get("/", controller.getLeads);
// IMPORTANT: /kanban must be registered BEFORE /:id so Express does not
// treat the literal string "kanban" as an id parameter.
leadsRouter.get("/kanban", controller.getKanbanBoard);
leadsRouter.get("/:id", controller.getLead);
leadsRouter.patch("/:id", controller.patchLead);
leadsRouter.post("/:id/merge", controller.mergeLead);
leadsRouter.post("/:id/convert", controller.convertLead);
leadsRouter.get("/:id/activities", controller.getLeadActivities);
