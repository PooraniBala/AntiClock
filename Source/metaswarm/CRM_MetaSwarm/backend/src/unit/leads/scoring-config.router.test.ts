/**
 * Unit tests for scoring-config router catch-blocks and edge-case branches
 * not covered by the contract tests.
 *
 * Uses createScoringConfigRouter() with an injected mock service so we can
 * control error paths that the contract tests cannot reach (singleton service).
 */

jest.mock("../../db/knex", () => ({ __esModule: true, default: jest.fn(() => ({})) }));
jest.mock("../../config/queues", () => ({
  leadScoringQueue: {
    add: jest.fn().mockResolvedValue({ id: "job-123" }),
    getJob: jest.fn(),
    process: jest.fn(),
  },
  leadImportQueue: { add: jest.fn(), getJob: jest.fn(), process: jest.fn() },
}));

import express, { Application } from "express";
import supertest from "supertest";
import jwt from "jsonwebtoken";
import { createScoringConfigRouter } from "../../modules/leads/scoring-config.router";
import { applyErrorHandler } from "../../app";

const JWT_SECRET = "test-secret-for-contract-tests";

function makeAdminToken(): string {
  return jwt.sign({ userId: "admin-1", role: "CRM_ADMIN" }, JWT_SECRET);
}

function makeUserToken(): string {
  return jwt.sign({ userId: "u1", role: "SALES_EXECUTIVE" }, JWT_SECRET);
}

function authHeader(token: string): { Authorization: string } {
  return { Authorization: `Bearer ${token}` };
}

function makeApp(
  mockService: { getConfig: jest.Mock; updateConfig: jest.Mock }
): Application {
  const app = express();
  app.use(express.json());
  app.use("/api/v1/lead-scoring-config", createScoringConfigRouter(mockService));
  applyErrorHandler(app);
  return app;
}

beforeEach(() => jest.clearAllMocks());

describe("GET /api/v1/lead-scoring-config — catch block (line 32)", () => {
  it("returns 500 when service.getConfig throws", async () => {
    const service = {
      getConfig: jest.fn().mockRejectedValue(new Error("DB down")),
      updateConfig: jest.fn(),
    };
    const app = makeApp(service);

    const res = await supertest(app)
      .get("/api/v1/lead-scoring-config")
      .set(authHeader(makeUserToken()));

    expect(res.status).toBe(500);
  });
});

describe("PUT /api/v1/lead-scoring-config — validation edge cases", () => {
  it("returns 422 when body is a plain object (not an array)", async () => {
    const service = {
      getConfig: jest.fn().mockResolvedValue([]),
      updateConfig: jest.fn().mockResolvedValue({ recalculationJobId: "" }),
    };
    const app = makeApp(service);

    const res = await supertest(app)
      .put("/api/v1/lead-scoring-config")
      .set(authHeader(makeAdminToken()))
      .send({ criterionName: "company_size", weight: 10 }); // object not array

    expect(res.status).toBe(422);
  });

  it("returns 422 when criterionName is missing", async () => {
    const service = {
      getConfig: jest.fn().mockResolvedValue([]),
      updateConfig: jest.fn().mockResolvedValue({ recalculationJobId: "" }),
    };
    const app = makeApp(service);

    const res = await supertest(app)
      .put("/api/v1/lead-scoring-config")
      .set(authHeader(makeAdminToken()))
      .send([{ weight: 10, mqlThreshold: 30, sqlThreshold: 60 }]);

    expect(res.status).toBe(422);
  });

  it("returns 422 when weight is not a number", async () => {
    const service = {
      getConfig: jest.fn().mockResolvedValue([]),
      updateConfig: jest.fn().mockResolvedValue({ recalculationJobId: "" }),
    };
    const app = makeApp(service);

    const res = await supertest(app)
      .put("/api/v1/lead-scoring-config")
      .set(authHeader(makeAdminToken()))
      .send([{ criterionName: "company_size", weight: "ten", mqlThreshold: 30, sqlThreshold: 60 }]);

    expect(res.status).toBe(422);
  });
});

describe("PUT /api/v1/lead-scoring-config — catch block (line 76)", () => {
  it("returns 500 when leadScoringQueue.add throws", async () => {
    const { leadScoringQueue } = jest.requireMock("../../config/queues") as {
      leadScoringQueue: { add: jest.Mock };
    };
    leadScoringQueue.add.mockRejectedValueOnce(new Error("Redis down"));

    const service = {
      getConfig: jest.fn().mockResolvedValue([]),
      updateConfig: jest.fn().mockResolvedValue({ recalculationJobId: "" }),
    };
    const app = makeApp(service);

    const res = await supertest(app)
      .put("/api/v1/lead-scoring-config")
      .set(authHeader(makeAdminToken()))
      .send([{ criterionName: "company_size", weight: 10, mqlThreshold: 30, sqlThreshold: 60 }]);

    expect(res.status).toBe(500);
  });

  it("returns 200 with recalculationJobId on success", async () => {
    const { leadScoringQueue } = jest.requireMock("../../config/queues") as {
      leadScoringQueue: { add: jest.Mock };
    };
    leadScoringQueue.add.mockResolvedValueOnce({ id: "job-abc" });

    const service = {
      getConfig: jest.fn().mockResolvedValue([]),
      updateConfig: jest.fn().mockResolvedValue({ recalculationJobId: "" }),
    };
    const app = makeApp(service);

    const res = await supertest(app)
      .put("/api/v1/lead-scoring-config")
      .set(authHeader(makeAdminToken()))
      .send([{ criterionName: "company_size", weight: 10, mqlThreshold: 30, sqlThreshold: 60 }]);

    expect(res.status).toBe(200);
    expect(res.body.recalculationJobId).toBe("job-abc");
  });
});
