import { LeadStatus, LeadSource, QualificationStage } from "../../types/lead.types";

// Mock knex before importing anything that imports it
const mockKnexInstance = {
  where: jest.fn().mockReturnThis(),
  first: jest.fn(),
  insert: jest.fn().mockReturnThis(),
  update: jest.fn().mockReturnThis(),
  returning: jest.fn(),
  offset: jest.fn().mockReturnThis(),
  limit: jest.fn().mockReturnThis(),
  select: jest.fn(),
  count: jest.fn().mockReturnThis(),
  clone: jest.fn().mockReturnThis(),
};

jest.mock("../../db/knex", () => {
  const fn = jest.fn(() => mockKnexInstance);
  return { __esModule: true, default: fn };
});

jest.mock("../../config/queues", () => ({
  leadScoringQueue: { add: jest.fn() },
  leadImportQueue: { add: jest.fn() },
}));

import { LeadModel } from "../../modules/leads/lead.model";

const makeRow = (overrides: Record<string, unknown> = {}) => ({
  id: "lead-1",
  first_name: "Jane",
  last_name: "Doe",
  email: "jane@example.com",
  lead_source: LeadSource.WEBSITE,
  qualification_stage: QualificationStage.NEW,
  lead_score: 0,
  status: LeadStatus.ACTIVE,
  converted: false,
  created_at: new Date("2026-01-01"),
  updated_at: new Date("2026-01-01"),
  ...overrides,
});

beforeEach(() => {
  jest.clearAllMocks();
  // Re-wire chainable methods to return mockKnexInstance
  const chainable = [
    mockKnexInstance.where,
    mockKnexInstance.insert,
    mockKnexInstance.update,
    mockKnexInstance.offset,
    mockKnexInstance.limit,
    mockKnexInstance.count,
    mockKnexInstance.clone,
  ] as jest.Mock[];
  chainable.forEach((m) => m.mockReturnThis());
});

