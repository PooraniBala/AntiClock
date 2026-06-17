/**
 * Contract tests for:
 *   GET /api/v1/leads        — paginated list
 *   GET /api/v1/leads/:id   — single lead detail
 *
 * GREEN PHASE — real router mounted, service mocked.
 *
 * Validates the API contract defined in:
 *   specs/001-lead-management/contracts/leads-api.md
 *
 * FR-016  Pre-fill fields for conversion form
 */

import supertest from "supertest";
import jwt from "jsonwebtoken";
import { Application } from "express";
import { createApp, applyErrorHandler } from "../app";
import { QualificationStage, LeadSource, LeadStatus } from "../types/lead.types";

// ---------------------------------------------------------------------------
// Test helpers
// ---------------------------------------------------------------------------

const JWT_SECRET = "test-secret-for-read-tests";

function makeToken(userId = "user-1", role = "SALES_EXECUTIVE"): string {
  return jwt.sign({ userId, role }, JWT_SECRET);
}

function authHeader(token: string): { Authorization: string } {
  return { Authorization: `Bearer ${token}` };
}

const NOT_FOUND_ID = "00000000-0000-0000-0000-000000000000";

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
  const { NotFoundError } = jest.requireActual<typeof import("../middleware/errorHandler")>("../middleware/errorHandler");

  const baseLead = {
    id: "lead-fixture-001",
    firstName: "Alice",
    lastName: "Smith",
    email: "alice.smith@example.com",
    leadSource: "WEBSITE",
    qualificationStage: "NEW",
    leadScore: 0,
    bant: {},
    status: "ACTIVE",
    converted: false,
    phone: null,
    companyName: null,
    createdAt: new Date("2026-01-01").toISOString(),
    updatedAt: new Date("2026-01-01").toISOString(),
  };

  return {
    LeadService: jest.fn().mockImplementation(() => ({
      createLead: jest.fn().mockResolvedValue(baseLead),
      listLeads: jest.fn().mockImplementation((filters: { page?: number; limit?: number; qualificationStage?: string }) => {
        const page = filters.page ?? 1;
        const limit = filters.limit ?? 20;
        const items = filters.qualificationStage
          ? [{ ...baseLead, qualificationStage: filters.qualificationStage }]
          : [baseLead];
        return Promise.resolve({
          data: items,
          meta: { page, limit, total: items.length, totalPages: 1 },
        });
      }),
      getLead: jest.fn().mockImplementation((id: string) => {
        if (id === "00000000-0000-0000-0000-000000000000") {
          return Promise.reject(new NotFoundError(`Lead not found: ${id}`));
        }
        return Promise.resolve({ ...baseLead, id });
      }),
      mergeLead: jest.fn().mockResolvedValue(baseLead),
    })),
  };
});

// ---------------------------------------------------------------------------
// Suite
// ---------------------------------------------------------------------------

