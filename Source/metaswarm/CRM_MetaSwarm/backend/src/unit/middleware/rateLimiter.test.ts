/**
 * Rate limiter integration tests.
 *
 * We verify behaviour by mounting each limiter on a minimal Express app and
 * exhausting the request quota.  This avoids any `any` cast and tests the
 * real rate-limiting behaviour rather than internal option objects.
 */
import express, { Request, Response, RequestHandler } from "express";
import { createServer, Server } from "http";
import { generalLimiter, importLimiter } from "../../middleware/rateLimiter";

/** Fire `count` sequential GET requests to `path` on `server`, return status codes. */
async function fireRequests(
  server: Server,
  path: string,
  count: number
): Promise<number[]> {
  const address = server.address();
  if (address === null || typeof address === "string") {
    throw new Error("Unexpected server address type");
  }
  const port = address.port;
  const statuses: number[] = [];

  for (let i = 0; i < count; i++) {
    const res = await fetch(`http://127.0.0.1:${port}${path}`);
    statuses.push(res.status);
  }

  return statuses;
}

/** Boot a minimal Express app with the given limiter on `/test`. */
function bootServer(limiter: RequestHandler): Promise<Server> {
  const app = express();
  app.use("/test", limiter, (_req: Request, res: Response) => {
    res.sendStatus(200);
  });

  return new Promise<Server>((resolve) => {
    const server = createServer(app);
    server.listen(0, "127.0.0.1", () => resolve(server));
  });
}

describe("generalLimiter", () => {
  it("is an Express middleware function", () => {
    expect(typeof generalLimiter).toBe("function");
  });

  it("allows 100 requests and blocks the 101st with 429", async () => {
    const server = await bootServer(generalLimiter);
    try {
      const statuses = await fireRequests(server, "/test", 101);
      const allowed = statuses.filter((s) => s === 200);
      const blocked = statuses.filter((s) => s === 429);
      expect(allowed).toHaveLength(100);
      expect(blocked).toHaveLength(1);
    } finally {
      await new Promise<void>((resolve) => server.close(() => resolve()));
    }
  }, 30_000);
});

describe("importLimiter", () => {
  it("is an Express middleware function", () => {
    expect(typeof importLimiter).toBe("function");
  });

  it("allows 10 requests and blocks the 11th with 429", async () => {
    const server = await bootServer(importLimiter);
    try {
      const statuses = await fireRequests(server, "/test", 11);
      const allowed = statuses.filter((s) => s === 200);
      const blocked = statuses.filter((s) => s === 429);
      expect(allowed).toHaveLength(10);
      expect(blocked).toHaveLength(1);
    } finally {
      await new Promise<void>((resolve) => server.close(() => resolve()));
    }
  }, 30_000);
});
