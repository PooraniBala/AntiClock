/**
 * Unit tests for LeadController catch-block paths not reachable via contract tests:
 *   line 61  — getLeads: service.listLeads throws unexpectedly
 *   line 134 — importLeads: leadImportQueue.add throws unexpectedly
 *   line 167 — getImportStatus: leadImportQueue.getJob throws unexpectedly
 */

jest.mock("../../db/knex", () => ({ __esModule: true, default: jest.fn(() => ({})) }));
jest.mock("../../config/queues", () => ({
  leadScoringQueue: { add: jest.fn(), getJob: jest.fn() },
  leadImportQueue: {
    add: jest.fn(),
    getJob: jest.fn(),
    process: jest.fn(),
  },
}));

import { Request, Response } from "express";
import { LeadController } from "../../modules/leads/lead.controller";
import type { LeadService } from "../../modules/leads/lead.service";

// Re-require so the mock is in place
const { leadImportQueue } = jest.requireMock("../../config/queues") as {
  leadImportQueue: { add: jest.Mock; getJob: jest.Mock };
};

function makeNext(): jest.Mock { return jest.fn(); }
function makeRes(): Response {
  return { status: jest.fn().mockReturnThis(), json: jest.fn() } as unknown as Response;
}

function makeService(overrides: Partial<LeadService> = {}): LeadService {
  return {
    createLead: jest.fn(),
    listLeads: jest.fn(),
    getLead: jest.fn(),
    mergeLead: jest.fn(),
    patchLead: jest.fn(),
    getKanbanBoard: jest.fn(),
    convertLead: jest.fn(),
    getLeadActivities: jest.fn(),
    ...overrides,
  } as unknown as LeadService;
}

beforeEach(() => jest.clearAllMocks());

