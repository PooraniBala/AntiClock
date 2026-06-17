/**
 * Unit tests: scoring engine — pure function
 *
 * RED PHASE — lead.scoring.ts does not exist yet (WU-009).
 * All tests are expected to FAIL until the scoring module is implemented.
 *
 * FR-008  Configurable scoring engine with weights per criterion
 * FR-009  Automatic numeric score calculation
 * FR-010  MQL/SQL/Unqualified categorisation based on thresholds
 * FR-011  BANT fields contribute to lead score
 */

import { QualificationStage } from "../types/lead.types";

// Module now implemented in WU-009 — no mock needed; import the real function.

// eslint-disable-next-line @typescript-eslint/no-var-requires
const { scoreLead } = require("../modules/leads/lead.scoring") as {
  scoreLead: (
    lead: Record<string, unknown>,
    config: ScoringCriteria[]
  ) => ScoringResult;
};

// ---------------------------------------------------------------------------
// Types (mirrors WU-009 interface definitions)
// ---------------------------------------------------------------------------

interface ScoringCriteria {
  criterionName: string;
  weight: number;
  mqlThreshold: number;
  sqlThreshold: number;
}

interface ScoringResult {
  score: number;
  qualificationStage: QualificationStage;
}

// ---------------------------------------------------------------------------
// Test helpers
// ---------------------------------------------------------------------------

// makeConfig is intentionally kept for documentation purposes; individual tests
// build their own configs to keep each test self-contained and explicit.
function _makeConfig(overrides: Partial<ScoringCriteria>[] = []): ScoringCriteria[] {
  const defaults: ScoringCriteria[] = [
    { criterionName: "company_size", weight: 10, mqlThreshold: 30, sqlThreshold: 60 },
    { criterionName: "industry",     weight: 10, mqlThreshold: 30, sqlThreshold: 60 },
    { criterionName: "bant_budget",  weight: 20, mqlThreshold: 30, sqlThreshold: 60 },
    { criterionName: "bant_authority", weight: 15, mqlThreshold: 30, sqlThreshold: 60 },
    { criterionName: "bant_need",    weight: 15, mqlThreshold: 30, sqlThreshold: 60 },
    { criterionName: "bant_timeline", weight: 15, mqlThreshold: 30, sqlThreshold: 60 },
    { criterionName: "engagement_level", weight: 15, mqlThreshold: 30, sqlThreshold: 60 },
  ];
  return overrides.length > 0
    ? overrides.map((o, i) => ({ ...defaults[i % defaults.length], ...o }))
    : defaults;
}
void _makeConfig; // suppress unused-variable lint warning; helper reserved for WU-009 green phase

function makeLead(overrides: Record<string, unknown> = {}): Record<string, unknown> {
  return {
    id: "lead-001",
    firstName: "Alice",
    lastName: "Smith",
    email: "alice@example.com",
    companyName: "",
    bant: {},
    leadScore: 0,
    qualificationStage: QualificationStage.NEW,
    ...overrides,
  };
}

// ---------------------------------------------------------------------------
// Tests
// ---------------------------------------------------------------------------

