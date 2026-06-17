/**
 * Contract tests for POST /api/v1/leads
 *
 * GREEN PHASE — real router mounted, service mocked.
 *
 * Validates the API contract defined in:
 *   specs/001-lead-management/contracts/leads-api.md
 *
 * FR-001  Capture leads from multiple sources
 * FR-003  Detect duplicate leads by email
 * FR-006  Record the lead source on every Lead record
 */

import supertest from "supertest";
import jwt from "jsonwebtoken";
import { Application } from "express";
import { createApp, applyErrorHandler } from "../app";
import { LeadSource, QualificationStage, LeadStatus } from "../types/lead.types";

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

const validCreateBody = {
  firstName: "Alice",
  lastName: "Smith",
  email: "alice.smith@example.com",
  leadSource: LeadSource.WEBSITE,
};

// ---------------------------------------------------------------------------
// Module-level mock setup
// IMPORTANT: jest.mock factories are hoisted before const declarations.
// No module-scope variables may be referenced inside jest.mock factories.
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

// Service mock — all logic inlined to avoid hoisting issues
jest.mock("../modules/leads/lead.service", () => {
  // Use the real ConflictError so the errorHandler recognizes it
  const { ConflictError } = jest.requireActual<typeof import("../middleware/errorHandler")>("../middleware/errorHandler");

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
      createLead: jest.fn().mockImplementation((input: {
        email: string;
        firstName: string;
        lastName: string;
        leadSource: string;
        phone?: string;
        companyName?: string;
        jobTitle?: string;
        utmParams?: Record<string, string>;
      }) => {
        if (input.email === "duplicate@example.com") {
          return Promise.reject(new ConflictError("Lead with this email already exists"));
        }
        return Promise.resolve({
          ...baseLead,
          email: input.email,
          firstName: input.firstName,
          lastName: input.lastName,
          leadSource: input.leadSource,
          phone: input.phone ?? null,
          companyName: input.companyName ?? null,
          jobTitle: input.jobTitle,
          utmParams: input.utmParams,
        });
      }),
      listLeads: jest.fn().mockResolvedValue({ data: [], meta: { page: 1, limit: 20, total: 0, totalPages: 0 } }),
      getLead: jest.fn().mockResolvedValue(baseLead),
      mergeLead: jest.fn().mockResolvedValue(baseLead),
    })),
  };
});

// ---------------------------------------------------------------------------
// Suite
// ---------------------------------------------------------------------------