describe("LeadController — catch-block coverage", () => {
  describe("getLeads — line 61 (service throws)", () => {
    it("calls next(err) when listLeads throws", async () => {
      const err = new Error("DB connection lost");
      const service = makeService({ listLeads: jest.fn().mockRejectedValue(err) });
      const controller = new LeadController(service);
      const next = makeNext();
      const req = { query: {} } as unknown as Request;
      await controller.getLeads(req, makeRes(), next);
      expect(next).toHaveBeenCalledWith(err);
    });
  });

  describe("importLeads — line 134 (queue.add throws)", () => {
    it("calls next(err) when leadImportQueue.add throws", async () => {
      const queueErr = new Error("Redis unavailable");
      leadImportQueue.add.mockRejectedValue(queueErr);
      const controller = new LeadController(makeService());
      const next = makeNext();
      const req = {
        file: {
          mimetype: "text/csv",
          originalname: "leads.csv",
          buffer: Buffer.from("firstName,lastName\n"),
        },
        user: { userId: "user-1" },
      } as unknown as Request;
      await controller.importLeads(req, makeRes(), next);
      expect(next).toHaveBeenCalledWith(queueErr);
    });
  });

  describe("importLeads — line 118 (originalname is undefined)", () => {
    it("treats file without originalname as non-CSV and returns 422", async () => {
      leadImportQueue.add.mockResolvedValue({ id: "j1" });
      const controller = new LeadController(makeService());
      const next = makeNext();
      // mimetype is not csv and originalname is undefined → isCsv=false → UnprocessableError
      const req = {
        file: { mimetype: "application/octet-stream", originalname: undefined, buffer: Buffer.from("") },
        user: { userId: "user-1" },
      } as unknown as Request;
      await controller.importLeads(req, makeRes(), next);
      expect(next).toHaveBeenCalledWith(expect.objectContaining({ statusCode: 422 }));
    });
  });

  describe("getImportStatus — line 158 (unknown Bull state → default pending)", () => {
    it("maps an unrecognised Bull state to pending", async () => {
      leadImportQueue.getJob.mockResolvedValue({
        getState: jest.fn().mockResolvedValue("stalled"),
        finished: jest.fn(),
        failedReason: null,
      });
      const controller = new LeadController(makeService());
      const res = makeRes();
      await controller.getImportStatus(
        { params: { jobId: "j-stalled" } } as unknown as Request,
        res,
        makeNext()
      );
      expect(res.json).toHaveBeenCalledWith(expect.objectContaining({ status: "pending" }));
    });
  });

  describe("getImportStatus — line 167 (getJob throws)", () => {
    it("calls next(err) when leadImportQueue.getJob throws", async () => {
      const queueErr = new Error("Redis timeout");
      leadImportQueue.getJob.mockRejectedValue(queueErr);
      const controller = new LeadController(makeService());
      const next = makeNext();
      const req = { params: { jobId: "job-999" } } as unknown as Request;
      await controller.getImportStatus(req, makeRes(), next);
      expect(next).toHaveBeenCalledWith(queueErr);
    });
  });

  describe("getKanbanBoard — catch block", () => {
    it("calls next(err) when getKanbanBoard throws", async () => {
      const err = new Error("DB error");
      const service = makeService({
        getKanbanBoard: jest.fn().mockRejectedValue(err),
      });
      const controller = new LeadController(service);
      const next = makeNext();
      const req = { query: {} } as unknown as Request;
      await controller.getKanbanBoard(req, makeRes(), next);
      expect(next).toHaveBeenCalledWith(err);
    });
  });

  describe("convertLead — catch block", () => {
    it("calls next(err) when convertLead throws", async () => {
      const err = new Error("service error");
      const service = makeService({ convertLead: jest.fn().mockRejectedValue(err) });
      const controller = new LeadController(service);
      const next = makeNext();
      const req = { params: { id: "lead-1" }, body: {} } as unknown as Request;
      await controller.convertLead(req, makeRes(), next);
      expect(next).toHaveBeenCalledWith(err);
    });

    it("falls back to empty object when req.body is undefined", async () => {
      const convertedLead = { id: "lead-1", converted: true };
      const service = makeService({ convertLead: jest.fn().mockResolvedValue(convertedLead) });
      const controller = new LeadController(service);
      const res = makeRes();
      const req = { params: { id: "lead-1" }, body: undefined } as unknown as Request;
      await controller.convertLead(req, res, makeNext());
      expect(service.convertLead).toHaveBeenCalledWith("lead-1", {});
      expect(res.json).toHaveBeenCalledWith(convertedLead);
    });
  });

  describe("getLeadActivities — catch block", () => {
    it("calls next(err) when getLeadActivities throws", async () => {
      const err = new Error("service error");
      const service = makeService({ getLeadActivities: jest.fn().mockRejectedValue(err) });
      const controller = new LeadController(service);
      const next = makeNext();
      const req = { params: { id: "lead-1" } } as unknown as Request;
      await controller.getLeadActivities(req, makeRes(), next);
      expect(next).toHaveBeenCalledWith(err);
    });
  });

  describe("patchLead — catch block", () => {
    it("calls next(err) when patchLead throws an unexpected error", async () => {
      const err = new Error("DB error");
      const service = makeService({
        patchLead: jest.fn().mockRejectedValue(err),
      });
      const controller = new LeadController(service);
      const next = makeNext();
      const req = {
        params: { id: "lead-1" },
        body: { firstName: "Bob" },
      } as unknown as Request;
      await controller.patchLead(req, makeRes(), next);
      expect(next).toHaveBeenCalledWith(err);
    });

    it("calls next(UnprocessableError) for invalid body", async () => {
      const controller = new LeadController(makeService());
      const next = makeNext();
      const req = {
        params: { id: "lead-1" },
        body: { email: "not-an-email" },
      } as unknown as Request;
      await controller.patchLead(req, makeRes(), next);
      expect(next).toHaveBeenCalledWith(
        expect.objectContaining({ statusCode: 422 })
      );
    });
  });
});
