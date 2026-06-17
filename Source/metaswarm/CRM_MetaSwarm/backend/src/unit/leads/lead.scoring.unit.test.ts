/**
 * Unit tests for the scoreLead pure function.
 * This file imports the real implementation (no virtual mock) to achieve
 * 100% coverage of lead.scoring.ts.
 */

import { scoreLead } from "../../modules/leads/lead.scoring";
import { QualificationStage } from "../../types/lead.types";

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

describe("scoreLead (implementation)", () => {
  it("returns score 0 and NEW when config is empty", () => {
    const result = scoreLead(makeLead(), []);
    expect(result.score).toBe(0);
    expect(result.qualificationStage).toBe(QualificationStage.NEW);
  });

  it("returns score 0 and UNQUALIFIED when no criteria match", () => {
    const lead = makeLead({ companyName: "", bant: {} });
    const config = [
      { criterionName: "company_size", weight: 10, mqlThreshold: 30, sqlThreshold: 60 },
      { criterionName: "bant_budget", weight: 20, mqlThreshold: 30, sqlThreshold: 60 },
    ];
    const result = scoreLead(lead, config);
    expect(result.score).toBe(0);
    expect(result.qualificationStage).toBe(QualificationStage.UNQUALIFIED);
  });

  it("awards weight for filled bant.budget", () => {
    const lead = makeLead({ bant: { budget: "$10k" } });
    const config = [{ criterionName: "bant_budget", weight: 20, mqlThreshold: 30, sqlThreshold: 60 }];
    const result = scoreLead(lead, config);
    expect(result.score).toBe(20);
  });

  it("awards weight for filled bant.authority", () => {
    const lead = makeLead({ bant: { authority: "VP" } });
    const config = [{ criterionName: "bant_authority", weight: 15, mqlThreshold: 30, sqlThreshold: 60 }];
    const result = scoreLead(lead, config);
    expect(result.score).toBe(15);
  });

  it("awards weight for filled bant.need", () => {
    const lead = makeLead({ bant: { need: "CRM" } });
    const config = [{ criterionName: "bant_need", weight: 15, mqlThreshold: 30, sqlThreshold: 60 }];
    const result = scoreLead(lead, config);
    expect(result.score).toBe(15);
  });

  it("awards weight for filled bant.timeline", () => {
    const lead = makeLead({ bant: { timeline: "Q1" } });
    const config = [{ criterionName: "bant_timeline", weight: 15, mqlThreshold: 30, sqlThreshold: 60 }];
    const result = scoreLead(lead, config);
    expect(result.score).toBe(15);
  });

  it("awards weight for company_size when companyName is present", () => {
    const lead = makeLead({ companyName: "Acme Corp" });
    const config = [{ criterionName: "company_size", weight: 10, mqlThreshold: 30, sqlThreshold: 60 }];
    const result = scoreLead(lead, config);
    expect(result.score).toBe(10);
  });

  it("awards weight for industry when companyName is present", () => {
    const lead = makeLead({ companyName: "Acme Corp" });
    const config = [{ criterionName: "industry", weight: 10, mqlThreshold: 30, sqlThreshold: 60 }];
    const result = scoreLead(lead, config);
    expect(result.score).toBe(10);
  });

  it("awards weight for engagement_level always", () => {
    const lead = makeLead();
    const config = [{ criterionName: "engagement_level", weight: 15, mqlThreshold: 30, sqlThreshold: 60 }];
    const result = scoreLead(lead, config);
    expect(result.score).toBe(15);
  });

  it("unknown criterionName contributes 0", () => {
    const lead = makeLead({ companyName: "ACME", bant: { budget: "$10k" } });
    const config = [{ criterionName: "unknown_criterion", weight: 99, mqlThreshold: 30, sqlThreshold: 60 }];
    const result = scoreLead(lead, config);
    expect(result.score).toBe(0);
  });

  it("categorises as MQL when score reaches mqlThreshold", () => {
    const lead = makeLead({ bant: { budget: "$5k", authority: "Director" } });
    const config = [
      { criterionName: "bant_budget", weight: 20, mqlThreshold: 30, sqlThreshold: 60 },
      { criterionName: "bant_authority", weight: 10, mqlThreshold: 30, sqlThreshold: 60 },
    ];
    const result = scoreLead(lead, config);
    expect(result.score).toBe(30);
    expect(result.qualificationStage).toBe(QualificationStage.MQL);
  });

  it("categorises as SQL when score reaches sqlThreshold", () => {
    const lead = makeLead({ bant: { budget: "$50k", authority: "C-Level" } });
    const config = [
      { criterionName: "bant_budget", weight: 30, mqlThreshold: 30, sqlThreshold: 60 },
      { criterionName: "bant_authority", weight: 30, mqlThreshold: 30, sqlThreshold: 60 },
    ];
    const result = scoreLead(lead, config);
    expect(result.score).toBe(60);
    expect(result.qualificationStage).toBe(QualificationStage.SQL);
  });

  it("categorises as UNQUALIFIED when score is below mqlThreshold", () => {
    const lead = makeLead({ bant: { budget: "$1k" } });
    const config = [{ criterionName: "bant_budget", weight: 10, mqlThreshold: 30, sqlThreshold: 60 }];
    const result = scoreLead(lead, config);
    expect(result.score).toBe(10);
    expect(result.qualificationStage).toBe(QualificationStage.UNQUALIFIED);
  });

  it("empty bant fields contribute 0 to score", () => {
    const lead = makeLead({
      bant: { budget: "", authority: "", need: "", timeline: "" },
    });
    const config = [
      { criterionName: "bant_budget", weight: 20, mqlThreshold: 30, sqlThreshold: 60 },
      { criterionName: "bant_authority", weight: 15, mqlThreshold: 30, sqlThreshold: 60 },
      { criterionName: "bant_need", weight: 15, mqlThreshold: 30, sqlThreshold: 60 },
      { criterionName: "bant_timeline", weight: 15, mqlThreshold: 30, sqlThreshold: 60 },
    ];
    const result = scoreLead(lead, config);
    expect(result.score).toBe(0);
  });

  it("scores are additive across multiple matching criteria", () => {
    const lead = makeLead({
      companyName: "BigCorp",
      bant: { budget: "$100k", authority: "CEO", need: "Automation", timeline: "ASAP" },
    });
    const config = [
      { criterionName: "company_size", weight: 10, mqlThreshold: 30, sqlThreshold: 60 },
      { criterionName: "bant_budget", weight: 20, mqlThreshold: 30, sqlThreshold: 60 },
      { criterionName: "bant_authority", weight: 15, mqlThreshold: 30, sqlThreshold: 60 },
      { criterionName: "bant_need", weight: 15, mqlThreshold: 30, sqlThreshold: 60 },
      { criterionName: "bant_timeline", weight: 15, mqlThreshold: 30, sqlThreshold: 60 },
    ];
    const result = scoreLead(lead, config);
    expect(result.score).toBe(75);
    expect(result.qualificationStage).toBe(QualificationStage.SQL);
  });

  it("handles lead with undefined bant gracefully", () => {
    const lead = makeLead({ bant: undefined });
    const config = [{ criterionName: "bant_budget", weight: 20, mqlThreshold: 30, sqlThreshold: 60 }];
    const result = scoreLead(lead, config);
    expect(result.score).toBe(0);
  });
});
