/**
 * Contract tests for POST /api/v1/leads/:id/convert
 *
 * RED PHASE — route and service method do not exist yet.
 * All tests are expected to FAIL until the route/controller/service are implemented.
 *
 * Validates the API contract for:
 *   FR-015  Convert a lead to an opportunity
 *   FR-016  Link conversion to an opportunity record (opportunityId field)
 *   FR-017  Converted lead cannot be converted again (409 Conflict)
 *   FR-020  Only SQL-qualified leads can be converted (422 if not SQL)
 */

import supertest from "supertest";
import jwt from "jsonwebtoken";
import { Application } from "express";
import { createApp, applyErrorHandler } from "../app";

// ---------------------------------------------------------------------------
// Test helpers
// ---------------------------------------------------------------------------

const JWT_SECRET = "test-secret-for-convert-tests";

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
  const { NotFoundError, ConflictError, UnprocessableError } =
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
      convertLead: jest
        .fn()
        .mockImplementation(
          (id: string, input: { opportunityId?: string }) => {
            if (id === "not-found") {
              throw new NotFoundError("Lead not found: not-found");
            }
            if (id === "already-converted") {
              throw new ConflictError("Lead is already converted");
            }
            if (id === "not-sql") {
              throw new UnprocessableError(
                "Only SQL-qualified leads can be converted"
              );
            }
            return Promise.resolve({
              id,
              firstName: "Jane",
              lastName: "Doe",
              email: "jane@example.com",
              leadSource: "WEBSITE",
              qualificationStage: "SQL",
              leadScore: 65,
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
    })),
  };
});

// ---------------------------------------------------------------------------
// Suite
// ---------------------------------------------------------------------------

describe("Contract: POST /api/v1/leads/:id/convert", () => {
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
      const res = await supertest(app)
        .post("/api/v1/leads/lead-001/convert")
        .send({});

      expect(res.status).toBe(401);
      expect(res.body).toMatchObject({
        error: expect.any(String),
        message: expect.any(String),
      });
    });

    it("returns 401 when token is invalid", async () => {
      const res = await supertest(app)
        .post("/api/v1/leads/lead-001/convert")
        .set("Authorization", "Bearer bad-token")
        .send({});

      expect(res.status).toBe(401);
    });
  });

  // -------------------------------------------------------------------------
  // 404 Not Found
  // -------------------------------------------------------------------------

  describe("404 Not Found", () => {
    it("returns 404 when the lead does not exist", async () => {
      const res = await supertest(app)
        .post("/api/v1/leads/not-found/convert")
        .set(authHeader(makeToken()))
        .send({});

      expect(res.status).toBe(404);
      expect(res.body).toMatchObject({
        error: expect.any(String),
        message: expect.any(String),
      });
    });
  });

  // -------------------------------------------------------------------------
  // 409 Conflict — already converted (FR-017)
  // -------------------------------------------------------------------------

  describe("409 Conflict — lead already converted (FR-017)", () => {
    it("returns 409 when lead is already converted", async () => {
      const res = await supertest(app)
        .post("/api/v1/leads/already-converted/convert")
        .set(authHeader(makeToken()))
        .send({});

      expect(res.status).toBe(409);
      expect(res.body).toMatchObject({
        error: expect.any(String),
        message: "Lead is already converted",
      });
    });
  });

  // -------------------------------------------------------------------------
  // 422 Unprocessable — not SQL-qualified (FR-020)
  // -------------------------------------------------------------------------

  describe("422 Unprocessable — lead is not SQL-qualified (FR-020)", () => {
    it("returns 422 when lead is not SQL-qualified", async () => {
      const res = await supertest(app)
        .post("/api/v1/leads/not-sql/convert")
        .set(authHeader(makeToken()))
        .send({});

      expect(res.status).toBe(422);
      expect(res.body).toMatchObject({
        error: expect.any(String),
        message: "Only SQL-qualified leads can be converted",
      });
    });
  });

  // -------------------------------------------------------------------------
  // 200 OK — successful conversion (FR-015, FR-016)
  // -------------------------------------------------------------------------

  describe("200 OK — successful conversion (FR-015, FR-016)", () => {
    it("returns 200 with converted=true in the response body", async () => {
      const res = await supertest(app)
        .post("/api/v1/leads/lead-001/convert")
        .set(authHeader(makeToken()))
        .send({});

      expect(res.status).toBe(200);
      expect(res.body).toMatchObject({
        id: "lead-001",
        converted: true,
      });
    });

    it("links opportunityId when provided in the request body (FR-016)", async () => {
      const res = await supertest(app)
        .post("/api/v1/leads/lead-001/convert")
        .set(authHeader(makeToken()))
        .send({ opportunityId: "opp-abc-123" });

      expect(res.status).toBe(200);
      expect(res.body).toMatchObject({
        converted: true,
        opportunityId: "opp-abc-123",
      });
    });

    it("includes convertedAt ISO timestamp in the response body", async () => {
      const res = await supertest(app)
        .post("/api/v1/leads/lead-001/convert")
        .set(authHeader(makeToken()))
        .send({});

      expect(res.status).toBe(200);
      expect(res.body).toHaveProperty("convertedAt");
      expect(typeof res.body.convertedAt).toBe("string");
      // Should be a valid ISO date string
      expect(() => new Date(res.body.convertedAt as string).toISOString()).not.toThrow();
    });
  });
});
