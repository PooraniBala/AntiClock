const mockInsert = jest.fn().mockResolvedValue(undefined);
const mockOrderBy = jest.fn().mockResolvedValue([]);
const mockWhere = jest.fn(() => ({ orderBy: mockOrderBy }));
const mockKnex = jest.fn((table: string) => {
  if (table === "lead_activities") {
    return { insert: mockInsert, where: mockWhere };
  }
  return { insert: mockInsert, where: mockWhere };
});

jest.mock("../../db/knex", () => ({ __esModule: true, default: mockKnex }));

import { LeadActivityModel } from "../../modules/leads/lead.activity.model";
import { LeadActionType, LeadActivity } from "../../types/lead.types";

beforeEach(() => {
  jest.clearAllMocks();
  mockOrderBy.mockResolvedValue([]);
});

describe("LeadActivityModel", () => {
  const model = new LeadActivityModel();

  it("inserts an activity row without detail", async () => {
    await model.logActivity("lead-1", "actor-1", LeadActionType.CREATED);

    expect(mockKnex).toHaveBeenCalledWith("lead_activities");
    expect(mockInsert).toHaveBeenCalledWith(
      expect.objectContaining({
        lead_id: "lead-1",
        performed_by: "actor-1",
        action_type: LeadActionType.CREATED,
        metadata: null,
      })
    );
  });

  it("serializes detail to JSON when provided", async () => {
    const detail = { note: "called prospect", outcome: "left voicemail" };
    await model.logActivity("lead-2", "actor-2", LeadActionType.NOTE, detail);

    expect(mockInsert).toHaveBeenCalledWith(
      expect.objectContaining({
        lead_id: "lead-2",
        action_type: LeadActionType.NOTE,
        metadata: JSON.stringify(detail),
      })
    );
  });

  it("includes a created_at timestamp on every insert", async () => {
    const before = new Date();
    await model.logActivity("lead-3", "actor-3", LeadActionType.STAGE_CHANGED);
    const after = new Date();

    const call = mockInsert.mock.calls[0][0] as { created_at: Date };
    expect(call.created_at).toBeInstanceOf(Date);
    expect(call.created_at.getTime()).toBeGreaterThanOrEqual(before.getTime());
    expect(call.created_at.getTime()).toBeLessThanOrEqual(after.getTime());
  });

  describe("getActivities", () => {
    it("returns an empty array when no rows exist", async () => {
      mockOrderBy.mockResolvedValue([]);
      const result = await model.getActivities("lead-1");
      expect(result).toEqual([]);
      expect(mockWhere).toHaveBeenCalledWith({ lead_id: "lead-1" });
    });

    it("maps database rows to LeadActivity objects", async () => {
      const now = new Date("2026-01-01T00:00:00Z");
      mockOrderBy.mockResolvedValue([
        {
          id: "act-1",
          lead_id: "lead-1",
          action_type: "CONVERTED",
          performed_by: "actor-1",
          metadata: JSON.stringify({ converted: true }),
          created_at: now.toISOString(),
        },
      ]);
      const result = await model.getActivities("lead-1");
      expect(result).toHaveLength(1);
      const activity = result[0] as LeadActivity;
      expect(activity.id).toBe("act-1");
      expect(activity.leadId).toBe("lead-1");
      expect(activity.actionType).toBe(LeadActionType.CONVERTED);
      expect(activity.performedBy).toBe("actor-1");
      expect(activity.metadata).toEqual({ converted: true });
      expect(activity.createdAt).toEqual(new Date(now.toISOString()));
    });

    it("sets metadata to undefined when row metadata is null/undefined", async () => {
      mockOrderBy.mockResolvedValue([
        {
          id: "act-2",
          lead_id: "lead-1",
          action_type: "CREATED",
          performed_by: undefined,
          metadata: undefined,
          created_at: new Date().toISOString(),
        },
      ]);
      const result = await model.getActivities("lead-1");
      expect(result[0]?.metadata).toBeUndefined();
    });
  });
});
