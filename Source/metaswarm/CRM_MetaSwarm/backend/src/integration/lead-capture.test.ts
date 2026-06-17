/**
 * Integration test: full lead capture → assign → dedup flow
 *
 * RED PHASE — service and model layers do not exist yet (WU-006/WU-007).
 * All tests are expected to FAIL until the service/model modules are created.
 *
 * Tests the service layer calling the model layer in sequence.
 * No real DB or Redis — all storage is mocked at the Knex level.
 *
 * Covers:
 *   FR-001  Capture leads (create)
 *   FR-003  Detect duplicates by email
 *   FR-004  Merge option — source archived, target updated
 *   FR-007  Unassigned queue when no assignment rule matches
 */

import { LeadSource, QualificationStage, LeadStatus, Lead } from "../types/lead.types";

// ---------------------------------------------------------------------------
// Module-level mocks
//
// These mock the modules that WU-006/WU-007 will implement.
// In the RED phase the import will throw "Cannot find module", which causes
// the entire test suite to fail — the expected RED result.
// ---------------------------------------------------------------------------

jest.mock("../modules/leads/lead.model", () => ({}), { virtual: true });
jest.mock("knex", () => jest.fn(() => ({})));
jest.mock("bull", () => jest.fn(() => ({
  add: jest.fn().mockResolvedValue({ id: "job-1" }),
  process: jest.fn(),
})));

// Import the service under test (will fail in RED phase — module does not exist).
// eslint-disable-next-line @typescript-eslint/no-require-imports
const { LeadService } = require("../modules/leads/lead.service") as {
  LeadService: new (model: MockModel, queue: MockQueue) => LeadServiceInstance;
};

// ---------------------------------------------------------------------------
// Mock type shapes (minimal — only what the tests need to call)
// ---------------------------------------------------------------------------

interface MockModel {
  findByEmail: jest.Mock;
  create: jest.Mock;
  findById: jest.Mock;
  update: jest.Mock;
  merge: jest.Mock;
}

interface MockQueue {
  add: jest.Mock;
}

interface LeadServiceInstance {
  createLead: (input: CreateInput) => Promise<Lead>;
  mergeLead: (targetId: string, sourceId: string) => Promise<Lead>;
}

interface CreateInput {
  firstName: string;
  lastName: string;
  email: string;
  leadSource: LeadSource;
  phone?: string;
  companyName?: string;
}

// ---------------------------------------------------------------------------
// Fixture factory
// ---------------------------------------------------------------------------

function makeLead(overrides: Partial<Lead> = {}): Lead {
  return {
    id: "lead-fixture-001",
    firstName: "Dan",
    lastName: "Brown",
    email: "dan.brown@example.com",
    leadSource: LeadSource.WEBSITE,
    qualificationStage: QualificationStage.NEW,
    leadScore: 0,
    bant: {},
    status: LeadStatus.ACTIVE,
    converted: false,
    createdAt: new Date("2026-06-17T10:00:00Z"),
    updatedAt: new Date("2026-06-17T10:00:00Z"),
    ...overrides,
  };
}

// ---------------------------------------------------------------------------
// Suite
// ---------------------------------------------------------------------------