describe("Contract: POST /api/v1/leads", () => {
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
  // 401 Unauthorized — missing / invalid token
  // -------------------------------------------------------------------------

  describe("401 Unauthorized", () => {
    it("returns 401 when Authorization header is absent", async () => {
      const res = await supertest(app)
        .post("/api/v1/leads")
        .send(validCreateBody);

      expect(res.status).toBe(401);
      expect(res.body).toMatchObject({
        error: expect.any(String),
        message: expect.any(String),
      });
    });

    it("returns 401 when token is malformed", async () => {
      const res = await supertest(app)
        .post("/api/v1/leads")
        .set("Authorization", "Bearer not-a-real-token")
        .send(validCreateBody);

      expect(res.status).toBe(401);
    });

    it("returns 401 when token is signed with wrong secret", async () => {
      const badToken = jwt.sign({ userId: "u1", role: "SALES_EXECUTIVE" }, "wrong-secret");
      const res = await supertest(app)
        .post("/api/v1/leads")
        .set(authHeader(badToken))
        .send(validCreateBody);

      expect(res.status).toBe(401);
    });
  });

  // -------------------------------------------------------------------------
  // 422 Unprocessable — missing required fields
  // -------------------------------------------------------------------------

  describe("422 Unprocessable — validation errors", () => {
    it("returns 422 when firstName is missing", async () => {
      const { firstName: _omit, ...bodyWithout } = validCreateBody;
      const res = await supertest(app)
        .post("/api/v1/leads")
        .set(authHeader(makeToken()))
        .send(bodyWithout);

      expect(res.status).toBe(422);
      expect(res.body).toMatchObject({
        error: expect.any(String),
        message: expect.any(String),
      });
    });

    it("returns 422 when lastName is missing", async () => {
      const { lastName: _omit, ...bodyWithout } = validCreateBody;
      const res = await supertest(app)
        .post("/api/v1/leads")
        .set(authHeader(makeToken()))
        .send(bodyWithout);

      expect(res.status).toBe(422);
    });

    it("returns 422 when email is missing", async () => {
      const { email: _omit, ...bodyWithout } = validCreateBody;
      const res = await supertest(app)
        .post("/api/v1/leads")
        .set(authHeader(makeToken()))
        .send(bodyWithout);

      expect(res.status).toBe(422);
    });

    it("returns 422 when leadSource is missing", async () => {
      const { leadSource: _omit, ...bodyWithout } = validCreateBody;
      const res = await supertest(app)
        .post("/api/v1/leads")
        .set(authHeader(makeToken()))
        .send(bodyWithout);

      expect(res.status).toBe(422);
    });

    it("returns 422 when email format is invalid", async () => {
      const res = await supertest(app)
        .post("/api/v1/leads")
        .set(authHeader(makeToken()))
        .send({ ...validCreateBody, email: "not-an-email" });

      expect(res.status).toBe(422);
    });

    it("returns 422 when leadSource is not a valid enum value", async () => {
      const res = await supertest(app)
        .post("/api/v1/leads")
        .set(authHeader(makeToken()))
        .send({ ...validCreateBody, leadSource: "INVALID_SOURCE" });

      expect(res.status).toBe(422);
    });
  });

  // -------------------------------------------------------------------------
  // 201 Created — success path
  // -------------------------------------------------------------------------

  describe("201 Created", () => {
    it("returns 201 with correct response shape for minimal valid body", async () => {
      const res = await supertest(app)
        .post("/api/v1/leads")
        .set(authHeader(makeToken()))
        .send(validCreateBody);

      expect(res.status).toBe(201);
      expect(res.body).toMatchObject({
        id: expect.any(String),
        firstName: "Alice",
        lastName: "Smith",
        email: "alice.smith@example.com",
        leadSource: LeadSource.WEBSITE,
        qualificationStage: QualificationStage.NEW,
        leadScore: 0,
        status: expect.stringMatching(
          new RegExp(`^(${Object.values(LeadStatus).join("|")})$`)
        ),
        createdAt: expect.any(String),
        updatedAt: expect.any(String),
      });
    });

    it("returns 201 with optional fields captured when provided", async () => {
      const body = {
        ...validCreateBody,
        email: "alice.optional@example.com",
        phone: "+919876543210",
        companyName: "Acme Corp",
        jobTitle: "CTO",
        utmParams: {
          utm_source: "google",
          utm_medium: "cpc",
          utm_campaign: "spring-sale",
        },
      };

      const res = await supertest(app)
        .post("/api/v1/leads")
        .set(authHeader(makeToken()))
        .send(body);

      expect(res.status).toBe(201);
      expect(res.body).toMatchObject({
        phone: "+919876543210",
        companyName: "Acme Corp",
        jobTitle: "CTO",
        utmParams: {
          utm_source: "google",
          utm_medium: "cpc",
          utm_campaign: "spring-sale",
        },
      });
    });

    it("sets qualificationStage to NEW and leadScore to 0 by default", async () => {
      const body = { ...validCreateBody, email: "defaults@example.com" };
      const res = await supertest(app)
        .post("/api/v1/leads")
        .set(authHeader(makeToken()))
        .send(body);

      expect(res.status).toBe(201);
      expect(res.body.qualificationStage).toBe(QualificationStage.NEW);
      expect(res.body.leadScore).toBe(0);
    });

    it("records the leadSource field on the created lead (FR-006)", async () => {
      const sources: LeadSource[] = [
        LeadSource.REFERRAL,
        LeadSource.COLD_OUTREACH,
        LeadSource.SOCIAL_MEDIA,
        LeadSource.EVENT,
        LeadSource.PAID_AD,
        LeadSource.PARTNER,
        LeadSource.OTHER,
      ];

      for (const source of sources) {
        const body = {
          ...validCreateBody,
          email: `source-${source.toLowerCase()}@example.com`,
          leadSource: source,
        };
        const res = await supertest(app)
          .post("/api/v1/leads")
          .set(authHeader(makeToken()))
          .send(body);

        expect(res.status).toBe(201);
        expect(res.body.leadSource).toBe(source);
      }
    });
  });

  // -------------------------------------------------------------------------
  // 409 Conflict — duplicate email detection (FR-003, FR-004)
  // -------------------------------------------------------------------------

  describe("409 Conflict — duplicate email detection", () => {
    it("returns 409 when a lead with the same email already exists", async () => {
      const body = { ...validCreateBody, email: "duplicate@example.com" };

      // First create — mock throws ConflictError for this email
      await supertest(app)
        .post("/api/v1/leads")
        .set(authHeader(makeToken()))
        .send(body);

      // Second create with same email — must return 409
      const res = await supertest(app)
        .post("/api/v1/leads")
        .set(authHeader(makeToken()))
        .send(body);

      expect(res.status).toBe(409);
      expect(res.body).toMatchObject({
        error: expect.any(String),
        message: expect.any(String),
      });
    });
  });
});
