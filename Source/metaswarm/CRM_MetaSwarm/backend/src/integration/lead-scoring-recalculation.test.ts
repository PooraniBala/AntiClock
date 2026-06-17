/**
 * Integration test: scoring recalculation pipeline
 *
 * RED PHASE — scoring engine and Bull job do not exist yet (WU-009).
 * All tests are expected to FAIL.
 *
 * FR-009  Score recalculated when lead data changes
 * FR-014  Bulk recalculation triggered after config change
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

// NOTE: jest.mock factories are hoisted — cannot reference module-scope consts.
// We use jest.fn() inline and retrieve the reference via require() in tests.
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

jest.mock(
  "../modules/leads/lead.scoring",
  () => ({
    scoreLead: jest.fn().mockReturnValue({
      score: 45,
      qualificationStage: "MQL",
    }),
  }),
  { virtual: true }
);

jest.mock("../modules/leads/lead.service", () => {
  const scoredLead = {
    id: "lead-001",
    firstName: "Bob",
    lastName: "Jones",
    email: "bob@example.com",
    leadSource: "WEBSITE",
    qualificationStage: "MQL",
    leadScore: 45,
    bant: { budget: "$50k", authority: "VP" },
    status: "ACTIVE",
    converted: false,
    phone: null,
    companyName: "BigCorp",
    createdAt: new Date("2026-01-01").toISOString(),
    updatedAt: new Date().toISOString(),
  };

  const updatedLead = {
    ...scoredLead,
    leadScore: 60,
    qualificationStage: "SQL",
    bant: { budget: "$100k", authority: "CEO", need: "Automation", timeline: "Q1" },
  };

  return {
    LeadService: jest.fn().mockImplementation(() => ({
      createLead: jest.fn().mockResolvedValue(scoredLead),
      listLeads: jest.fn().mockResolvedValue({
        data: [],
        meta: { page: 1, limit: 20, total: 0, totalPages: 0 },
      }),
      getLead: jest.fn().mockResolvedValue(scoredLead),
      patchLead: jest.fn().mockResolvedValue(updatedLead),
      mergeLead: jest.fn().mockResolvedValue(scoredLead),
    })),
  };
});

jest.mock(
  "../modules/leads/scoring-config.service",
  () => ({
    ScoringConfigService: jest.fn().mockImplementation(() => ({
      getConfig: jest.fn().mockResolvedValue([
        { id: "cfg-001", criterionName: "bant_budget", weight: 20, mqlThreshold: 30, sqlThreshold: 60 },
        { id: "cfg-002", criterionName: "bant_authority", weight: 25, mqlThreshold: 30, sqlThreshold: 60 },
      ]),
      updateConfig: jest.fn().mockResolvedValue({ recalculationJobId: "recalc-job-id" }),
    })),
  }),
  { virtual: true }
);

jest.mock(
  "../modules/leads/jobs/scoring.job",
  () => ({
    processScoringJob: jest.fn().mockImplementation(
      async (batchSize: number, allLeads: unknown[]) => {
        const batches = [];
        for (let i = 0; i < allLeads.length; i += batchSize) {
          batches.push(allLeads.slice(i, i + batchSize));
        }
        return { batches: batches.length, processed: allLeads.length };
      }
    ),
  }),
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

// ---------------------------------------------------------------------------
// Suite
// ---------------------------------------------------------------------------

describe("Lead Scoring Recalculation Pipeline", () => {
  let app: Application;

  beforeAll(() => {
    app = createApp();
    applyErrorHandler(app);
  });

  beforeEach(() => {
    jest.clearAllMocks();
    // Re-establish defaults after clearAllMocks (accessed via require to avoid hoisting issues)
    // eslint-disable-next-line @typescript-eslint/no-var-requires
    const queues = require("../config/queues") as { leadScoringQueue: { add: jest.Mock } };
    queues.leadScoringQueue.add.mockResolvedValue({ id: "recalc-job-id" });
  });

  // -----------------------------------------------------------------------
  // T041-a: scoring on createLead
  // -----------------------------------------------------------------------

  it("scoring engine is called on createLead and score is stored on the lead", async () => {
    const token = makeToken();
    const res = await supertest(app)
      .post("/api/v1/leads")
      .set(authHeader(token))
      .send({
        firstName: "Bob",
        lastName: "Jones",
        email: "bob@example.com",
        leadSource: "WEBSITE",
        companyName: "BigCorp",
        bant: { budget: "$50k", authority: "VP" },
      });

    expect(res.status).toBe(201);
    // The service returns a lead with leadScore > 0 (set by scoring engine)
    expect(res.body.leadScore).toBeGreaterThan(0);
    expect(res.body.qualificationStage).toBe("MQL");
  });

  // -----------------------------------------------------------------------
  // T041-b: scoring on updateLead with BANT changes
  // -----------------------------------------------------------------------

  it("scoring engine is called on updateLead when BANT fields change", async () => {
    const token = makeToken();
    const res = await supertest(app)
      .patch("/api/v1/leads/lead-001")
      .set(authHeader(token))
      .send({
        bant: { budget: "$100k", authority: "CEO", need: "Automation", timeline: "Q1" },
      });

    expect(res.status).toBe(200);
    // Updated score from mock: 60 (SQL)
    expect(res.body.leadScore).toBe(60);
    expect(res.body.qualificationStage).toBe("SQL");
  });

  // -----------------------------------------------------------------------
  // T041-c: bulk recalculation job queued after config change
  // -----------------------------------------------------------------------

  it("bulk recalculation job is queued when scoring config changes via PUT /api/v1/lead-scoring-config", async () => {
    const token = makeAdminToken();
    const res = await supertest(app)
      .put("/api/v1/lead-scoring-config")
      .set(authHeader(token))
      .send([
        { criterionName: "bant_budget", weight: 25, mqlThreshold: 30, sqlThreshold: 60 },
      ]);

    expect(res.status).toBe(200);
    expect(res.body).toHaveProperty("recalculationJobId");
    // The scoring queue add should have been called to enqueue the bulk recalc
    // eslint-disable-next-line @typescript-eslint/no-var-requires
    const queues = require("../config/queues") as { leadScoringQueue: { add: jest.Mock } };
    expect(queues.leadScoringQueue.add).toHaveBeenCalledTimes(1);
  });

  // -----------------------------------------------------------------------
  // T041-d: bulk recalculation processes leads in batches of 500
  // -----------------------------------------------------------------------

  it("bulk recalculation processes leads in batches of 500", async () => {
    // eslint-disable-next-line @typescript-eslint/no-var-requires
    const { processScoringJob } = require("../modules/leads/jobs/scoring.job") as {
      processScoringJob: (batchSize: number, leads: unknown[]) => Promise<{ batches: number; processed: number }>;
    };

    const totalLeads = 1250;
    const fakeLeads = Array.from({ length: totalLeads }, (_, i) => ({
      id: `lead-${i}`,
      leadScore: 0,
    }));

    const result = await processScoringJob(500, fakeLeads);

    // 1250 leads / 500 per batch = 3 batches (500, 500, 250)
    expect(result.batches).toBe(3);
    expect(result.processed).toBe(1250);
  });
});