describe("Contract: GET /api/v1/leads (list)", () => {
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
      const res = await supertest(app).get("/api/v1/leads");
      expect(res.status).toBe(401);
      expect(res.body).toMatchObject({
        error: expect.any(String),
        message: expect.any(String),
      });
    });

    it("returns 401 when token is invalid", async () => {
      const res = await supertest(app)
        .get("/api/v1/leads")
        .set("Authorization", "Bearer garbage-token");
      expect(res.status).toBe(401);
    });
  });

  // -------------------------------------------------------------------------
  // 200 OK — list with pagination
  // -------------------------------------------------------------------------

  describe("200 OK — paginated list", () => {
    it("returns 200 with paginated response shape", async () => {
      const res = await supertest(app)
        .get("/api/v1/leads")
        .set(authHeader(makeToken()));

      expect(res.status).toBe(200);
      expect(res.body).toMatchObject({
        data: expect.any(Array),
        meta: {
          page: expect.any(Number),
          limit: expect.any(Number),
          total: expect.any(Number),
          totalPages: expect.any(Number),
        },
      });
    });

    it("returns page=1 and limit=20 as defaults when no query params", async () => {
      const res = await supertest(app)
        .get("/api/v1/leads")
        .set(authHeader(makeToken()));

      expect(res.status).toBe(200);
      expect(res.body.meta.page).toBe(1);
      expect(res.body.meta.limit).toBe(20);
    });

    it("respects ?page and ?limit query parameters", async () => {
      const res = await supertest(app)
        .get("/api/v1/leads?page=2&limit=10")
        .set(authHeader(makeToken()));

      expect(res.status).toBe(200);
      expect(res.body.meta.page).toBe(2);
      expect(res.body.meta.limit).toBe(10);
    });

    it("each item in data array has the expected Lead fields", async () => {
      const res = await supertest(app)
        .get("/api/v1/leads")
        .set(authHeader(makeToken()));

      expect(res.status).toBe(200);
      const items: unknown[] = res.body.data as unknown[];
      items.forEach((item) => {
        expect(item).toMatchObject({
          id: expect.any(String),
          firstName: expect.any(String),
          lastName: expect.any(String),
          email: expect.any(String),
          leadSource: expect.stringMatching(
            new RegExp(`^(${Object.values(LeadSource).join("|")})$`)
          ),
          qualificationStage: expect.stringMatching(
            new RegExp(`^(${Object.values(QualificationStage).join("|")})$`)
          ),
          leadScore: expect.any(Number),
          status: expect.stringMatching(
            new RegExp(`^(${Object.values(LeadStatus).join("|")})$`)
          ),
          createdAt: expect.any(String),
          updatedAt: expect.any(String),
        });
      });
    });

    it("supports ?qualificationStage filter", async () => {
      const res = await supertest(app)
        .get(`/api/v1/leads?qualificationStage=${QualificationStage.MQL}`)
        .set(authHeader(makeToken()));

      expect(res.status).toBe(200);
      const items: Array<{ qualificationStage: string }> =
        res.body.data as Array<{ qualificationStage: string }>;
      items.forEach((item) => {
        expect(item.qualificationStage).toBe(QualificationStage.MQL);
      });
    });
  });
});

describe("Contract: GET /api/v1/leads/:id (detail)", () => {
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
      const res = await supertest(app).get("/api/v1/leads/some-id");
      expect(res.status).toBe(401);
    });

    it("returns 401 when token is invalid", async () => {
      const res = await supertest(app)
        .get("/api/v1/leads/some-id")
        .set("Authorization", "Bearer invalid");
      expect(res.status).toBe(401);
    });
  });

  // -------------------------------------------------------------------------
  // 404 Not Found
  // -------------------------------------------------------------------------

  describe("404 Not Found", () => {
    it("returns 404 for a lead id that does not exist", async () => {
      const res = await supertest(app)
        .get(`/api/v1/leads/${NOT_FOUND_ID}`)
        .set(authHeader(makeToken()));

      expect(res.status).toBe(404);
      expect(res.body).toMatchObject({
        error: expect.any(String),
        message: expect.any(String),
      });
    });
  });

  // -------------------------------------------------------------------------
  // 200 OK — full lead detail including FR-016 prefill fields
  // -------------------------------------------------------------------------

  describe("200 OK — lead detail", () => {
    it("returns 200 with full lead shape including all FR-016 prefill fields", async () => {
      const knownId = "lead-id-fixture-001";
      const res = await supertest(app)
        .get(`/api/v1/leads/${knownId}`)
        .set(authHeader(makeToken()));

      expect(res.status).toBe(200);
      expect(res.body).toMatchObject({
        id: expect.any(String),
        firstName: expect.any(String),
        lastName: expect.any(String),
        email: expect.any(String),
        leadSource: expect.stringMatching(
          new RegExp(`^(${Object.values(LeadSource).join("|")})$`)
        ),
        qualificationStage: expect.stringMatching(
          new RegExp(`^(${Object.values(QualificationStage).join("|")})$`)
        ),
        leadScore: expect.any(Number),
        status: expect.stringMatching(
          new RegExp(`^(${Object.values(LeadStatus).join("|")})$`)
        ),
        createdAt: expect.any(String),
        updatedAt: expect.any(String),
        converted: expect.any(Boolean),
      });
    });

    it("includes phone and companyName keys in the response (FR-016)", async () => {
      const knownId = "lead-id-with-company-001";
      const res = await supertest(app)
        .get(`/api/v1/leads/${knownId}`)
        .set(authHeader(makeToken()));

      expect(res.status).toBe(200);
      expect(Object.prototype.hasOwnProperty.call(res.body, "phone")).toBe(true);
      expect(Object.prototype.hasOwnProperty.call(res.body, "companyName")).toBe(true);
    });
  });
});