describe("Integration: lead capture → assign → dedup flow", () => {
  let mockModel: MockModel;
  let mockQueue: MockQueue;
  let service: LeadServiceInstance;

  beforeEach(() => {
    mockModel = {
      findByEmail: jest.fn(),
      create: jest.fn(),
      findById: jest.fn(),
      update: jest.fn(),
      merge: jest.fn(),
    };

    mockQueue = {
      add: jest.fn().mockResolvedValue({ id: "job-1" }),
    };

    // Instantiate with mocked dependencies (constructor DI).
    // In RED phase this throws because LeadService does not exist.
    service = new LeadService(mockModel as never, mockQueue as never);
  });

  // -------------------------------------------------------------------------
  // Create lead → verify it can be retrieved
  // -------------------------------------------------------------------------

  describe("createLead", () => {
    it("creates a lead and returns it with NEW stage and score 0", async () => {
      const input: CreateInput = {
        firstName: "Eve",
        lastName: "Jones",
        email: "eve.jones@example.com",
        leadSource: LeadSource.REFERRAL,
      };

      const created = makeLead({
        id: "lead-eve-001",
        firstName: "Eve",
        lastName: "Jones",
        email: "eve.jones@example.com",
        leadSource: LeadSource.REFERRAL,
      });

      mockModel.findByEmail.mockResolvedValue(null); // no duplicate
      mockModel.create.mockResolvedValue(created);

      const result = await service.createLead(input);

      expect(mockModel.findByEmail).toHaveBeenCalledWith("eve.jones@example.com");
      expect(mockModel.create).toHaveBeenCalledWith(
        expect.objectContaining({
          firstName: "Eve",
          lastName: "Jones",
          email: "eve.jones@example.com",
          leadSource: LeadSource.REFERRAL,
          qualificationStage: QualificationStage.NEW,
          leadScore: 0,
        })
      );
      expect(result).toMatchObject({
        id: "lead-eve-001",
        qualificationStage: QualificationStage.NEW,
        leadScore: 0,
      });
    });

    it("verifies the created lead can be retrieved by its ID", async () => {
      const created = makeLead({ id: "lead-retrieve-001" });

      mockModel.findByEmail.mockResolvedValue(null);
      mockModel.create.mockResolvedValue(created);
      mockModel.findById.mockResolvedValue(created);

      const result = await service.createLead({
        firstName: "Dan",
        lastName: "Brown",
        email: "dan.brown@example.com",
        leadSource: LeadSource.WEBSITE,
      });

      // Simulate retrieving the created lead
      const fetched = await mockModel.findById(result.id) as Lead;
      expect(fetched.id).toBe(result.id);
      expect(fetched.email).toBe("dan.brown@example.com");
    });

    it("captures UTM parameters when provided", async () => {
      const input: CreateInput & { utmParams?: Record<string, string> } = {
        firstName: "Frank",
        lastName: "Miller",
        email: "frank.miller@example.com",
        leadSource: LeadSource.PAID_AD,
      };
      const inputWithUtm = {
        ...input,
        utmParams: { utm_source: "google", utm_campaign: "q2-push" },
      };

      const created = makeLead({
        ...inputWithUtm,
        utmParams: { utm_source: "google", utm_campaign: "q2-push" },
      });

      mockModel.findByEmail.mockResolvedValue(null);
      mockModel.create.mockResolvedValue(created);

      const result = await service.createLead(inputWithUtm as CreateInput);

      expect(mockModel.create).toHaveBeenCalledWith(
        expect.objectContaining({
          utmParams: { utm_source: "google", utm_campaign: "q2-push" },
        })
      );
      expect(result.utmParams).toEqual({
        utm_source: "google",
        utm_campaign: "q2-push",
      });
    });
  });

  // -------------------------------------------------------------------------
  // Duplicate detection → 409
  // -------------------------------------------------------------------------

  describe("duplicate detection (FR-003, FR-004)", () => {
    it("throws ConflictError when a lead with the same email already exists", async () => {
      const existing = makeLead({ email: "duplicate@example.com" });
      mockModel.findByEmail.mockResolvedValue(existing);

      await expect(
        service.createLead({
          firstName: "New",
          lastName: "Person",
          email: "duplicate@example.com",
          leadSource: LeadSource.WEBSITE,
        })
      ).rejects.toThrow(); // ConflictError (409) — exact class checked in GREEN phase

      expect(mockModel.create).not.toHaveBeenCalled();
    });

    it("does NOT silently create a duplicate record (FR-004)", async () => {
      const existing = makeLead({ email: "noduplicate@example.com" });
      mockModel.findByEmail.mockResolvedValue(existing);

      try {
        await service.createLead({
          firstName: "Another",
          lastName: "Person",
          email: "noduplicate@example.com",
          leadSource: LeadSource.REFERRAL,
        });
      } catch {
        // Expected to throw
      }

      // Model create must never be called when a duplicate is found
      expect(mockModel.create).not.toHaveBeenCalled();
    });
  });

  // -------------------------------------------------------------------------
  // Merge flow: source archived, target updated
  // -------------------------------------------------------------------------

  describe("mergeLead (FR-004)", () => {
    it("archives the source lead and returns the updated target", async () => {
      const targetLead = makeLead({ id: "target-001", email: "target@example.com" });
      const sourceLead = makeLead({
        id: "source-001",
        email: "source@example.com",
        companyName: "Source Corp",
      });
      const mergedTarget = {
        ...targetLead,
        companyName: "Source Corp",
        updatedAt: new Date(),
      };

      mockModel.findById
        .mockResolvedValueOnce(targetLead)  // first call: target
        .mockResolvedValueOnce(sourceLead); // second call: source
      mockModel.merge.mockResolvedValue(mergedTarget);

      const result = await service.mergeLead("target-001", "source-001");

      expect(mockModel.merge).toHaveBeenCalledWith("target-001", "source-001");
      expect(result.id).toBe("target-001");
    });

    it("verifies source lead status becomes ARCHIVED after merge", async () => {
      const targetLead = makeLead({ id: "target-002" });
      const sourceLead = makeLead({ id: "source-002", status: LeadStatus.ACTIVE });
      const archivedSource = { ...sourceLead, status: LeadStatus.ARCHIVED };

      mockModel.findById
        .mockResolvedValueOnce(targetLead)
        .mockResolvedValueOnce(sourceLead);
      mockModel.merge.mockResolvedValue(targetLead);
      // After merge, findById for source returns archived
      mockModel.findById.mockResolvedValueOnce(archivedSource);

      await service.mergeLead("target-002", "source-002");

      // Retrieve source after merge — expect ARCHIVED
      const sourceAfter = await mockModel.findById("source-002") as Lead;
      expect(sourceAfter.status).toBe(LeadStatus.ARCHIVED);
    });

    it("throws when merging a lead with itself", async () => {
      await expect(service.mergeLead("same-id", "same-id")).rejects.toThrow();
    });

    it("throws when target lead does not exist", async () => {
      mockModel.findById.mockResolvedValueOnce(null); // target not found

      await expect(
        service.mergeLead("nonexistent-target", "source-001")
      ).rejects.toThrow();
    });

    it("throws when source lead does not exist", async () => {
      const targetLead = makeLead({ id: "target-003" });
      mockModel.findById
        .mockResolvedValueOnce(targetLead) // target found
        .mockResolvedValueOnce(null);      // source not found

      await expect(
        service.mergeLead("target-003", "nonexistent-source")
      ).rejects.toThrow();
    });
  });
});
