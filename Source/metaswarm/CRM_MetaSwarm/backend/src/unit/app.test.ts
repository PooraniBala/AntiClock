// Mock DB and queue dependencies so app.ts can be imported without real connections
jest.mock("knex", () => jest.fn(() => ({})));
jest.mock("../db/knex", () => ({}));
jest.mock("../config/queues", () => ({
  leadScoringQueue: { add: jest.fn(), getJob: jest.fn(), process: jest.fn() },
  leadImportQueue: { add: jest.fn(), getJob: jest.fn(), process: jest.fn() },
}));
jest.mock("../modules/leads/lead.service", () => ({
  LeadService: jest.fn().mockImplementation(() => ({
    createLead: jest.fn(),
    listLeads: jest.fn(),
    getLead: jest.fn(),
    mergeLead: jest.fn(),
  })),
}));

import http from "http";
import { createApp, applyErrorHandler } from "../app";
import { AppError } from "../middleware/errorHandler";

describe("createApp()", () => {
  it("returns a value (the express app)", () => {
    const app = createApp();
    expect(app).toBeDefined();
  });

  it("returns an object with a 'listen' method (is an Express app)", () => {
    const app = createApp();
    expect(typeof app.listen).toBe("function");
  });

  it("returns an object with a 'use' method", () => {
    const app = createApp();
    expect(typeof app.use).toBe("function");
  });
});

/**
 * Lightweight HTTP helper — sends a request against an in-process server
 * without needing supertest installed.
 */
function sendRequest(
  app: ReturnType<typeof createApp>,
  method: string,
  path: string,
  body?: unknown
): Promise<{ status: number; headers: http.IncomingHttpHeaders; body: unknown }> {
  return new Promise((resolve, reject) => {
    const server = http.createServer(app);
    server.listen(0, "127.0.0.1", () => {
      const address = server.address();
      if (!address || typeof address === "string") {
        server.close();
        reject(new Error("Could not get server address"));
        return;
      }
      const { port } = address;
      const bodyStr = body !== undefined ? JSON.stringify(body) : undefined;
      const options: http.RequestOptions = {
        hostname: "127.0.0.1",
        port,
        path,
        method,
        headers: {
          "Content-Type": "application/json",
          ...(bodyStr !== undefined
            ? { "Content-Length": Buffer.byteLength(bodyStr).toString() }
            : {}),
        },
      };
      const req = http.request(options, (res) => {
        let rawBody = "";
        res.on("data", (chunk: Buffer) => {
          rawBody += chunk.toString();
        });
        res.on("end", () => {
          server.close();
          let parsedBody: unknown;
          try {
            parsedBody = JSON.parse(rawBody);
          } catch {
            parsedBody = rawBody;
          }
          resolve({
            status: res.statusCode ?? 0,
            headers: res.headers,
            body: parsedBody,
          });
        });
      });
      req.on("error", (err) => {
        server.close();
        reject(err);
      });
      if (bodyStr !== undefined) {
        req.write(bodyStr);
      }
      req.end();
    });
  });
}

describe("createApp() HTTP behaviour", () => {
  it("returns 404 for GET / (no routes mounted)", async () => {
    const app = createApp();
    const res = await sendRequest(app, "GET", "/");
    expect(res.status).toBe(404);
  });

  it("error handler returns JSON error body for AppError", async () => {
    const app = createApp();

    // Inject a route that throws an AppError, then mount the error handler
    // last (after the route) so Express routes the error to it.
    app.get(
      "/test-error",
      (
        _req: Parameters<Parameters<typeof app.get>[1]>[0],
        _res: Parameters<Parameters<typeof app.get>[1]>[1],
        next: Parameters<Parameters<typeof app.get>[1]>[2]
      ) => {
        next(new AppError("TestError", "something broke", 422));
      }
    );
    applyErrorHandler(app);

    const res = await sendRequest(app, "GET", "/test-error");
    expect(res.status).toBe(422);
    expect(res.body).toMatchObject({
      error: "TestError",
      message: "something broke",
    });
  });
});
