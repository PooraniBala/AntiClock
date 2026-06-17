/**
 * Contract tests for PATCH /api/v1/leads/:id
 *
 * RED PHASE — route does not exist yet (WU-009).
 * All tests are expected to FAIL until the route is implemented.
 *
 * FR-009  Score recalculated on update
 * FR-010  qualificationStage updated automatically
 * FR-011  BANT fields persisted and contribute to score
 * FR-013  Stage change logged in activity history
 */

import supertest from "supertest";
import jwt from "jsonwebtoken";
import { Application } from "express";
import { createApp, applyErrorHandler } from "../app";
import { QualificationStage } from "../types/lead.types";

// ---------------------------------------------------------------------------
// Module-level mocks (hoisted — no module-scope var references inside factories)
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

jest.mock(
  "../modules/leads/lead.service",
  () => {
    const { NotFoundError, UnprocessableError } =
      jest.requireActual<typeof import("../middleware/errorHandler")>(
        "../middleware/errorHandler"
      );

    const baseLead = {
      id: "lead-fixture-001",
      firstName: "Alice",
      lastName: "Smith",
      email: "alice.smith@example.com",
      phone: null,
      companyName: null,
      jobTitle: null,
      leadSource: "WEBSITE",
      qualificationStage: "NEW",
      leadScore: 0,
      bant: {},
      status: "ACTIVE",
      converted: false,
      createdAt: new Date("2026-01-01").toISOString(),
      updatedAt: new Date("2026-01-01").toISOString(),
    };

    return {
      LeadService: jest.fn().mockImplementation(() => ({
        createLead: jest.fn().mockResolvedValue(baseLead),
        listLeads: jest.fn().mockResolvedValue({
          data: [],
          meta: { page: 1, limit: 20, total: 0, totalPages: 0 },
        }),
        getLead: jest.fn().mockImplementation((id: string) => {
          if (id === "nonexistent-lead") {
            return Promise.reject(new NotFoundError("Lead not found"));
          }
          return Promise.resolve(baseLead);
        }),
        patchLead: jest.fn().mockImplementation(
          (id: string, input: Record<string, unknown>) => {
            if (id === "nonexistent-lead") {
              return Promise.reject(new NotFoundError("Lead not found"));
            }
            if (
              input.email !== undefined &&
              typeof input.email === "string" &&
              !input.email.includes("@")
            ) {
              return Promise.reject(
                new UnprocessableError("Invalid email format")
              );
            }
            if (
              input.qualificationStage !== undefined &&
              !["NEW", "MQL", "SQL", "UNQUALIFIED", "CONVERTED"].includes(
                input.qualificationStage as string
              )
            ) {
              return Promise.reject(
                new UnprocessableError("Invalid qualificationStage")
              );
            }
            return Promise.resolve({
              ...baseLead,
              ...input,
              id,
              updatedAt: new Date().toISOString(),
            });
          }
        ),
        mergeLead: jest.fn().mockResolvedValue(baseLead),
      })),
    };
  },
  { virtual: false }
);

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

describe("PATCH /api/v1/leads/:id", () => {
  let app: Application;

  beforeAll(() => {
    app = createApp();
    applyErrorHandler(app);
  });

  // -----------------------------------------------------------------------
  // Authentication
  // -----------------------------------------------------------------------

  it("returns 401 when no Authorization header is provided", async () => {
    const res = await supertest(app).patch("/api/v1/leads/lead-fixture-001").send({ firstName: "Bob" });
    expect(res.status).toBe(401);
  });

  it("returns 401 when an invalid token is provided", async () => {
    const res = await supertest(app)
      .patch("/api/v1/leads/lead-fixture-001")
      .set("Authorization", "Bearer invalid.token.here")
      .send({ firstName: "Bob" });
    expect(res.status).toBe(401);
  });

  // -----------------------------------------------------------------------
  // Not Found
  // -----------------------------------------------------------------------

  it("returns 404 when patching a non-existent lead", async () => {
    const token = makeToken();
    const res = await supertest(app)
      .patch("/api/v1/leads/nonexistent-lead")
      .set(authHeader(token))
      .send({ firstName: "Bob" });
    expect(res.status).toBe(404);
  });

  // -----------------------------------------------------------------------
  // Validation
  // -----------------------------------------------------------------------

  it("returns 422 for invalid email format in patch body", async () => {
    const token = makeToken();
    const res = await supertest(app)
      .patch("/api/v1/leads/lead-fixture-001")
      .set(authHeader(token))
      .send({ email: "not-an-email" });
    expect(res.status).toBe(422);
  });

  it("returns 422 for invalid qualificationStage value", async () => {
    const token = makeToken();
    const res = await supertest(app)
      .patch("/api/v1/leads/lead-fixture-001")
      .set(authHeader(token))
      .send({ qualificationStage: "INVALID_STAGE" });
    expect(res.status).toBe(422);
  });

  // -----------------------------------------------------------------------
  // Success cases
  // -----------------------------------------------------------------------

  it("returns 200 with updated lead when firstName is patched", async () => {
    const token = makeToken();
    const res = await supertest(app)
      .patch("/api/v1/leads/lead-fixture-001")
      .set(authHeader(token))
      .send({ firstName: "Bob" });

    expect(res.status).toBe(200);
    expect(res.body).toHaveProperty("id");
    expect(res.body.firstName).toBe("Bob");
  });

  it("returns 200 and includes bant.budget in response when BANT budget is patched", async () => {
    const token = makeToken();
    const res = await supertest(app)
      .patch("/api/v1/leads/lead-fixture-001")
      .set(authHeader(token))
      .send({ bant: { budget: "$50,000" } });

    expect(res.status).toBe(200);
    expect(res.body.bant).toBeDefined();
    expect(res.body.bant.budget).toBe("$50,000");
  });

  it("returns 200 when qualificationStage is changed", async () => {
    const token = makeToken();
    const res = await supertest(app)
      .patch("/api/v1/leads/lead-fixture-001")
      .set(authHeader(token))
      .send({ qualificationStage: QualificationStage.MQL });

    expect(res.status).toBe(200);
    expect(res.body.qualificationStage).toBe(QualificationStage.MQL);
  });

  it("returns 200 with updated leadScore when leadScore is patched", async () => {
    const token = makeToken();
    const res = await supertest(app)
      .patch("/api/v1/leads/lead-fixture-001")
      .set(authHeader(token))
      .send({ leadScore: 75 });

    expect(res.status).toBe(200);
    expect(res.body.leadScore).toBe(75);
  });
});
