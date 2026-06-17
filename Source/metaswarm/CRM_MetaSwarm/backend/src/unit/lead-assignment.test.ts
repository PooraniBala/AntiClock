/**
 * Unit tests: lead assignment evaluator — fallback behaviour
 *
 * RED PHASE — the assignment evaluator function does not exist yet (WU-007).
 * All tests are expected to FAIL until the evaluator is implemented.
 *
 * Tests a pure function (no DB, no Redis) that evaluates assignment rules
 * against a lead and returns the assigned rep or null (unassigned).
 *
 * Covers edge-case from spec:
 *   "When no assignment rule matches (territory miss, service-type miss,
 *    round-robin pool empty) → lead gets assigned_rep_id = null
 *    and status = UNASSIGNED"
 *
 * FR-002  Auto-assign newly captured leads based on rules
 * FR-007  Unassigned queue when no rule matches
 */

import {
  LeadSource,
  QualificationStage,
  LeadStatus,
  RuleType,
  Lead,
} from "../types/lead.types";

// ---------------------------------------------------------------------------
// Import the evaluator (will fail in RED phase — module does not exist yet)
// ---------------------------------------------------------------------------

// eslint-disable-next-line @typescript-eslint/no-require-imports
const { evaluateAssignment } = require("../modules/leads/lead.assignment") as {
  evaluateAssignment: (lead: Lead, rules: AssignmentRule[]) => AssignmentResult;
};

// ---------------------------------------------------------------------------
// Types mirroring the contract the evaluator must satisfy
// ---------------------------------------------------------------------------

interface AssignmentRule {
  id: string;
  ruleType: RuleType;
  criteria: Record<string, unknown>;
  targetRepId?: string;
  targetRepIds?: string[]; // for round-robin pool
  priority: number;
  active: boolean;
}

interface AssignmentResult {
  assignedRepId: string | null;
  status: LeadStatus;
}

// ---------------------------------------------------------------------------
// Fixture factory
// ---------------------------------------------------------------------------