describe("scoreLead", () => {
  it("returns score 0 and UNQUALIFIED when no criteria match", () => {
    const lead = makeLead({ companyName: "", bant: {} });
    const config: ScoringCriteria[] = [
      { criterionName: "company_size", weight: 10, mqlThreshold: 30, sqlThreshold: 60 },
      { criterionName: "bant_budget",  weight: 20, mqlThreshold: 30, sqlThreshold: 60 },
    ];

    const result = scoreLead(lead, config);

    expect(result.score).toBe(0);
    expect(result.qualificationStage).toBe(QualificationStage.UNQUALIFIED);
  });

  it("awards weight for filled bant.budget", () => {
    const lead = makeLead({ bant: { budget: "$10k" } });
    const config: ScoringCriteria[] = [
      { criterionName: "bant_budget", weight: 20, mqlThreshold: 30, sqlThreshold: 60 },
    ];

    const result = scoreLead(lead, config);

    expect(result.score).toBe(20);
  });

  it("awards weight for filled bant.authority, bant.need, bant.timeline", () => {
    const lead = makeLead({
      bant: { authority: "VP", need: "CRM", timeline: "Q1" },
    });
    const config: ScoringCriteria[] = [
      { criterionName: "bant_authority", weight: 15, mqlThreshold: 30, sqlThreshold: 60 },
      { criterionName: "bant_need",      weight: 15, mqlThreshold: 30, sqlThreshold: 60 },
      { criterionName: "bant_timeline",  weight: 15, mqlThreshold: 30, sqlThreshold: 60 },
    ];

    const result = scoreLead(lead, config);

    expect(result.score).toBe(45);
  });

  it("awards weight for company_size when companyName is present", () => {
    const lead = makeLead({ companyName: "Acme Corp" });
    const config: ScoringCriteria[] = [
      { criterionName: "company_size", weight: 10, mqlThreshold: 30, sqlThreshold: 60 },
    ];

    const result = scoreLead(lead, config);

    expect(result.score).toBe(10);
  });

  it("categorises as MQL when score reaches mqlThreshold", () => {
    // budget(20) + authority(10) = 30 = mqlThreshold
    const lead = makeLead({ bant: { budget: "$5k", authority: "Director" } });
    const config: ScoringCriteria[] = [
      { criterionName: "bant_budget",    weight: 20, mqlThreshold: 30, sqlThreshold: 60 },
      { criterionName: "bant_authority", weight: 10, mqlThreshold: 30, sqlThreshold: 60 },
    ];

    const result = scoreLead(lead, config);

    expect(result.score).toBe(30);
    expect(result.qualificationStage).toBe(QualificationStage.MQL);
  });

  it("categorises as SQL when score reaches sqlThreshold", () => {
    // budget(30) + authority(30) = 60 = sqlThreshold
    const lead = makeLead({ bant: { budget: "$50k", authority: "C-Level" } });
    const config: ScoringCriteria[] = [
      { criterionName: "bant_budget",    weight: 30, mqlThreshold: 30, sqlThreshold: 60 },
      { criterionName: "bant_authority", weight: 30, mqlThreshold: 30, sqlThreshold: 60 },
    ];

    const result = scoreLead(lead, config);

    expect(result.score).toBe(60);
    expect(result.qualificationStage).toBe(QualificationStage.SQL);
  });

  it("categorises as UNQUALIFIED when score is below mqlThreshold", () => {
    const lead = makeLead({ bant: { budget: "$1k" } });
    const config: ScoringCriteria[] = [
      { criterionName: "bant_budget", weight: 10, mqlThreshold: 30, sqlThreshold: 60 },
    ];

    const result = scoreLead(lead, config);

    expect(result.score).toBe(10);
    expect(result.qualificationStage).toBe(QualificationStage.UNQUALIFIED);
  });

  it("empty bant fields contribute 0 to score", () => {
    const lead = makeLead({ bant: { budget: "", authority: "", need: "", timeline: "" } });
    const config: ScoringCriteria[] = [
      { criterionName: "bant_budget",    weight: 20, mqlThreshold: 30, sqlThreshold: 60 },
      { criterionName: "bant_authority", weight: 15, mqlThreshold: 30, sqlThreshold: 60 },
      { criterionName: "bant_need",      weight: 15, mqlThreshold: 30, sqlThreshold: 60 },
      { criterionName: "bant_timeline",  weight: 15, mqlThreshold: 30, sqlThreshold: 60 },
    ];

    const result = scoreLead(lead, config);

    expect(result.score).toBe(0);
  });

  it("unknown criterionName contributes 0", () => {
    const lead = makeLead({ companyName: "ACME", bant: { budget: "$10k" } });
    const config: ScoringCriteria[] = [
      { criterionName: "unknown_criterion", weight: 99, mqlThreshold: 30, sqlThreshold: 60 },
    ];

    const result = scoreLead(lead, config);

    expect(result.score).toBe(0);
  });

  it("scores are additive across multiple matching criteria", () => {
    const lead = makeLead({
      companyName: "BigCorp",
      bant: { budget: "$100k", authority: "CEO", need: "Automation", timeline: "ASAP" },
    });
    const config: ScoringCriteria[] = [
      { criterionName: "company_size",   weight: 10, mqlThreshold: 30, sqlThreshold: 60 },
      { criterionName: "bant_budget",    weight: 20, mqlThreshold: 30, sqlThreshold: 60 },
      { criterionName: "bant_authority", weight: 15, mqlThreshold: 30, sqlThreshold: 60 },
      { criterionName: "bant_need",      weight: 15, mqlThreshold: 30, sqlThreshold: 60 },
      { criterionName: "bant_timeline",  weight: 15, mqlThreshold: 30, sqlThreshold: 60 },
    ];

    const result = scoreLead(lead, config);

    expect(result.score).toBe(75); // 10+20+15+15+15
    expect(result.qualificationStage).toBe(QualificationStage.SQL);
  });

  it("returns qualificationStage NEW when config is empty", () => {
    const lead = makeLead();
    const config: ScoringCriteria[] = [];

    const result = scoreLead(lead, config);

    expect(result.score).toBe(0);
    expect(result.qualificationStage).toBe(QualificationStage.NEW);
  });
});
