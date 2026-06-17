/**
 * Contract tests for GET /api/v1/leads/:id/activities
 *
 * RED PHASE — route and service method do not exist yet.
 * All tests are expected to FAIL until the route/controller/service are implemented.
 *
 * Validates the API contract for:
 *   FR-018  Activity log records conversion event
 *   FR-019  Activity log is readable (GET /api/v1/leads/:id/activities)
 */

import supertest from "supertest";
import jwt from "jsonwebtoken";
import { Application } from "express";
import { createApp, applyErrorHandler } from "../app";

// ---------------------------------------------------------------------------
// Test helpers
// ---------------------------------------------------------------------------

const JWT_SECRET = "test-secret-for-activities-tests";

function makeToken(userId = "user-1", role = "SALES_EXECUTIVE"): string {
  return jwt.sign({ userId, role }, JWT_SECRET);
}

function authHeader(token: string): { Authorization: string } {
  return { Authorization: `Bearer ${token}` };
}

// ---------------------------------------------------------------------------
// Mocks
// IMPORTANT: jest.mock factories are hoisted — no module-scope variables allowed.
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
  const { NotFoundError } =
    jest.requireActual<typeof import("../middleware/errorHandler")>(
      "../middleware/errorHandler"
    );

  return {
    LeadService: jest.fn().mockImplementation(() => ({
      createLead: jest.fn().mockResolvedValue({}),
      listLeads: jest
        .fn()
        .mockResolvedValue({
          data: [],
          meta: { page: 1, limit: 20, total: 0, totalPages: 0 },
        }),
      getLead: jest.fn().mockResolvedValue({}),
      patchLead: jest.fn().mockResolvedValue({}),
      mergeLead: jest.fn().mockResolvedValue({}),
      getKanbanBoard: jest.fn().mockResolvedValue([]),
      convertLead: jest.fn().mockResolvedValue({}),
      getLeadActivities: jest.fn().mockImplementation((id: string) => {
        if (id === "not-found") {
          throw new NotFoundError("Lead not found: not-found");
        }
        return Promise.resolve([
          {
            id: "act-1",
            leadId: id,
            action: "CONVERTED",
            detail: null,
            createdAt: new Date().toISOString(),
          },
        ]);
      }),
    })),
  };
});

// ---------------------------------------------------------------------------
// Suite
// ---------------------------------------------------------------------------

describe("Contract: GET /api/v1/leads/:id/activities", () => {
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
  // 401 Unauthorized
  // -------------------------------------------------------------------------

  describe("401 Unauthorized", () => {
    it("returns 401 when Authorization header is absent", async () => {
      const res = await supertest(app).get("/api/v1/leads/lead-001/activities");

      expect(res.status).toBe(401);
      expect(res.body).toMatchObject({
        error: expect.any(String),
        message: expect.any(String),
      });
    });

    it("returns 401 when token is invalid", async () => {
      const res = await supertest(app)
        .get("/api/v1/leads/lead-001/activities")
        .set("Authorization", "Bearer bad-token");

      expect(res.status).toBe(401);
    });
  });

  // -------------------------------------------------------------------------
  // 404 Not Found
  // -------------------------------------------------------------------------

  describe("404 Not Found", () => {
    it("returns 404 when the lead does not exist", async () => {
      const res = await supertest(app)
        .get("/api/v1/leads/not-found/activities")
        .set(authHeader(makeToken()));

      expect(res.status).toBe(404);
      expect(res.body).toMatchObject({
        error: expect.any(String),
        message: expect.any(String),
      });
    });
  });

  // -------------------------------------------------------------------------
  // 200 OK — activity log (FR-019)
  // -------------------------------------------------------------------------

  describe("200 OK — activity log readable (FR-019)", () => {
    it("returns 200 with an activities array wrapper", async () => {
      const res = await supertest(app)
        .get("/api/v1/leads/lead-001/activities")
        .set(authHeader(makeToken()));

      expect(res.status).toBe(200);
      expect(res.body).toHaveProperty("activities");
      expect(Array.isArray(res.body.activities)).toBe(true);
    });

    it("each activity entry has id, leadId, action, and createdAt fields", async () => {
      const res = await supertest(app)
        .get("/api/v1/leads/lead-001/activities")
        .set(authHeader(makeToken()));

      expect(res.status).toBe(200);
      expect(res.body.activities.length).toBeGreaterThan(0);

      const activity = res.body.activities[0] as Record<string, unknown>;
      expect(activity).toHaveProperty("id");
      expect(activity).toHaveProperty("leadId");
      expect(activity).toHaveProperty("action");
      expect(activity).toHaveProperty("createdAt");
    });
  });
});
