jest.mock("../../db/knex", () => ({ __esModule: true, default: jest.fn(() => ({})) }));
jest.mock("../../config/queues", () => ({
  leadScoringQueue: { add: jest.fn() },
  leadImportQueue: { add: jest.fn() },
}));

import { LeadService } from "../../modules/leads/lead.service";
import { NotFoundError, ConflictError, UnprocessableError } from "../../middleware/errorHandler";
import { LeadSource, QualificationStage, LeadStatus, LeadActionType } from "../../types/lead.types";
import type { Lead, LeadActivity } from "../../types/lead.types";

const makeLead = (overrides: Partial<Lead> = {}): Lead => ({
  id: "lead-1",
  firstName: "Jane",
  lastName: "Doe",
  email: "jane@example.com",
  leadSource: LeadSource.WEBSITE,
  qualificationStage: QualificationStage.NEW,
  leadScore: 0,
  bant: {},
  status: LeadStatus.ACTIVE,
  converted: false,
  createdAt: new Date("2026-01-01"),
  updatedAt: new Date("2026-01-01"),
  ...overrides,
});

const makeModel = () => ({
  findByEmail: jest.fn().mockResolvedValue(null),
  create: jest.fn().mockResolvedValue(makeLead()),
  findById: jest.fn().mockResolvedValue(null),
  update: jest.fn(),
  merge: jest.fn(),
  list: jest.fn().mockResolvedValue({ data: [], meta: { page: 1, limit: 20, total: 0, totalPages: 0 } }),
  markConverted: jest.fn<Promise<Lead | null>, [string, { accountId: string; contactId: string; opportunityId?: string }]>().mockResolvedValue(null),
});

const makeActivityModel = () => ({
  logActivity: jest.fn().mockResolvedValue(undefined),
  getActivities: jest.fn().mockResolvedValue([]),
});

beforeEach(() => jest.clearAllMocks());

describe("LeadService.listLeads", () => {
  it("delegates to model.list with defaults when no filters provided", async () => {
    const model = makeModel();
    const service = new LeadService(model);
    await service.listLeads({});
    expect(model.list).toHaveBeenCalledWith(
      expect.objectContaining({ page: 1, limit: 20 })
    );
  });

  it("forwards all provided filters to model.list", async () => {
    const model = makeModel();
    const service = new LeadService(model);
    await service.listLeads({ page: 3, limit: 5, status: "ACTIVE", leadSource: "WEBSITE", qualificationStage: "MQL", assignedRepId: "rep-1" });
    expect(model.list).toHaveBeenCalledWith(
      expect.objectContaining({ page: 3, limit: 5, status: "ACTIVE", leadSource: "WEBSITE", qualificationStage: "MQL", assignedRepId: "rep-1" })
    );
  });
});

describe("LeadService.getLead", () => {
  it("returns the lead when found", async () => {
    const model = makeModel();
    const lead = makeLead({ id: "found-1" });
    model.findById.mockResolvedValue(lead);

    const service = new LeadService(model);
    const result = await service.getLead("found-1");

    expect(model.findById).toHaveBeenCalledWith("found-1");
    expect(result).toEqual(lead);
  });

  it("throws NotFoundError when lead does not exist", async () => {
    const model = makeModel();
    model.findById.mockResolvedValue(null);

    const service = new LeadService(model);
    await expect(service.getLead("missing-id")).rejects.toThrow(NotFoundError);
    await expect(service.getLead("missing-id")).rejects.toThrow("Lead not found: missing-id");
  });
});

describe("LeadService.patchLead", () => {
  it("returns the updated lead when it exists", async () => {
    const model = makeModel();
    const existing = makeLead({ id: "lead-1" });
    const updated = makeLead({ id: "lead-1", firstName: "Bob" });
    model.findById.mockResolvedValue(existing);
    model.update.mockResolvedValue(updated);

    const service = new LeadService(model);
    const result = await service.patchLead("lead-1", { firstName: "Bob" });

    expect(model.findById).toHaveBeenCalledWith("lead-1");
    expect(model.update).toHaveBeenCalledWith("lead-1", { firstName: "Bob" });
    expect(result.firstName).toBe("Bob");
  });

  it("throws NotFoundError when lead does not exist (findById returns null)", async () => {
    const model = makeModel();
    model.findById.mockResolvedValue(null);

    const service = new LeadService(model);
    await expect(service.patchLead("missing-id", {})).rejects.toThrow(NotFoundError);
    await expect(service.patchLead("missing-id", {})).rejects.toThrow("Lead not found: missing-id");
  });

  it("throws NotFoundError when model.update returns null", async () => {
    const model = makeModel();
    const existing = makeLead({ id: "lead-1" });
    model.findById.mockResolvedValue(existing);
    model.update.mockResolvedValue(null);

    const service = new LeadService(model);
    await expect(service.patchLead("lead-1", {})).rejects.toThrow(NotFoundError);
  });
});

