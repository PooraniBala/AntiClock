import { Lead, LeadStatus, RuleType } from "../../types/lead.types";

// ---------------------------------------------------------------------------
// Types
// ---------------------------------------------------------------------------

export interface AssignmentRule {
  id: string;
  ruleType: RuleType;
  criteria: Record<string, unknown>;
  targetRepId?: string;
  targetRepIds?: string[];
  priority: number;
  active: boolean;
}

export interface AssignmentResult {
  assignedRepId: string | null;
  status: LeadStatus;
}

// ---------------------------------------------------------------------------
// Pure evaluator — no I/O, no side effects
// ---------------------------------------------------------------------------

/**
 * Evaluates assignment rules against a lead and returns the assigned rep or
 * null (unassigned). Rules are evaluated in priority order — lowest priority
 * number wins (highest priority).
 *
 * TERRITORY   — matches lead.territory (or utmParams.territory / companyName)
 * SERVICE_TYPE — matches lead.serviceType (or utmParams.service_type)
 * ROUND_ROBIN — picks first rep from targetRepIds pool
 *
 * Returns { assignedRepId: null, status: UNASSIGNED } when:
 *   - rules array is empty
 *   - no active rule matches
 *   - round-robin pool is empty
 */
export function evaluateAssignment(
  lead: Lead,
  rules: AssignmentRule[]
): AssignmentResult {
  const UNASSIGNED_RESULT: AssignmentResult = {
    assignedRepId: null,
    status: LeadStatus.UNASSIGNED,
  };

  if (!rules || rules.length === 0) {
    return UNASSIGNED_RESULT;
  }

  // Filter to active rules only, then sort by priority ascending (lowest = highest priority).
  const activeRules = rules
    .filter((r) => r.active)
    .sort((a, b) => a.priority - b.priority);

  for (const rule of activeRules) {
    const result = evaluateRule(lead, rule);
    if (result !== null) {
      return { assignedRepId: result, status: LeadStatus.ACTIVE };
    }
  }

  return UNASSIGNED_RESULT;
}

// ---------------------------------------------------------------------------
// Per-rule evaluators
// ---------------------------------------------------------------------------

function evaluateRule(
  lead: Lead,
  rule: AssignmentRule
): string | null {
  switch (rule.ruleType) {
    case RuleType.TERRITORY:
      return evaluateTerritoryRule(lead, rule);
    case RuleType.SERVICE_TYPE:
      return evaluateServiceTypeRule(lead, rule);
    case RuleType.ROUND_ROBIN:
      return evaluateRoundRobinRule(rule);
    default:
      return null;
  }
}

function evaluateTerritoryRule(
  lead: Lead,
  rule: AssignmentRule
): string | null {
  const ruleTerritory = rule.criteria["territory"] as string | undefined;
  if (!ruleTerritory) return null;

  // Check lead.territory (extension field used in tests) or utmParams.territory
  const extLead = lead as Lead & { territory?: string };
  const leadTerritory =
    extLead.territory ??
    lead.utmParams?.["territory"] ??
    undefined;

  if (leadTerritory && leadTerritory === ruleTerritory) {
    return rule.targetRepId ?? null;
  }

  return null;
}

function evaluateServiceTypeRule(
  lead: Lead,
  rule: AssignmentRule
): string | null {
  const ruleServiceType = rule.criteria["serviceType"] as string | undefined;
  if (!ruleServiceType) return null;

  // Check lead.serviceType (extension field used in tests) or utmParams.service_type
  const extLead = lead as Lead & { serviceType?: string };
  const leadServiceType =
    extLead.serviceType ??
    lead.utmParams?.["service_type"] ??
    undefined;

  if (leadServiceType && leadServiceType === ruleServiceType) {
    return rule.targetRepId ?? null;
  }

  return null;
}

function evaluateRoundRobinRule(rule: AssignmentRule): string | null {
  const pool = rule.targetRepIds;
  if (!pool || pool.length === 0) return null;
  // Pure function: always pick first rep from pool.
  // In production the caller tracks currentIndex in DB; here we use index 0.
  return pool[0] ?? null;
}
