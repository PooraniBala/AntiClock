import express, { Application } from "express";
import helmet from "helmet";
import cors from "cors";
import morgan from "morgan";
import { errorHandler } from "./middleware/errorHandler";
import { leadsRouter } from "./modules/leads/lead.router";
import { scoringConfigRouter } from "./modules/leads/scoring-config.router";

/**
 * Factory function that creates and configures the Express application.
 * Registers all global middleware in order. Routes and the errorHandler
 * are NOT mounted here — server.ts registers routes then calls
 * applyErrorHandler() so the error handler is always the last middleware.
 */
export function createApp(): Application {
  const app = express();

  app.use(helmet());
  app.use(cors());
  app.use(express.json());
  app.use(morgan("combined"));

  app.use("/api/v1/leads", leadsRouter);
  app.use("/api/v1/lead-scoring-config", scoringConfigRouter);

  return app;
}

/**
 * Mounts the global errorHandler as the final middleware on the app.
 * Must be called after all routes are registered.
 */
export function applyErrorHandler(app: Application): void {
  app.use(errorHandler);
}
