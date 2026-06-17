/**
 * Contract tests for GET /api/v1/leads/kanban
 *
 * RED PHASE — route does not exist yet (WU-009).
 * All tests are expected to FAIL.
 *
 * FR-012  Kanban board with leads grouped by qualificationStage
 */

import supertest from "supertest";
import jwt from "jsonwebtoken";
import { Application } from "express";
import { createApp, applyErrorHandler } from "../app";
import { QualificationStage } from "../types/lead.types";

// ---------------------------------------------------------------------------
// Module-level mocks
// ---------------------------------------------------------------------------

jest.mock("knex", () => jest.fn(() => ({})));
jest.mock("../db/knex", () => ({}));
jest.mock("../config/queues", () => ({
  leadScoringQueue: {
    add: jest.fn().mockResolvedValue({ id: "score-job-id" }),
    getJob: jest.fn().mockResolvedValue(null),
    process: jest.fn(),
  },
  leadImportQueue: {
    add: jest.fn().mockResolvedValue({ id: "import-job-id" }),
    getJob: jest.fn().mockResolvedValue(null),
    process: jest.fn(),
  },
}));

jest.mock("../modules/leads/lead.service", () => {
  // Use string literals — enum is not accessible inside hoisted jest.mock factories
  const kanbanFixture = ["NEW", "MQL", "SQL", "UNQUALIFIED"].map((stage) => ({
    stage,
    leads: [],
    meta: { page: 1, limit: 25, total: 0, totalPages: 0 },
  }));

  return {
    LeadService: jest.fn().mockImplementation(() => ({
      createLead: jest.fn().mockResolvedValue({}),
      listLeads: jest.fn().mockResolvedValue({
        data: [],
        meta: { page: 1, limit: 20, total: 0, totalPages: 0 },
      }),
      getLead: jest.fn().mockResolvedValue({}),
      getKanbanBoard: jest
        .fn()
        .mockImplementation(
          (params: { limit?: number; assignedRepId?: string } = {}) => {
            const limit = params.limit ?? 25;
            return Promise.resolve(
              kanbanFixture.map((col) => ({
                ...col,
                meta: { ...col.meta, limit },
                leads: params.assignedRepId
                  ? col.leads.filter(
                      (l: Record<string, unknown>) =>
                        l.assignedRepId === params.assignedRepId
                    )
                  : col.leads,
              }))
            );
          }
        ),
      patchLead: jest.fn().mockResolvedValue({}),
      mergeLead: jest.fn().mockResolvedValue({}),
    })),
  };
});

// ---------------------------------------------------------------------------
// Test helpers
// ---------------------------------------------------------------------------

const JWT_SECRET = "test-secret-for-contract-tests";

function makeToken(userId = "user-1", role = "SALES_EXECUTIVE"): string {
  return jwt.sign({ userId, role }, JWT_SECRET);
}

function authHeader(token: string): { Authorization: string } {
  return { Authorization: `Bearer ${token}` };
}

// ---------------------------------------------------------------------------
// Suite
// ---------------------------------------------------------------------------

describe("GET /api/v1/leads/kanban", () => {
  let app: Application;

  beforeAll(() => {
    app = createApp();
    applyErrorHandler(app);
  });

  // -----------------------------------------------------------------------
  // Authentication
  // -----------------------------------------------------------------------

  it("returns 401 when no Authorization header is provided", async () => {
    const res = await supertest(app).get("/api/v1/leads/kanban");
    expect(res.status).toBe(401);
  });

  it("returns 401 when an invalid token is provided", async () => {
    const res = await supertest(app)
      .get("/api/v1/leads/kanban")
      .set("Authorization", "Bearer invalid.token.here");
    expect(res.status).toBe(401);
  });

  // -----------------------------------------------------------------------
  // Success cases
  // -----------------------------------------------------------------------

  it("returns 200 with columns array containing 4 entries for authenticated user", async () => {
    const token = makeToken();
    const res = await supertest(app)
      .get("/api/v1/leads/kanban")
      .set(authHeader(token));

    expect(res.status).toBe(200);
    expect(Array.isArray(res.body.columns)).toBe(true);
    expect(res.body.columns).toHaveLength(4);
  });

  it("returns columns for all 4 qualification stages: NEW, MQL, SQL, UNQUALIFIED", async () => {
    const token = makeToken();
    const res = await supertest(app)
      .get("/api/v1/leads/kanban")
      .set(authHeader(token));

    expect(res.status).toBe(200);
    const stages = res.body.columns.map((c: { stage: string }) => c.stage);
    expect(stages).toContain(QualificationStage.NEW);
    expect(stages).toContain(QualificationStage.MQL);
    expect(stages).toContain(QualificationStage.SQL);
    expect(stages).toContain(QualificationStage.UNQUALIFIED);
  });

  it("each column has stage, leads array, and meta pagination fields", async () => {
    const token = makeToken();
    const res = await supertest(app)
      .get("/api/v1/leads/kanban")
      .set(authHeader(token));

    expect(res.status).toBe(200);
    for (const col of res.body.columns) {
      expect(col).toHaveProperty("stage");
      expect(Array.isArray(col.leads)).toBe(true);
      expect(col).toHaveProperty("meta");
      expect(col.meta).toHaveProperty("page");
      expect(col.meta).toHaveProperty("limit");
      expect(col.meta).toHaveProperty("total");
    }
  });

  it("uses default page=1 and limit=25 per column when no query params given", async () => {
    const token = makeToken();
    const res = await supertest(app)
      .get("/api/v1/leads/kanban")
      .set(authHeader(token));

    expect(res.status).toBe(200);
    for (const col of res.body.columns) {
      expect(col.meta.page).toBe(1);
      expect(col.meta.limit).toBe(25);
    }
  });

  it("respects ?limit query parameter for per-column pagination", async () => {
    const token = makeToken();
    const res = await supertest(app)
      .get("/api/v1/leads/kanban?limit=10")
      .set(authHeader(token));

    expect(res.status).toBe(200);
    for (const col of res.body.columns) {
      expect(col.meta.limit).toBe(10);
    }
  });

  it("supports ?assignedRepId filter to scope leads to a specific rep", async () => {
    const token = makeToken();
    const res = await supertest(app)
      .get("/api/v1/leads/kanban?assignedRepId=rep-999")
      .set(authHeader(token));

    expect(res.status).toBe(200);
    // All leads in every column should belong to the filtered rep (or be empty)
    for (const col of res.body.columns) {
      for (const lead of col.leads) {
        expect(lead.assignedRepId).toBe("rep-999");
      }
    }
  });
});
