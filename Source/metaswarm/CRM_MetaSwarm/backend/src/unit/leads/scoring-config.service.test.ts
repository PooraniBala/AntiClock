/**
 * Unit tests for ScoringConfigService.
 */

jest.mock("../../db/knex", () => ({ __esModule: true, default: jest.fn(() => ({})) }));
jest.mock("../../config/queues", () => ({
  leadScoringQueue: {
    add: jest.fn().mockResolvedValue({ id: "job-123" }),
  },
  leadImportQueue: { add: jest.fn() },
}));

import { ScoringConfigService } from "../../modules/leads/scoring-config.service";

const { leadScoringQueue } = jest.requireMock("../../config/queues") as {
  leadScoringQueue: { add: jest.Mock };
};

beforeEach(() => jest.clearAllMocks());

describe("ScoringConfigService", () => {
  describe("getConfig", () => {
    it("returns an empty array (stub implementation)", async () => {
      const service = new ScoringConfigService();
      const result = await service.getConfig();
      expect(Array.isArray(result)).toBe(true);
      expect(result).toHaveLength(0);
    });
  });

  describe("updateConfig", () => {
    it("returns an UpdateConfigResult with recalculationJobId as empty string", async () => {
      leadScoringQueue.add.mockResolvedValue({ id: "job-123" });
      const service = new ScoringConfigService();
      const input = [
        { criterionName: "company_size", weight: 10, mqlThreshold: 30, sqlThreshold: 60 },
      ];
      const result = await service.updateConfig(input, "CRM_ADMIN");
      expect(result).toHaveProperty("recalculationJobId");
      expect(typeof result.recalculationJobId).toBe("string");
    });

    it("does not call leadScoringQueue.add (queue is handled by router layer)", async () => {
      const service = new ScoringConfigService();
      await service.updateConfig([], "CRM_ADMIN");
      // Service does NOT call the queue; the router does
      expect(leadScoringQueue.add).not.toHaveBeenCalled();
    });
  });
});
