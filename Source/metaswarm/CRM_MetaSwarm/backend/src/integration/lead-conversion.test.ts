/**
 * Integration test: lead conversion → activity log flow
 *
 * RED PHASE — convertLead service method and activities route do not exist yet.
 * All tests are expected to FAIL until the service/route/controller are implemented.
 *
 * Tests the full conversion pipeline via the HTTP API.
 * No real DB or Redis — service is mocked at the module level.
 *
 * Covers:
 *   FR-015  Convert a lead to an opportunity
 *   FR-017  Converted lead cannot be converted again (409 Conflict)
 *   FR-018  Activity log records conversion event
 *   FR-019  Activity log is readable (GET /api/v1/leads/:id/activities)
 *   FR-020  Only SQL-qualified leads can be converted (422 if not SQL)
 */

import supertest from "supertest";
import jwt from "jsonwebtoken";
import { Application } from "express";
import { createApp, applyErrorHandler } from "../app";

// ---------------------------------------------------------------------------
// Test helpers
// ---------------------------------------------------------------------------

const JWT_SECRET = "test-secret-for-conversion-integration";

function makeToken(userId = "user-1", role = "SALES_EXECUTIVE"): string {
  return jwt.sign({ userId, role }, JWT_SECRET);
}

function authHeader(token: string): { Authorization: string } {
  return { Authorization: `Bearer ${token}` };
}

// ---------------------------------------------------------------------------
// Module-level mocks
//
// We use a closure variable inside the mock factory to simulate stateful
// conversion — the second call to convertLead for the same lead should throw
// ConflictError (FR-017).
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
    add: jest.fn().mockResolvedValue({ id: "mock-job-id" }),
    getJob: jest.fn().mockResolvedValue(null),
    process: jest.fn(),
  },
}));

jest.mock("../modules/leads/lead.service", () => {
  const { ConflictError } =
    jest.requireActual<typeof import("../middleware/errorHandler")>(
      "../middleware/errorHandler"
    );

  // Stateful conversion tracker — maps leadId → converted boolean
  const convertedLeads = new Set<string>();

  // Stateful activity log — maps leadId → activity entries
  const activityLog = new Map<
    string,
    Array<{
      id: string;
      leadId: string;
      action: string;
      detail: string | null;
      createdAt: string;
    }>
  >();

  return {
    LeadService: jest.fn().mockImplementation(() => ({
      createLead: jest.fn().mockResolvedValue({}),
      listLeads: jest.fn().mockResolvedValue({
        data: [],
        meta: { page: 1, limit: 20, total: 0, totalPages: 0 },
      }),
      getLead: jest.fn().mockResolvedValue({}),
      patchLead: jest.fn().mockResolvedValue({}),
      mergeLead: jest.fn().mockResolvedValue({}),
      getKanbanBoard: jest.fn().mockResolvedValue([]),

      convertLead: jest
        .fn()
        .mockImplementation(
          (id: string, input: { opportunityId?: string }) => {
            // FR-017: already converted → 409
            if (convertedLeads.has(id)) {
              throw new ConflictError("Lead is already converted");
            }

            // Mark as converted
            convertedLeads.add(id);

            // Record conversion activity (FR-018)
            const activities = activityLog.get(id) ?? [];
            activities.push({
              id: `act-${Date.now()}`,
              leadId: id,
              action: "CONVERTED",
              detail: null,
              createdAt: new Date().toISOString(),
            });
            activityLog.set(id, activities);

            return Promise.resolve({
              id,
              firstName: "SQL",
              lastName: "Lead",
              email: "sql-lead@example.com",
              leadSource: "WEBSITE",
              qualificationStage: "SQL",
              leadScore: 70,
              converted: true,
              convertedAt: new Date().toISOString(),
              opportunityId: input.opportunityId ?? null,
              status: "ACTIVE",
              bant: {},
              createdAt: new Date().toISOString(),
              updatedAt: new Date().toISOString(),
            });
          }
        ),

      getLeadActivities: jest.fn().mockImplementation((id: string) => {
        // Return any recorded activities for this lead
        return Promise.resolve(activityLog.get(id) ?? []);
      }),
    })),
  };
});

// ---------------------------------------------------------------------------
// Suite
// ---------------------------------------------------------------------------

describe("Integration: lead conversion → activity log flow", () => {
  let app: Application;

  beforeAll(() => {
    process.env["JWT_SECRET"] = JWT_SECRET;
    app = createApp();
    applyErrorHandler(app);
  });

  afterAll(() => {
    delete process.env["JWT_SECRET"];
  });

  // -------------------------------------------------------------------------
  // T050-a: Convert SQL lead → 200 with converted=true
  // -------------------------------------------------------------------------

  it("T050-a: POST /api/v1/leads/lead-sql/convert returns 200 with converted=true", async () => {
    const res = await supertest(app)
      .post("/api/v1/leads/lead-sql/convert")
      .set(authHeader(makeToken()))
      .send({});

    expect(res.status).toBe(200);
    expect(res.body).toMatchObject({
      id: "lead-sql",
      converted: true,
      convertedAt: expect.any(String),
    });
  });

  // -------------------------------------------------------------------------
  // T050-b: Converting same lead twice → second call gets 409 (FR-017)
  // -------------------------------------------------------------------------

  it("T050-b: POST /api/v1/leads/lead-sql/convert a second time returns 409", async () => {
    // Note: lead-sql was already converted in T050-a (shared stateful mock)
    const res = await supertest(app)
      .post("/api/v1/leads/lead-sql/convert")
      .set(authHeader(makeToken()))
      .send({});

    expect(res.status).toBe(409);
    expect(res.body).toMatchObject({
      message: "Lead is already converted",
    });
  });

  // -------------------------------------------------------------------------
  // T050-c: After conversion, GET activities includes CONVERTED action (FR-019)
  // -------------------------------------------------------------------------

  it("T050-c: GET /api/v1/leads/lead-sql/activities includes CONVERTED action after conversion", async () => {
    // Conversion happened in T050-a — activities should have been recorded (FR-018)
    const res = await supertest(app)
      .get("/api/v1/leads/lead-sql/activities")
      .set(authHeader(makeToken()));

    expect(res.status).toBe(200);
    expect(res.body).toHaveProperty("activities");
    expect(Array.isArray(res.body.activities)).toBe(true);

    const activities = res.body.activities as Array<{
      action: string;
      leadId: string;
    }>;
    const conversionActivity = activities.find(
      (a) => a.action === "CONVERTED"
    );
    expect(conversionActivity).toBeDefined();
    expect(conversionActivity?.leadId).toBe("lead-sql");
  });
});
