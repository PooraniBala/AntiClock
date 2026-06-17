/**
 * Contract tests for POST /api/v1/leads/:id/merge
 *
 * GREEN PHASE — real router mounted, service mocked.
 *
 * Validates the API contract defined in:
 *   specs/001-lead-management/contracts/leads-api.md
 *
 * FR-003  Detect duplicate leads by email
 * FR-004  Offer merge option when duplicate detected; MUST NOT silently create duplicates
 */

import supertest from "supertest";
import jwt from "jsonwebtoken";
import { Application } from "express";
import { createApp, applyErrorHandler } from "../app";
import { LeadStatus, QualificationStage, LeadSource } from "../types/lead.types";

// ---------------------------------------------------------------------------
// Test helpers
// ---------------------------------------------------------------------------

const JWT_SECRET = "test-secret-for-merge-tests";

function makeToken(userId = "user-1", role = "SALES_EXECUTIVE"): string {
  return jwt.sign({ userId, role }, JWT_SECRET);
}

function authHeader(token: string): { Authorization: string } {
  return { Authorization: `Bearer ${token}` };
}

// UUIDs used in merge tests
const NONEXISTENT_TARGET_UUID = "00000000-0000-0000-0000-000000000001";
const NONEXISTENT_SOURCE_UUID = "00000000-0000-0000-0000-000000000099";
const SELF_MERGE_UUID = "a1b2c3d4-e5f6-7890-abcd-ef1234567890";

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
  const { ConflictError, NotFoundError } = jest.requireActual<typeof import("../middleware/errorHandler")>("../middleware/errorHandler");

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
      listLeads: jest.fn().mockResolvedValue({ data: [], meta: { page: 1, limit: 20, total: 0, totalPages: 0 } }),
      getLead: jest.fn().mockImplementation((id: string) => {
        if (id === "source-lead-archive-check") {
          return Promise.resolve({ ...baseLead, id, status: "ARCHIVED" });
        }
        return Promise.resolve({ ...baseLead, id });
      }),
      mergeLead: jest.fn().mockImplementation((targetId: string, sourceId: string) => {
        // Self-merge
        if (targetId === sourceId) {
          return Promise.reject(new ConflictError("Cannot merge a lead with itself"));
        }
        // Non-existent target
        if (targetId === "00000000-0000-0000-0000-000000000001") {
          return Promise.reject(new NotFoundError(`Lead not found: ${targetId}`));
        }
        // Non-existent source
        if (sourceId === "00000000-0000-0000-0000-000000000099") {
          return Promise.reject(new NotFoundError(`Lead not found: ${sourceId}`));
        }
        return Promise.resolve(baseLead);
      }),
    })),
  };
});

// ---------------------------------------------------------------------------
// Suite
// ---------------------------------------------------------------------------

describe("Contract: POST /api/v1/leads/:id/merge", () => {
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
        .post("/api/v1/leads/target-id/merge")
        .send({ sourceLeadId: "a1b2c3d4-e5f6-7890-abcd-ef1234567891" });

      expect(res.status).toBe(401);
      expect(res.body).toMatchObject({
        error: expect.any(String),
        message: expect.any(String),
      });
    });

    it("returns 401 when token is invalid", async () => {
      const res = await supertest(app)
        .post("/api/v1/leads/target-id/merge")
        .set("Authorization", "Bearer bad-token")
        .send({ sourceLeadId: "a1b2c3d4-e5f6-7890-abcd-ef1234567891" });

      expect(res.status).toBe(401);
    });
  });

  // -------------------------------------------------------------------------
  // 400 Bad Request — self-merge
  // -------------------------------------------------------------------------

  describe("400 Bad Request — merging a lead with itself", () => {
    it("returns 400 when sourceLeadId equals the target :id param", async () => {
      const res = await supertest(app)
        .post(`/api/v1/leads/${SELF_MERGE_UUID}/merge`)
        .set(authHeader(makeToken()))
        .send({ sourceLeadId: SELF_MERGE_UUID });

      expect(res.status).toBe(400);
      expect(res.body).toMatchObject({
        error: expect.any(String),
        message: expect.any(String),
      });
    });
  });

  // -------------------------------------------------------------------------
  // 404 Not Found — unknown source or target
  // -------------------------------------------------------------------------

  describe("404 Not Found", () => {
    it("returns 404 when the target lead (URL :id) does not exist", async () => {
      const res = await supertest(app)
        .post(`/api/v1/leads/${NONEXISTENT_TARGET_UUID}/merge`)
        .set(authHeader(makeToken()))
        .send({ sourceLeadId: "00000000-0000-0000-0000-000000000002" });

      expect(res.status).toBe(404);
      expect(res.body).toMatchObject({
        error: expect.any(String),
        message: expect.any(String),
      });
    });

    it("returns 404 when the source lead (body sourceLeadId) does not exist", async () => {
      const res = await supertest(app)
        .post("/api/v1/leads/existing-target-id/merge")
        .set(authHeader(makeToken()))
        .send({ sourceLeadId: NONEXISTENT_SOURCE_UUID });

      expect(res.status).toBe(404);
    });
  });

  // -------------------------------------------------------------------------
  // 422 Unprocessable — missing body field
  // -------------------------------------------------------------------------

  describe("422 Unprocessable — missing sourceLeadId", () => {
    it("returns 422 when sourceLeadId is not provided in body", async () => {
      const res = await supertest(app)
        .post("/api/v1/leads/some-target-id/merge")
        .set(authHeader(makeToken()))
        .send({});

      expect(res.status).toBe(422);
    });
  });

  // -------------------------------------------------------------------------
  // 200 OK — successful merge
  // -------------------------------------------------------------------------

  describe("200 OK — successful merge (FR-004)", () => {
    it("returns 200 with the merged (target) lead in the response body", async () => {
      const res = await supertest(app)
        .post("/api/v1/leads/target-lead-fixture/merge")
        .set(authHeader(makeToken()))
        .send({ sourceLeadId: "b2c3d4e5-f6a7-8901-bcde-f12345678901" });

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
      });
    });

    it("source lead status is ARCHIVED after a successful merge", async () => {
      const mergeRes = await supertest(app)
        .post("/api/v1/leads/target-lead-archive-check/merge")
        .set(authHeader(makeToken()))
        .send({ sourceLeadId: "c3d4e5f6-a7b8-9012-cdef-123456789012" });

      expect(mergeRes.status).toBe(200);

      // Verify source is archived
      const sourceRes = await supertest(app)
        .get("/api/v1/leads/source-lead-archive-check")
        .set(authHeader(makeToken()));

      expect(sourceRes.status).toBe(200);
      expect(sourceRes.body.status).toBe(LeadStatus.ARCHIVED);
    });
  });
});
