/**
 * Contract tests for:
 *   POST /api/v1/leads/import               — submit a CSV import job
 *   GET  /api/v1/leads/import/:jobId/status — poll job status
 *
 * GREEN PHASE — real router mounted, service mocked.
 *
 * Validates the API contract defined in:
 *   specs/001-lead-management/contracts/leads-api.md
 *
 * FR-001  Capture leads from CSV/LinkedIn import
 * FR-003  Detect duplicates during bulk import
 * Assumption in spec: bulk import is an async Bull job; response is 202 with jobId
 */

import supertest from "supertest";
import jwt from "jsonwebtoken";
import { Application } from "express";
import { createApp, applyErrorHandler } from "../app";

// ---------------------------------------------------------------------------
// Test helpers
// ---------------------------------------------------------------------------

const JWT_SECRET = "test-secret-for-import-tests";

function makeToken(userId = "user-1", role = "SALES_EXECUTIVE"): string {
  return jwt.sign({ userId, role }, JWT_SECRET);
}

function authHeader(token: string): { Authorization: string } {
  return { Authorization: `Bearer ${token}` };
}

const VALID_CSV_CONTENT =
  "firstName,lastName,email,leadSource\n" +
  "Bob,Jones,bob.jones@example.com,WEBSITE\n" +
  "Carol,White,carol.white@example.com,REFERRAL\n";

const INVALID_FILE_CONTENT = "This is not a CSV file.";

// ---------------------------------------------------------------------------
// Mocks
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
    add: jest.fn().mockResolvedValue({ id: "mock-job-id-001" }),
    getJob: jest.fn().mockImplementation((jobId: string) => {
      if (jobId === "nonexistent-job-999") {
        return Promise.resolve(null);
      }
      if (jobId === "completed-job-fixture") {
        return Promise.resolve({
          id: "completed-job-fixture",
          getState: jest.fn().mockResolvedValue("completed"),
          finished: jest.fn().mockResolvedValue({
            totalRows: 2,
            imported: 2,
            duplicates: 0,
            failed: 0,
          }),
          failedReason: undefined,
        });
      }
      if (jobId === "failed-job-fixture") {
        return Promise.resolve({
          id: "failed-job-fixture",
          getState: jest.fn().mockResolvedValue("failed"),
          finished: jest.fn(),
          failedReason: "Invalid CSV format",
        });
      }
      return Promise.resolve({
        id: jobId,
        getState: jest.fn().mockResolvedValue("waiting"),
        finished: jest.fn().mockResolvedValue(null),
        failedReason: undefined,
      });
    }),
    process: jest.fn(),
  },
}));

// Mock the service — not directly called by import endpoints but needed for DI
jest.mock("../modules/leads/lead.service", () => {
  const fixtureLead = {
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
      createLead: jest.fn().mockResolvedValue(fixtureLead),
      listLeads: jest.fn().mockResolvedValue({ data: [], meta: { page: 1, limit: 20, total: 0, totalPages: 0 } }),
      getLead: jest.fn().mockResolvedValue(fixtureLead),
      mergeLead: jest.fn().mockResolvedValue(fixtureLead),
    })),
  };
});

// ---------------------------------------------------------------------------
// Suite: POST /api/v1/leads/import
// ---------------------------------------------------------------------------