describe("LeadService.getKanbanBoard", () => {
  it("returns 4 columns for all qualification stages", async () => {
    const model = makeModel();
    model.list.mockResolvedValue({
      data: [],
      meta: { page: 1, limit: 25, total: 0, totalPages: 0 },
    });

    const service = new LeadService(model);
    const columns = await service.getKanbanBoard({});

    expect(columns).toHaveLength(4);
    const stages = columns.map((c) => c.stage);
    expect(stages).toContain("NEW");
    expect(stages).toContain("MQL");
    expect(stages).toContain("SQL");
    expect(stages).toContain("UNQUALIFIED");
  });

  it("uses default page=1 and limit=25 when not provided", async () => {
    const model = makeModel();
    model.list.mockResolvedValue({
      data: [],
      meta: { page: 1, limit: 25, total: 0, totalPages: 0 },
    });

    const service = new LeadService(model);
    await service.getKanbanBoard({});

    expect(model.list).toHaveBeenCalledWith(
      expect.objectContaining({ page: 1, limit: 25 })
    );
  });

  it("forwards assignedRepId filter to model.list", async () => {
    const model = makeModel();
    model.list.mockResolvedValue({
      data: [],
      meta: { page: 1, limit: 25, total: 0, totalPages: 0 },
    });

    const service = new LeadService(model);
    await service.getKanbanBoard({ assignedRepId: "rep-1", limit: 10, page: 2 });

    expect(model.list).toHaveBeenCalledWith(
      expect.objectContaining({ assignedRepId: "rep-1", limit: 10, page: 2 })
    );
  });
});

describe("LeadService.convertLead", () => {
  it("throws NotFoundError when findById returns null", async () => {
    const model = makeModel();
    model.findById.mockResolvedValue(null);
    const service = new LeadService(model);
    await expect(service.convertLead("missing", {})).rejects.toThrow(NotFoundError);
  });

  it("throws ConflictError when lead is already converted", async () => {
    const model = makeModel();
    model.findById.mockResolvedValue(makeLead({ converted: true, qualificationStage: QualificationStage.SQL }));
    const service = new LeadService(model);
    await expect(service.convertLead("lead-1", {})).rejects.toThrow(ConflictError);
    await expect(service.convertLead("lead-1", {})).rejects.toThrow("Lead is already converted");
  });

  it("throws UnprocessableError when lead is not SQL-qualified", async () => {
    const model = makeModel();
    model.findById.mockResolvedValue(makeLead({ converted: false, qualificationStage: QualificationStage.MQL }));
    const service = new LeadService(model);
    await expect(service.convertLead("lead-1", {})).rejects.toThrow(UnprocessableError);
    await expect(service.convertLead("lead-1", {})).rejects.toThrow("Only SQL-qualified leads can be converted");
  });

  it("throws NotFoundError when markConverted returns null", async () => {
    const model = makeModel();
    model.findById.mockResolvedValue(makeLead({ converted: false, qualificationStage: QualificationStage.SQL }));
    model.markConverted.mockResolvedValue(null);
    const service = new LeadService(model);
    await expect(service.convertLead("lead-1", {})).rejects.toThrow(NotFoundError);
  });

  it("returns the updated lead on successful conversion", async () => {
    const model = makeModel();
    const sqlLead = makeLead({ converted: false, qualificationStage: QualificationStage.SQL });
    const convertedLead = makeLead({ converted: true, qualificationStage: QualificationStage.SQL, opportunityId: "opp-1" });
    model.findById.mockResolvedValue(sqlLead);
    model.markConverted.mockResolvedValue(convertedLead);
    const service = new LeadService(model);
    const result = await service.convertLead("lead-1", { opportunityId: "opp-1" });
    expect(result).toEqual(convertedLead);
    expect(model.markConverted).toHaveBeenCalledWith("lead-1", expect.objectContaining({ opportunityId: "opp-1" }));
  });

  it("logs a conversion activity when activityModel is provided", async () => {
    const model = makeModel();
    const activityModel = makeActivityModel();
    const sqlLead = makeLead({ converted: false, qualificationStage: QualificationStage.SQL });
    const convertedLead = makeLead({ converted: true, qualificationStage: QualificationStage.SQL });
    model.findById.mockResolvedValue(sqlLead);
    model.markConverted.mockResolvedValue(convertedLead);
    const service = new LeadService(model, undefined, activityModel);
    await service.convertLead("lead-1", {});
    expect(activityModel.logActivity).toHaveBeenCalledWith(
      "lead-1",
      "system",
      LeadActionType.CONVERTED,
      expect.objectContaining({ converted: true })
    );
  });

  it("does not call logActivity when no activityModel is configured", async () => {
    const model = makeModel();
    const sqlLead = makeLead({ converted: false, qualificationStage: QualificationStage.SQL });
    const convertedLead = makeLead({ converted: true, qualificationStage: QualificationStage.SQL });
    model.findById.mockResolvedValue(sqlLead);
    model.markConverted.mockResolvedValue(convertedLead);
    // No activityModel — should not throw
    const service = new LeadService(model);
    const result = await service.convertLead("lead-1", {});
    expect(result).toEqual(convertedLead);
  });
});

describe("LeadService.getLeadActivities", () => {
  it("throws NotFoundError when lead does not exist", async () => {
    const model = makeModel();
    model.findById.mockResolvedValue(null);
    const service = new LeadService(model);
    await expect(service.getLeadActivities("missing")).rejects.toThrow(NotFoundError);
  });

  it("returns empty array when no activityModel is configured", async () => {
    const model = makeModel();
    model.findById.mockResolvedValue(makeLead());
    const service = new LeadService(model);
    const result = await service.getLeadActivities("lead-1");
    expect(result).toEqual([]);
  });

  it("returns activities from activityModel when configured", async () => {
    const model = makeModel();
    const activityModel = makeActivityModel();
    const activity: LeadActivity = {
      id: "act-1",
      leadId: "lead-1",
      actionType: LeadActionType.CONVERTED,
      createdAt: new Date(),
    };
    model.findById.mockResolvedValue(makeLead());
    activityModel.getActivities.mockResolvedValue([activity]);
    const service = new LeadService(model, undefined, activityModel);
    const result = await service.getLeadActivities("lead-1");
    expect(result).toEqual([activity]);
    expect(activityModel.getActivities).toHaveBeenCalledWith("lead-1");
  });
});
