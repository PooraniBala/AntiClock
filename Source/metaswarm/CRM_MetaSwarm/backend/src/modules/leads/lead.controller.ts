import { Request, Response, NextFunction } from "express";
import multer from "multer";
import { LeadService } from "./lead.service";
import { leadImportQueue } from "../../config/queues";
import { createLeadSchema, mergeLeadSchema, updateLeadSchema } from "./lead.validator";
import {
  BadRequestError,
  NotFoundError,
  UnprocessableError,
  ConflictError,
} from "../../middleware/errorHandler";

const upload = multer({ storage: multer.memoryStorage() });
export const uploadMiddleware = upload.single("file");

export class LeadController {
  constructor(private readonly service: LeadService) {}

  createLead = async (
    req: Request,
    res: Response,
    next: NextFunction
  ): Promise<void> => {
    try {
      const parsed = createLeadSchema.safeParse(req.body);
      if (!parsed.success) {
        next(
          new UnprocessableError(
            parsed.error.issues.map((i) => i.message).join(", ")
          )
        );
        return;
      }
      const lead = await this.service.createLead(parsed.data);
      res.status(201).json(lead);
    } catch (err) {
      next(err);
    }
  };

  getLeads = async (
    req: Request,
    res: Response,
    next: NextFunction
  ): Promise<void> => {
    try {
      const page = req.query["page"] ? Number(req.query["page"]) : 1;
      const limit = req.query["limit"] ? Number(req.query["limit"]) : 20;
      const result = await this.service.listLeads({
        page,
        limit,
        status: req.query["status"] as string | undefined,
        leadSource: req.query["leadSource"] as string | undefined,
        qualificationStage: req.query["qualificationStage"] as
          | string
          | undefined,
        assignedRepId: req.query["assignedRepId"] as string | undefined,
      });
      res.status(200).json(result);
    } catch (err) {
      next(err);
    }
  };

  getLead = async (
    req: Request,
    res: Response,
    next: NextFunction
  ): Promise<void> => {
    try {
      const lead = await this.service.getLead(req.params["id"] as string);
      res.status(200).json(lead);
    } catch (err) {
      next(err);
    }
  };

  mergeLead = async (
    req: Request,
    res: Response,
    next: NextFunction
  ): Promise<void> => {
    try {
      const parsed = mergeLeadSchema.safeParse(req.body);
      if (!parsed.success) {
        next(
          new UnprocessableError(
            parsed.error.issues.map((i) => i.message).join(", ")
          )
        );
        return;
      }
      const lead = await this.service.mergeLead(
        req.params["id"] as string,
        parsed.data.sourceLeadId
      );
      res.status(200).json(lead);
    } catch (err) {
      if (err instanceof ConflictError) {
        next(new BadRequestError((err as Error).message));
        return;
      }
      next(err);
    }
  };

  patchLead = async (
    req: Request,
    res: Response,
    next: NextFunction
  ): Promise<void> => {
    try {
      const parsed = updateLeadSchema.safeParse(req.body);
      if (!parsed.success) {
        next(
          new UnprocessableError(
            parsed.error.issues.map((i) => i.message).join(", ")
          )
        );
        return;
      }
      const lead = await this.service.patchLead(
        req.params["id"] as string,
        parsed.data
      );
      res.status(200).json(lead);
    } catch (err) {
      next(err);
    }
  };

  convertLead = async (
    req: Request,
    res: Response,
    next: NextFunction
  ): Promise<void> => {
    try {
      const lead = await this.service.convertLead(
        req.params["id"] as string,
        req.body ?? {}
      );
      res.status(200).json(lead);
    } catch (err) {
      next(err);
    }
  };

  getLeadActivities = async (
    req: Request,
    res: Response,
    next: NextFunction
  ): Promise<void> => {
    try {
      const activities = await this.service.getLeadActivities(
        req.params["id"] as string
      );
      res.status(200).json({ activities });
    } catch (err) {
      next(err);
    }
  };

  getKanbanBoard = async (
    req: Request,
    res: Response,
    next: NextFunction
  ): Promise<void> => {
    try {
      const limit = req.query["limit"] ? Number(req.query["limit"]) : 25;
      const assignedRepId = req.query["assignedRepId"] as string | undefined;
      const columns = await this.service.getKanbanBoard({
        limit,
        assignedRepId,
      });
      res.status(200).json({ columns });
    } catch (err) {
      next(err);
    }
  };

  importLeads = async (
    req: Request,
    res: Response,
    next: NextFunction
  ): Promise<void> => {
    try {
      if (!req.file) {
        next(new UnprocessableError("No file uploaded"));
        return;
      }
      const mime = req.file.mimetype;
      const name = req.file.originalname ?? "";
      const isCsv =
        mime === "text/csv" ||
        mime === "application/vnd.ms-excel" ||
        name.endsWith(".csv");
      if (!isCsv) {
        next(new UnprocessableError("Only CSV files are accepted"));
        return;
      }
      const job = await leadImportQueue.add("import-leads", {
        userId: req.user?.userId,
        fileName: req.file.originalname,
        fileContent: req.file.buffer.toString("utf-8"),
      });
      res.status(202).json({ jobId: String(job.id) });
    } catch (err) {
      next(err);
    }
  };

  getImportStatus = async (
    req: Request,
    res: Response,
    next: NextFunction
  ): Promise<void> => {
    try {
      const jobId = req.params["jobId"] as string;
      const job = await leadImportQueue.getJob(jobId);
      if (!job) {
        next(new NotFoundError(`Import job not found: ${jobId}`));
        return;
      }
      const state = await job.getState();
      const statusMap: Record<string, string> = {
        waiting: "pending",
        delayed: "pending",
        active: "processing",
        completed: "completed",
        failed: "failed",
      };
      const status = statusMap[state] ?? "pending";
      const body: Record<string, unknown> = { jobId, status };
      if (state === "completed") {
        body["result"] = await job.finished();
      } else if (state === "failed") {
        body["error"] = job.failedReason;
      }
      res.status(200).json(body);
    } catch (err) {
      next(err);
    }
  };
}