describe("LeadModel", () => {
  const model = new LeadModel();

  describe("findById", () => {
    it("returns a Lead when row exists", async () => {
      mockKnexInstance.first.mockResolvedValue(makeRow());
      const lead = await model.findById("lead-1");
      expect(lead).not.toBeNull();
      expect(lead?.id).toBe("lead-1");
      expect(lead?.firstName).toBe("Jane");
    });

    it("returns null when row does not exist", async () => {
      mockKnexInstance.first.mockResolvedValue(undefined);
      const lead = await model.findById("missing");
      expect(lead).toBeNull();
    });

    it("parses utm_params JSON when present", async () => {
      mockKnexInstance.first.mockResolvedValue(
        makeRow({ utm_params: JSON.stringify({ source: "google" }) })
      );
      const lead = await model.findById("lead-1");
      expect(lead?.utmParams).toEqual({ source: "google" });
    });

    it("returns undefined utmParams when utm_params is null", async () => {
      mockKnexInstance.first.mockResolvedValue(makeRow({ utm_params: null }));
      const lead = await model.findById("lead-1");
      expect(lead?.utmParams).toBeUndefined();
    });

    it("parses bant JSON when present", async () => {
      mockKnexInstance.first.mockResolvedValue(
        makeRow({ bant: JSON.stringify({ budget: "100k" }) })
      );
      const lead = await model.findById("lead-1");
      expect(lead?.bant).toEqual({ budget: "100k" });
    });

    it("returns empty bant object when bant is null", async () => {
      mockKnexInstance.first.mockResolvedValue(makeRow({ bant: null }));
      const lead = await model.findById("lead-1");
      expect(lead?.bant).toEqual({});
    });
  });

  describe("findByEmail", () => {
    it("returns a Lead when email matches", async () => {
      mockKnexInstance.first.mockResolvedValue(makeRow());
      const lead = await model.findByEmail("jane@example.com");
      expect(lead?.email).toBe("jane@example.com");
    });

    it("returns null when email not found", async () => {
      mockKnexInstance.first.mockResolvedValue(undefined);
      const lead = await model.findByEmail("unknown@example.com");
      expect(lead).toBeNull();
    });
  });

  describe("findByPhone", () => {
    it("returns a Lead when phone matches", async () => {
      mockKnexInstance.first.mockResolvedValue(makeRow({ phone: "+919876543210" }));
      const lead = await model.findByPhone("+919876543210");
      expect(lead?.phone).toBe("+919876543210");
    });

    it("returns null when phone not found", async () => {
      mockKnexInstance.first.mockResolvedValue(undefined);
      const lead = await model.findByPhone("+10000000000");
      expect(lead).toBeNull();
    });
  });

  describe("list", () => {
    it("returns paginated results with default page/limit", async () => {
      const rows = [makeRow({ id: "a" }), makeRow({ id: "b" })];
      mockKnexInstance.first.mockResolvedValue({ count: "2" });
      mockKnexInstance.select.mockResolvedValue(rows);
      // Make Promise.all work: first call is count, second is rows
      jest.spyOn(Promise, "all").mockResolvedValueOnce([{ count: "2" }, rows]);

      const result = await model.list({});
      expect(result.meta.page).toBe(1);
      expect(result.meta.limit).toBe(20);
      jest.restoreAllMocks();
    });

    it("applies status filter when provided", async () => {
      jest.spyOn(Promise, "all").mockResolvedValueOnce([{ count: "0" }, []]);
      await model.list({ status: LeadStatus.ACTIVE });
      expect(mockKnexInstance.where).toHaveBeenCalledWith({ status: LeadStatus.ACTIVE });
      jest.restoreAllMocks();
    });

    it("applies leadSource filter when provided", async () => {
      jest.spyOn(Promise, "all").mockResolvedValueOnce([{ count: "0" }, []]);
      await model.list({ leadSource: LeadSource.REFERRAL });
      expect(mockKnexInstance.where).toHaveBeenCalledWith({ lead_source: LeadSource.REFERRAL });
      jest.restoreAllMocks();
    });

    it("applies assignedRepId filter when provided", async () => {
      jest.spyOn(Promise, "all").mockResolvedValueOnce([{ count: "0" }, []]);
      await model.list({ assignedRepId: "rep-1" });
      expect(mockKnexInstance.where).toHaveBeenCalledWith({ assigned_rep_id: "rep-1" });
      jest.restoreAllMocks();
    });

    it("applies qualificationStage filter when provided", async () => {
      jest.spyOn(Promise, "all").mockResolvedValueOnce([{ count: "0" }, []]);
      await model.list({ qualificationStage: QualificationStage.MQL });
      expect(mockKnexInstance.where).toHaveBeenCalledWith({ qualification_stage: QualificationStage.MQL });
      jest.restoreAllMocks();
    });

    it("calculates totalPages correctly", async () => {
      jest.spyOn(Promise, "all").mockResolvedValueOnce([{ count: "45" }, []]);
      const result = await model.list({ limit: 20 });
      expect(result.meta.totalPages).toBe(3);
      jest.restoreAllMocks();
    });

    it("handles null count gracefully", async () => {
      jest.spyOn(Promise, "all").mockResolvedValueOnce([null, []]);
      const result = await model.list({});
      expect(result.meta.total).toBe(0);
      jest.restoreAllMocks();
    });
  });

  describe("create", () => {
    it("inserts and returns the new lead", async () => {
      const newRow = makeRow();
      mockKnexInstance.returning.mockResolvedValue([newRow]);
      const lead = await model.create({
        firstName: "Jane",
        lastName: "Doe",
        email: "jane@example.com",
        leadSource: LeadSource.WEBSITE,
        qualificationStage: QualificationStage.NEW,
        leadScore: 0,
        status: LeadStatus.ACTIVE,
      });
      expect(lead.id).toBe("lead-1");
    });

    it("serializes utmParams to JSON on insert", async () => {
      mockKnexInstance.returning.mockResolvedValue([makeRow()]);
      await model.create({
        firstName: "J",
        lastName: "D",
        email: "j@d.com",
        leadSource: LeadSource.PAID_AD,
        qualificationStage: QualificationStage.NEW,
        leadScore: 0,
        status: LeadStatus.ACTIVE,
        utmParams: { utm_source: "google" },
      });
      expect(mockKnexInstance.insert).toHaveBeenCalledWith(
        expect.objectContaining({ utm_params: JSON.stringify({ utm_source: "google" }) })
      );
    });

    it("sets utm_params to null when utmParams is not provided", async () => {
      mockKnexInstance.returning.mockResolvedValue([makeRow()]);
      await model.create({
        firstName: "J",
        lastName: "D",
        email: "j@d.com",
        leadSource: LeadSource.WEBSITE,
        qualificationStage: QualificationStage.NEW,
        leadScore: 0,
        status: LeadStatus.ACTIVE,
      });
      expect(mockKnexInstance.insert).toHaveBeenCalledWith(
        expect.objectContaining({ utm_params: null })
      );
    });

    it("serializes bant to JSON when provided", async () => {
      mockKnexInstance.returning.mockResolvedValue([makeRow()]);
      await model.create({
        firstName: "J",
        lastName: "D",
        email: "j@d.com",
        leadSource: LeadSource.WEBSITE,
        qualificationStage: QualificationStage.NEW,
        leadScore: 0,
        status: LeadStatus.ACTIVE,
        bant: { budget: "50k" },
      });
      expect(mockKnexInstance.insert).toHaveBeenCalledWith(
        expect.objectContaining({ bant: JSON.stringify({ budget: "50k" }) })
      );
    });
  });

  describe("update", () => {
    it("returns updated lead when row exists", async () => {
      mockKnexInstance.returning.mockResolvedValue([makeRow({ first_name: "Updated" })]);
      const result = await model.update("lead-1", { firstName: "Updated" });
      expect(result?.firstName).toBe("Updated");
    });

    it("returns null when no row matched the update", async () => {
      mockKnexInstance.returning.mockResolvedValue([]);
      const result = await model.update("missing", { firstName: "X" });
      expect(result).toBeNull();
    });

    it("maps all provided camelCase fields to snake_case patch", async () => {
      mockKnexInstance.returning.mockResolvedValue([makeRow()]);
      await model.update("lead-1", {
        firstName: "A",
        lastName: "B",
        email: "a@b.com",
        phone: "+1",
        companyName: "Acme",
        jobTitle: "CEO",
        leadSource: LeadSource.REFERRAL,
        utmParams: { x: "y" },
        assignedRepId: "rep-1",
        qualificationStage: QualificationStage.SQL,
        leadScore: 80,
        bant: { budget: "1M" },
        status: LeadStatus.ACTIVE,
        converted: true,
        convertedAt: new Date("2026-01-01"),
        accountId: "acc-1",
        contactId: "con-1",
        opportunityId: "opp-1",
      });
      expect(mockKnexInstance.update).toHaveBeenCalledWith(
        expect.objectContaining({
          first_name: "A",
          last_name: "B",
          email: "a@b.com",
          phone: "+1",
          company_name: "Acme",
          job_title: "CEO",
          lead_source: LeadSource.REFERRAL,
          utm_params: JSON.stringify({ x: "y" }),
          assigned_rep_id: "rep-1",
          qualification_stage: QualificationStage.SQL,
          lead_score: 80,
          bant: JSON.stringify({ budget: "1M" }),
          status: LeadStatus.ACTIVE,
          converted: true,
          account_id: "acc-1",
          contact_id: "con-1",
          opportunity_id: "opp-1",
        })
      );
    });
  });

  describe("merge", () => {
    it("archives source and returns target lead", async () => {
      const targetRow = makeRow({ id: "target-1" });
      // merge calls update (archive source) then findById (return target)
      mockKnexInstance.returning.mockResolvedValue([]);
      mockKnexInstance.first.mockResolvedValue(targetRow);
      const result = await model.merge("target-1", "source-1");
      expect(result.id).toBe("target-1");
    });

    it("throws when target lead not found after merge", async () => {
      mockKnexInstance.returning.mockResolvedValue([]);
      mockKnexInstance.first.mockResolvedValue(undefined);
      await expect(model.merge("missing-target", "source-1")).rejects.toThrow(
        "Target lead not found: missing-target"
      );
    });
  });

  describe("markConverted", () => {
    it("returns the converted lead when row is updated", async () => {
      mockKnexInstance.returning.mockResolvedValue([
        makeRow({ converted: true, qualification_stage: QualificationStage.CONVERTED }),
      ]);
      const result = await model.markConverted("lead-1", {
        accountId: "acc-1",
        contactId: "con-1",
        opportunityId: "opp-1",
      });
      expect(result?.converted).toBe(true);
    });

    it("returns null when no row matched markConverted", async () => {
      mockKnexInstance.returning.mockResolvedValue([]);
      const result = await model.markConverted("missing", {
        accountId: "a",
        contactId: "c",
      });
      expect(result).toBeNull();
    });

    it("includes opportunityId when provided", async () => {
      mockKnexInstance.returning.mockResolvedValue([makeRow()]);
      await model.markConverted("lead-1", {
        accountId: "acc-1",
        contactId: "con-1",
        opportunityId: "opp-1",
      });
      expect(mockKnexInstance.update).toHaveBeenCalledWith(
        expect.objectContaining({ opportunity_id: "opp-1" })
      );
    });
  });
});