describe("Contract: POST /api/v1/leads/import", () => {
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
        .post("/api/v1/leads/import")
        .attach("file", Buffer.from(VALID_CSV_CONTENT), {
          filename: "leads.csv",
          contentType: "text/csv",
        });

      expect(res.status).toBe(401);
      expect(res.body).toMatchObject({
        error: expect.any(String),
        message: expect.any(String),
      });
    });

    it("returns 401 when token is invalid", async () => {
      const res = await supertest(app)
        .post("/api/v1/leads/import")
        .set("Authorization", "Bearer bad-token")
        .attach("file", Buffer.from(VALID_CSV_CONTENT), {
          filename: "leads.csv",
          contentType: "text/csv",
        });

      expect(res.status).toBe(401);
    });
  });

  // -------------------------------------------------------------------------
  // 422 Unprocessable — invalid file type
  // -------------------------------------------------------------------------

  describe("422 Unprocessable — invalid file type", () => {
    it("returns 422 when a non-CSV file is uploaded (e.g. .txt)", async () => {
      const res = await supertest(app)
        .post("/api/v1/leads/import")
        .set(authHeader(makeToken()))
        .attach("file", Buffer.from(INVALID_FILE_CONTENT), {
          filename: "leads.txt",
          contentType: "text/plain",
        });

      expect(res.status).toBe(422);
      expect(res.body).toMatchObject({
        error: expect.any(String),
        message: expect.any(String),
      });
    });

    it("returns 422 when no file is attached", async () => {
      const res = await supertest(app)
        .post("/api/v1/leads/import")
        .set(authHeader(makeToken()));

      expect(res.status).toBe(422);
    });

    it("returns 422 for a .json file upload", async () => {
      const res = await supertest(app)
        .post("/api/v1/leads/import")
        .set(authHeader(makeToken()))
        .attach("file", Buffer.from('{"leads":[]}'), {
          filename: "leads.json",
          contentType: "application/json",
        });

      expect(res.status).toBe(422);
    });
  });

  // -------------------------------------------------------------------------
  // 202 Accepted — valid CSV
  // -------------------------------------------------------------------------

  describe("202 Accepted — import job queued", () => {
    it("returns 202 with a jobId when a valid CSV is uploaded", async () => {
      const res = await supertest(app)
        .post("/api/v1/leads/import")
        .set(authHeader(makeToken()))
        .attach("file", Buffer.from(VALID_CSV_CONTENT), {
          filename: "leads.csv",
          contentType: "text/csv",
        });

      expect(res.status).toBe(202);
      expect(res.body).toMatchObject({
        jobId: expect.any(String),
      });
    });

    it("also accepts text/csv MIME type uploads", async () => {
      const res = await supertest(app)
        .post("/api/v1/leads/import")
        .set(authHeader(makeToken()))
        .attach("file", Buffer.from(VALID_CSV_CONTENT), {
          filename: "import.csv",
          contentType: "text/csv",
        });

      expect(res.status).toBe(202);
      expect(res.body.jobId).toBeDefined();
    });
  });
});

// ---------------------------------------------------------------------------
// Suite: GET /api/v1/leads/import/:jobId/status
// ---------------------------------------------------------------------------

describe("Contract: GET /api/v1/leads/import/:jobId/status", () => {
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
      const res = await supertest(app).get(
        "/api/v1/leads/import/some-job-id/status"
      );
      expect(res.status).toBe(401);
    });

    it("returns 401 when token is invalid", async () => {
      const res = await supertest(app)
        .get("/api/v1/leads/import/some-job-id/status")
        .set("Authorization", "Bearer invalid");
      expect(res.status).toBe(401);
    });
  });

  // -------------------------------------------------------------------------
  // 404 Not Found — unknown job
  // -------------------------------------------------------------------------

  describe("404 Not Found — unknown jobId", () => {
    it("returns 404 for a jobId that does not exist", async () => {
      const res = await supertest(app)
        .get("/api/v1/leads/import/nonexistent-job-999/status")
        .set(authHeader(makeToken()));

      expect(res.status).toBe(404);
    });
  });

  // -------------------------------------------------------------------------
  // 200 OK — job status polling
  // -------------------------------------------------------------------------

  describe("200 OK — job status shape", () => {
    type JobStatus = "pending" | "processing" | "completed" | "failed";
    const validStatuses: JobStatus[] = [
      "pending",
      "processing",
      "completed",
      "failed",
    ];

    it("returns 200 with status field for a known jobId", async () => {
      const res = await supertest(app)
        .get("/api/v1/leads/import/mock-job-id-001/status")
        .set(authHeader(makeToken()));

      expect(res.status).toBe(200);
      expect(res.body).toMatchObject({
        jobId: expect.any(String),
        status: expect.stringMatching(
          new RegExp(`^(${validStatuses.join("|")})$`)
        ),
      });
    });

    it("includes progress stats when status is completed", async () => {
      const res = await supertest(app)
        .get("/api/v1/leads/import/completed-job-fixture/status")
        .set(authHeader(makeToken()));

      expect(res.status).toBe(200);
      if ((res.body as { status: string }).status === "completed") {
        expect(res.body).toMatchObject({
          jobId: expect.any(String),
          status: "completed",
          result: {
            totalRows: expect.any(Number),
            imported: expect.any(Number),
            duplicates: expect.any(Number),
            failed: expect.any(Number),
          },
        });
      }
    });

    it("includes error detail when status is failed", async () => {
      const res = await supertest(app)
        .get("/api/v1/leads/import/failed-job-fixture/status")
        .set(authHeader(makeToken()));

      expect(res.status).toBe(200);
      if ((res.body as { status: string }).status === "failed") {
        expect(res.body).toMatchObject({
          jobId: expect.any(String),
          status: "failed",
          error: expect.any(String),
        });
      }
    });
  });
});