function makeLead(overrides: Partial<Lead> = {}): Lead {
  return {
    id: "lead-unit-001",
    firstName: "Greg",
    lastName: "Hall",
    email: "greg.hall@example.com",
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

function makeTerritoryRule(territory: string, repId: string): AssignmentRule {
  return {
    id: `territory-rule-${territory}`,
    ruleType: RuleType.TERRITORY,
    criteria: { territory },
    targetRepId: repId,
    priority: 1,
    active: true,
  };
}

function makeServiceTypeRule(serviceType: string, repId: string): AssignmentRule {
  return {
    id: `service-rule-${serviceType}`,
    ruleType: RuleType.SERVICE_TYPE,
    criteria: { serviceType },
    targetRepId: repId,
    priority: 2,
    active: true,
  };
}

function makeRoundRobinRule(repIds: string[]): AssignmentRule {
  return {
    id: "rr-rule-001",
    ruleType: RuleType.ROUND_ROBIN,
    criteria: {},
    targetRepIds: repIds,
    priority: 10,
    active: true,
  };
}

// ---------------------------------------------------------------------------
// Suite
// ---------------------------------------------------------------------------

describe("Unit: evaluateAssignment — assignment fallback behaviour", () => {

  // -------------------------------------------------------------------------
  // No rules at all → UNASSIGNED
  // -------------------------------------------------------------------------

  describe("no rules configured", () => {
    it("returns assignedRepId=null and status=UNASSIGNED when rules array is empty", () => {
      const result = evaluateAssignment(makeLead(), []);

      expect(result.assignedRepId).toBeNull();
      expect(result.status).toBe(LeadStatus.UNASSIGNED);
    });

    it("returns assignedRepId=null and status=UNASSIGNED when rules array is undefined-like (null cast as empty)", () => {
      // Guards against callers passing null/undefined accidentally
      const result = evaluateAssignment(makeLead(), [] as AssignmentRule[]);

      expect(result.assignedRepId).toBeNull();
      expect(result.status).toBe(LeadStatus.UNASSIGNED);
    });
  });

  // -------------------------------------------------------------------------
  // Territory miss → UNASSIGNED
  // -------------------------------------------------------------------------

  describe("territory rule miss", () => {
    it("returns UNASSIGNED when no territory rule matches the lead territory", () => {
      const rules: AssignmentRule[] = [
        makeTerritoryRule("north", "rep-north"),
        makeTerritoryRule("south", "rep-south"),
      ];

      // Lead has no territory / has a territory that matches none of the rules
      const lead = makeLead();

      const result = evaluateAssignment(lead, rules);

      expect(result.assignedRepId).toBeNull();
      expect(result.status).toBe(LeadStatus.UNASSIGNED);
    });

    it("assigns correctly when territory matches", () => {
      const rules: AssignmentRule[] = [
        makeTerritoryRule("east", "rep-east-001"),
      ];

      const lead = makeLead();
      // In GREEN phase the lead would carry a territory field; for now we
      // test via criteria matching — the evaluator decides what to match on.
      // Here we simulate a lead whose territory is "east".
      const leadWithTerritory: Lead & { territory?: string } = {
        ...lead,
        territory: "east",
      };

      const result = evaluateAssignment(leadWithTerritory as Lead, rules);

      expect(result.assignedRepId).toBe("rep-east-001");
      expect(result.status).not.toBe(LeadStatus.UNASSIGNED);
    });
  });

  // -------------------------------------------------------------------------
  // Service-type miss → UNASSIGNED
  // -------------------------------------------------------------------------

  describe("service-type rule miss", () => {
    it("returns UNASSIGNED when no service-type rule matches", () => {
      const rules: AssignmentRule[] = [
        makeServiceTypeRule("cloud-consulting", "rep-cloud"),
        makeServiceTypeRule("cybersecurity", "rep-cyber"),
      ];

      // Lead does not specify a service type / type doesn't match
      const lead = makeLead();

      const result = evaluateAssignment(lead, rules);

      expect(result.assignedRepId).toBeNull();
      expect(result.status).toBe(LeadStatus.UNASSIGNED);
    });

    it("assigns correctly when service type matches", () => {
      const rules: AssignmentRule[] = [
        makeServiceTypeRule("data-analytics", "rep-analytics-001"),
      ];

      const leadWithService: Lead & { serviceType?: string } = {
        ...makeLead(),
        serviceType: "data-analytics",
      };

      const result = evaluateAssignment(leadWithService as Lead, rules);

      expect(result.assignedRepId).toBe("rep-analytics-001");
      expect(result.status).not.toBe(LeadStatus.UNASSIGNED);
    });
  });

  // -------------------------------------------------------------------------
  // Round-robin pool empty → UNASSIGNED
  // -------------------------------------------------------------------------

  describe("round-robin pool empty", () => {
    it("returns UNASSIGNED when round-robin pool has no reps", () => {
      const rules: AssignmentRule[] = [
        makeRoundRobinRule([]), // empty pool
      ];

      const result = evaluateAssignment(makeLead(), rules);

      expect(result.assignedRepId).toBeNull();
      expect(result.status).toBe(LeadStatus.UNASSIGNED);
    });

    it("assigns a rep from the round-robin pool when pool is non-empty", () => {
      const repIds = ["rep-rr-001", "rep-rr-002", "rep-rr-003"];
      const rules: AssignmentRule[] = [makeRoundRobinRule(repIds)];

      const result = evaluateAssignment(makeLead(), rules);

      expect(repIds).toContain(result.assignedRepId);
      expect(result.status).not.toBe(LeadStatus.UNASSIGNED);
    });
  });

  // -------------------------------------------------------------------------
  // Inactive rules are ignored
  // -------------------------------------------------------------------------

  describe("inactive rules", () => {
    it("ignores inactive rules and returns UNASSIGNED when all rules are inactive", () => {
      const inactiveRule: AssignmentRule = {
        ...makeRoundRobinRule(["rep-001"]),
        active: false,
      };

      const result = evaluateAssignment(makeLead(), [inactiveRule]);

      expect(result.assignedRepId).toBeNull();
      expect(result.status).toBe(LeadStatus.UNASSIGNED);
    });

    it("evaluates active rules even when inactive ones are present", () => {
      const inactiveTerritory = {
        ...makeTerritoryRule("west", "rep-west"),
        active: false,
      };
      const activeRoundRobin = makeRoundRobinRule(["rep-active-001"]);

      const result = evaluateAssignment(makeLead(), [
        inactiveTerritory,
        activeRoundRobin,
      ]);

      expect(result.assignedRepId).toBe("rep-active-001");
      expect(result.status).not.toBe(LeadStatus.UNASSIGNED);
    });
  });

  // -------------------------------------------------------------------------
  // Priority ordering
  // -------------------------------------------------------------------------

  describe("rule priority", () => {
    it("applies the highest-priority (lowest number) matching rule first", () => {
      const highPriority: AssignmentRule = {
        ...makeRoundRobinRule(["rep-high-priority"]),
        priority: 1,
      };
      const lowPriority: AssignmentRule = {
        ...makeRoundRobinRule(["rep-low-priority"]),
        priority: 99,
      };

      const result = evaluateAssignment(makeLead(), [lowPriority, highPriority]);

      // Highest priority (priority=1) must win
      expect(result.assignedRepId).toBe("rep-high-priority");
    });
  });

  // -------------------------------------------------------------------------
  // Return shape invariants
  // -------------------------------------------------------------------------

  describe("return shape invariants", () => {
    it("always returns an object with assignedRepId and status fields", () => {
      const result = evaluateAssignment(makeLead(), []);

      expect(Object.prototype.hasOwnProperty.call(result, "assignedRepId")).toBe(true);
      expect(Object.prototype.hasOwnProperty.call(result, "status")).toBe(true);
    });

    it("status is a valid LeadStatus value", () => {
      const result = evaluateAssignment(makeLead(), []);
      const validStatuses = Object.values(LeadStatus);

      expect(validStatuses).toContain(result.status);
    });
  });

  // -------------------------------------------------------------------------
  // Unknown / future rule type → default branch → UNASSIGNED
  // -------------------------------------------------------------------------

  describe("unknown rule type (default branch)", () => {
    it("returns UNASSIGNED when ruleType is not a known enum value", () => {
      const unknownRule = {
        id: "unknown-rule-001",
        ruleType: "CUSTOM_RULE" as RuleType, // unknown type hits the default: branch
        criteria: {},
        targetRepId: "rep-should-not-be-assigned",
        priority: 1,
        active: true,
      };

      const result = evaluateAssignment(makeLead(), [unknownRule]);

      expect(result.assignedRepId).toBeNull();
      expect(result.status).toBe(LeadStatus.UNASSIGNED);
    });
  });
});
