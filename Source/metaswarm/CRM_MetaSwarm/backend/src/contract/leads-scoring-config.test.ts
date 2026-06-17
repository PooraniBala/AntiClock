/**
 * Contract tests for:
 *   GET /api/v1/lead-scoring-config  — read current scoring config
 *   PUT /api/v1/lead-scoring-config  — update scoring config, trigger bulk recalc
 *
 * RED PHASE — routes do not exist yet (WU-009).
 * All tests are expected to FAIL.
 *
 * FR-008  Configurable scoring engine
 * FR-014  Score recalculation within 5 min of config change
 */

import supertest from "supertest";
import jwt from "jsonwebtoken";
import { Application } from "express";
import { createApp, applyErrorHandler } from "../app";

// ---------------------------------------------------------------------------
// Module-level mocks
// ---------------------------------------------------------------------------

jest.mock("knex", () => jest.fn(() => ({})));
jest.mock("../db/knex", () => ({}));
jest.mock("../config/queues", () => ({
  leadScoringQueue: {
    add: jest.fn().mockResolvedValue({ id: "recalc-job-id" }),
    getJob: jest.fn().mockResolvedValue(null),
    process: jest.fn(),
  },
  leadImportQueue: {
    add: jest.fn().mockResolvedValue({ id: "import-job-id" }),
    getJob: jest.fn().mockResolvedValue(null),
    process: jest.fn(),
  },
}));

jest.mock("../modules/leads/lead.service", () => ({
  LeadService: jest.fn().mockImplementation(() => ({
    createLead: jest.fn().mockResolvedValue({}),
    listLeads: jest.fn().mockResolvedValue({
      data: [],
      meta: { page: 1, limit: 20, total: 0, totalPages: 0 },
    }),
    getLead: jest.fn().mockResolvedValue({}),
    patchLead: jest.fn().mockResolvedValue({}),
    mergeLead: jest.fn().mockResolvedValue({}),
  })),
}));

// Scoring config service — virtual mock (does not exist until WU-009)
jest.mock(
  "../modules/leads/scoring-config.service",
  () => {
    const { UnprocessableError } =
      jest.requireActual<typeof import("../middleware/errorHandler")>(
        "../middleware/errorHandler"
      );

    const defaultConfig = [
      {
        id: "cfg-001",
        criterionName: "company_size",
        weight: 10,
        mqlThreshold: 30,
        sqlThreshold: 60,
      },
      {
        id: "cfg-002",
        criterionName: "bant_budget",
        weight: 20,
        mqlThreshold: 30,
        sqlThreshold: 60,
      },
    ];

    return {
      ScoringConfigService: jest.fn().mockImplementation(() => ({
        getConfig: jest.fn().mockResolvedValue(defaultConfig),
        updateConfig: jest.fn().mockImplementation(
          (input: Record<string, unknown>[], role: string) => {
            if (role !== "CRM_ADMIN") {
              return Promise.reject(
                new (jest.requireActual<typeof import("../middleware/errorHandler")>(
                  "../middleware/errorHandler"
                ).ForbiddenError)("Insufficient permissions")
              );
            }
            for (const criterion of input) {
              if (!criterion.criterionName) {
                return Promise.reject(
                  new UnprocessableError("criterionName is required")
                );
              }
              if (typeof criterion.weight !== "number") {
                return Promise.reject(
                  new UnprocessableError("weight must be a number")
                );
              }
            }
            return Promise.resolve({ recalculationJobId: "recalc-job-id" });
          }
        ),
      })),
    };
  },
  { virtual: true }
);

// ---------------------------------------------------------------------------
// Test helpers
// ---------------------------------------------------------------------------

const JWT_SECRET = "test-secret-for-contract-tests";

function makeToken(userId = "user-1", role = "SALES_EXECUTIVE"): string {
  return jwt.sign({ userId, role }, JWT_SECRET);
}

function makeAdminToken(userId = "admin-1"): string {
  return jwt.sign({ userId, role: "CRM_ADMIN" }, JWT_SECRET);
}

function authHeader(token: string): { Authorization: string } {
  return { Authorization: `Bearer ${token}` };
}

const validConfigBody = [
  { criterionName: "company_size", weight: 10, mqlThreshold: 30, sqlThreshold: 60 },
  { criterionName: "bant_budget",  weight: 20, mqlThreshold: 30, sqlThreshold: 60 },
];

// ---------------------------------------------------------------------------
// Suite
// ---------------------------------------------------------------------------

describe("GET /api/v1/lead-scoring-config", () => {
  let app: Application;

  beforeAll(() => {
    app = createApp();
    applyErrorHandler(app);
  });

  it("returns 401 when no Authorization header is provided", async () => {
    const res = await supertest(app).get("/api/v1/lead-scoring-config");
    expect(res.status).toBe(401);
  });

  it("returns 200 with an array of ScoringCriteria for authenticated user", async () => {
    const token = makeToken();
    const res = await supertest(app)
      .get("/api/v1/lead-scoring-config")
      .set(authHeader(token));

    expect(res.status).toBe(200);
    expect(Array.isArray(res.body)).toBe(true);
  });

  it("each item has required fields: id, criterionName, weight, mqlThreshold, sqlThreshold", async () => {
    const token = makeToken();
    const res = await supertest(app)
      .get("/api/v1/lead-scoring-config")
      .set(authHeader(token));

    expect(res.status).toBe(200);
    expect(res.body.length).toBeGreaterThan(0);
    for (const item of res.body) {
      expect(item).toHaveProperty("id");
      expect(item).toHaveProperty("criterionName");
      expect(item).toHaveProperty("weight");
      expect(item).toHaveProperty("mqlThreshold");
      expect(item).toHaveProperty("sqlThreshold");
    }
  });
});

describe("PUT /api/v1/lead-scoring-config", () => {
  let app: Application;

  beforeAll(() => {
    app = createApp();
    applyErrorHandler(app);
  });

  it("returns 401 when no Authorization header is provided", async () => {
    const res = await supertest(app)
      .put("/api/v1/lead-scoring-config")
      .send(validConfigBody);
    expect(res.status).toBe(401);
  });

  it("returns 403 when called with SALES_EXECUTIVE role", async () => {
    const token = makeToken("user-1", "SALES_EXECUTIVE");
    const res = await supertest(app)
      .put("/api/v1/lead-scoring-config")
      .set(authHeader(token))
      .send(validConfigBody);
    expect(res.status).toBe(403);
  });

  it("returns 422 when criterionName is missing from a config entry", async () => {
    const token = makeAdminToken();
    const res = await supertest(app)
      .put("/api/v1/lead-scoring-config")
      .set(authHeader(token))
      .send([{ weight: 10, mqlThreshold: 30, sqlThreshold: 60 }]);
    expect(res.status).toBe(422);
  });

  it("returns 422 when weight is not a number", async () => {
    const token = makeAdminToken();
    const res = await supertest(app)
      .put("/api/v1/lead-scoring-config")
      .set(authHeader(token))
      .send([
        { criterionName: "company_size", weight: "ten", mqlThreshold: 30, sqlThreshold: 60 },
      ]);
    expect(res.status).toBe(422);
  });

  it("returns 200 with recalculationJobId for CRM_ADMIN role with valid body", async () => {
    const token = makeAdminToken();
    const res = await supertest(app)
      .put("/api/v1/lead-scoring-config")
      .set(authHeader(token))
      .send(validConfigBody);

    expect(res.status).toBe(200);
    expect(res.body).toHaveProperty("recalculationJobId");
    expect(typeof res.body.recalculationJobId).toBe("string");
  });
});
