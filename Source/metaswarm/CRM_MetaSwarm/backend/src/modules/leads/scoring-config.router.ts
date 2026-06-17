import { Router, Request, Response, NextFunction, RequestHandler } from "express";
import { authenticateToken as authenticate } from "../../middleware/auth";
import { requirePermission } from "../../middleware/rbac";
import { ScoringConfigService } from "./scoring-config.service";
import { UnprocessableError } from "../../middleware/errorHandler";
import { ScoringCriteria } from "./lead.scoring";
import { leadScoringQueue } from "../../config/queues";

// ---------------------------------------------------------------------------
// Router factory
// ---------------------------------------------------------------------------

/**
 * Creates and returns the scoring-config Express router.
 * The `service` parameter is optional — it defaults to `new ScoringConfigService()`
 * and can be overridden in tests for dependency injection.
 */
export function createScoringConfigRouter(
  service: Pick<ScoringConfigService, "getConfig" | "updateConfig"> = new ScoringConfigService()
): Router {
  const router = Router();

  // All routes require authentication.
  router.use(authenticate);

  /**
   * GET /api/v1/lead-scoring-config
   * Returns the current scoring configuration array.
   * Accessible to any authenticated user.
   */
  const getConfig: RequestHandler = (
    _req: Request,
    res: Response,
    next: NextFunction
  ): void => {
    service
      .getConfig()
      .then((config) => {
        res.status(200).json(config);
      })
      .catch((err: unknown) => {
        next(err);
      });
  };

  router.get("/", getConfig);

  /**
   * PUT /api/v1/lead-scoring-config
   * Replaces the scoring configuration and enqueues a bulk recalculation job.
   * Requires the `manage:scoring-config` permission (CRM_ADMIN role).
   */
  const putConfig: RequestHandler = (
    req: Request,
    res: Response,
    next: NextFunction
  ): void => {
    const input = req.body as unknown;

    // Validate body is a non-empty array of criteria.
    if (!Array.isArray(input)) {
      next(new UnprocessableError("Body must be an array of scoring criteria"));
      return;
    }

    for (const item of input as Record<string, unknown>[]) {
      if (item["criterionName"] === undefined || item["criterionName"] === "") {
        next(new UnprocessableError("criterionName is required"));
        return;
      }
      if (typeof item["weight"] !== "number") {
        next(new UnprocessableError("weight must be a number"));
        return;
      }
    }

    // req.user is always set by the authenticate middleware above
    const userRole = req.user!.role;

    service
      .updateConfig(input as ScoringCriteria[], userRole)
      .then(() =>
        leadScoringQueue.add("bulk-recalculate", { triggeredBy: userRole })
      )
      .then((job) => {
        res.status(200).json({ recalculationJobId: String(job.id) });
      })
      .catch((err: unknown) => {
        next(err);
      });
  };

  router.put("/", requirePermission("manage:scoring-config"), putConfig);

  return router;
}

// Default export — used by app.ts and contract/integration tests
export const scoringConfigRouter = createScoringConfigRouter();
