/**
 * Branch-coverage tests for evaluateAssignment internal paths.
 * Covers the branches not reached by the top-level unit/lead-assignment.test.ts:
 *   - evaluateTerritoryRule: criteria has no territory key (line 93 early return)
 *   - evaluateTerritoryRule: matched territory but no targetRepId (null ?? null)
 *   - evaluateServiceTypeRule: criteria has no serviceType key (line 114 early return)
 *   - evaluateServiceTypeRule: matched serviceType but no targetRepId (null ?? null)
 *   - evaluateRoundRobinRule: pool[0] ?? null when pool[0] is undefined
 *   - default branch in evaluateRule switch (unknown ruleType)
 */

import { Lead, LeadSource, QualificationStage, LeadStatus, RuleType } from "../../types/lead.types";
import { evaluateAssignment, AssignmentRule } from "../../modules/leads/lead.assignment";

function baseLead(overrides: Partial<Lead & { territory?: string; serviceType?: string }> = {}): Lead {
  return {
    id: "lead-branch-01",
    firstName: "Test",
    lastName: "User",
    email: "test@example.com",
    leadSource: LeadSource.WEBSITE,
    qualificationStage: QualificationStage.NEW,
    leadScore: 0,
    bant: {},
    status: LeadStatus.ACTIVE,
    converted: false,
    createdAt: new Date("2026-01-01"),
    updatedAt: new Date("2026-01-01"),
    ...overrides,
  };
}

function makeRule(overrides: Partial<AssignmentRule>): AssignmentRule {
  return {
    id: "r-1",
    ruleType: RuleType.TERRITORY,
    criteria: {},
    priority: 1,
    active: true,
    ...overrides,
  };
}

describe("evaluateAssignment — branch coverage", () => {
  describe("TERRITORY rule", () => {
    it("returns UNASSIGNED when criteria has no territory key", () => {
      // criteria is {} so ruleTerritory is undefined → early return null
      const rule = makeRule({ ruleType: RuleType.TERRITORY, criteria: {} });
      const result = evaluateAssignment(baseLead({ territory: "east" } as unknown as Lead), [rule]);
      expect(result.assignedRepId).toBeNull();
    });

    it("returns null (not targetRepId) when territory matches but targetRepId is undefined", () => {
      const rule = makeRule({
        ruleType: RuleType.TERRITORY,
        criteria: { territory: "east" },
        targetRepId: undefined,
      });
      const lead = baseLead({ territory: "east" } as unknown as Lead);
      const result = evaluateAssignment(lead, [rule]);
      // targetRepId is undefined → `undefined ?? null` → null → UNASSIGNED
      expect(result.assignedRepId).toBeNull();
    });

    it("matches via utmParams.territory when lead has no territory field", () => {
      const rule = makeRule({
        ruleType: RuleType.TERRITORY,
        criteria: { territory: "west" },
        targetRepId: "rep-west",
      });
      const lead = baseLead({ utmParams: { territory: "west" } });
      const result = evaluateAssignment(lead, [rule]);
      expect(result.assignedRepId).toBe("rep-west");
    });
  });

  describe("SERVICE_TYPE rule", () => {
    it("returns UNASSIGNED when criteria has no serviceType key", () => {
      const rule = makeRule({ ruleType: RuleType.SERVICE_TYPE, criteria: {} });
      const lead = baseLead({ serviceType: "cloud" } as unknown as Lead);
      const result = evaluateAssignment(lead, [rule]);
      expect(result.assignedRepId).toBeNull();
    });

    it("returns null when serviceType matches but targetRepId is undefined", () => {
      const rule = makeRule({
        ruleType: RuleType.SERVICE_TYPE,
        criteria: { serviceType: "cloud" },
        targetRepId: undefined,
      });
      const lead = baseLead({ serviceType: "cloud" } as unknown as Lead);
      const result = evaluateAssignment(lead, [rule]);
      expect(result.assignedRepId).toBeNull();
    });

    it("matches via utmParams.service_type when lead has no serviceType field", () => {
      const rule = makeRule({
        ruleType: RuleType.SERVICE_TYPE,
        criteria: { serviceType: "analytics" },
        targetRepId: "rep-analytics",
      });
      const lead = baseLead({ utmParams: { service_type: "analytics" } });
      const result = evaluateAssignment(lead, [rule]);
      expect(result.assignedRepId).toBe("rep-analytics");
    });

    it("returns UNASSIGNED when lead serviceType does not match rule", () => {
      const rule = makeRule({
        ruleType: RuleType.SERVICE_TYPE,
        criteria: { serviceType: "cybersecurity" },
        targetRepId: "rep-cyber",
      });
      const lead = baseLead({ serviceType: "analytics" } as unknown as Lead);
      const result = evaluateAssignment(lead, [rule]);
      expect(result.assignedRepId).toBeNull();
    });
  });

  describe("ROUND_ROBIN rule", () => {
    it("returns UNASSIGNED when targetRepIds is undefined", () => {
      const rule = makeRule({
        ruleType: RuleType.ROUND_ROBIN,
        criteria: {},
        targetRepIds: undefined,
      });
      const result = evaluateAssignment(baseLead(), [rule]);
      expect(result.assignedRepId).toBeNull();
    });

    it("returns null when pool[0] is undefined (sparse array)", () => {
      // Covers the `pool[0] ?? null` null-coalescing branch
      const rule = makeRule({
        ruleType: RuleType.ROUND_ROBIN,
        criteria: {},
        targetRepIds: [undefined as unknown as string],
      });
      const result = evaluateAssignment(baseLead(), [rule]);
      expect(result.assignedRepId).toBeNull();
    });
  });

  describe("unknown ruleType (default branch)", () => {
    it("skips unrecognised ruleType and returns UNASSIGNED", () => {
      const rule = makeRule({ ruleType: "FUTURE_TYPE" as RuleType });
      const result = evaluateAssignment(baseLead(), [rule]);
      expect(result.assignedRepId).toBeNull();
      expect(result.status).toBe(LeadStatus.UNASSIGNED);
    });
  });
});
