import {
  LeadSource,
  QualificationStage,
  LeadStatus,
  LeadActionType,
  EntityType,
  RuleType,
} from "../../types/lead.types";

describe("LeadSource enum", () => {
  it("has all expected values", () => {
    expect(LeadSource.WEBSITE).toBe("WEBSITE");
    expect(LeadSource.REFERRAL).toBe("REFERRAL");
    expect(LeadSource.COLD_OUTREACH).toBe("COLD_OUTREACH");
    expect(LeadSource.SOCIAL_MEDIA).toBe("SOCIAL_MEDIA");
    expect(LeadSource.EVENT).toBe("EVENT");
    expect(LeadSource.PAID_AD).toBe("PAID_AD");
    expect(LeadSource.PARTNER).toBe("PARTNER");
    expect(LeadSource.OTHER).toBe("OTHER");
  });

  it("has exactly 8 members", () => {
    const values = Object.values(LeadSource);
    expect(values).toHaveLength(8);
  });
});

describe("QualificationStage enum", () => {
  it("has all expected values", () => {
    expect(QualificationStage.NEW).toBe("NEW");
    expect(QualificationStage.MQL).toBe("MQL");
    expect(QualificationStage.SQL).toBe("SQL");
    expect(QualificationStage.UNQUALIFIED).toBe("UNQUALIFIED");
    expect(QualificationStage.CONVERTED).toBe("CONVERTED");
  });

  it("has exactly 5 members", () => {
    const values = Object.values(QualificationStage);
    expect(values).toHaveLength(5);
  });
});

describe("LeadStatus enum", () => {
  it("has all expected values", () => {
    expect(LeadStatus.ACTIVE).toBe("ACTIVE");
    expect(LeadStatus.INCOMPLETE).toBe("INCOMPLETE");
    expect(LeadStatus.CONVERTED).toBe("CONVERTED");
    expect(LeadStatus.ARCHIVED).toBe("ARCHIVED");
    expect(LeadStatus.UNASSIGNED).toBe("UNASSIGNED");
  });

  it("has exactly 5 members", () => {
    const values = Object.values(LeadStatus);
    expect(values).toHaveLength(5);
  });
});

describe("LeadActionType enum", () => {
  it("has all expected values", () => {
    expect(LeadActionType.CREATED).toBe("CREATED");
    expect(LeadActionType.STAGE_CHANGED).toBe("STAGE_CHANGED");
    expect(LeadActionType.SCORE_UPDATED).toBe("SCORE_UPDATED");
    expect(LeadActionType.MERGED).toBe("MERGED");
    expect(LeadActionType.CONVERTED).toBe("CONVERTED");
    expect(LeadActionType.NOTE).toBe("NOTE");
    expect(LeadActionType.EMAIL).toBe("EMAIL");
    expect(LeadActionType.CALL).toBe("CALL");
    expect(LeadActionType.ASSIGNED).toBe("ASSIGNED");
  });

  it("has exactly 9 members", () => {
    const values = Object.values(LeadActionType);
    expect(values).toHaveLength(9);
  });
});

describe("EntityType enum", () => {
  it("has all expected values", () => {
    expect(EntityType.ACCOUNT).toBe("ACCOUNT");
    expect(EntityType.CONTACT).toBe("CONTACT");
  });

  it("has exactly 2 members", () => {
    const values = Object.values(EntityType);
    expect(values).toHaveLength(2);
  });
});

describe("RuleType enum", () => {
  it("has all expected values", () => {
    expect(RuleType.TERRITORY).toBe("TERRITORY");
    expect(RuleType.SERVICE_TYPE).toBe("SERVICE_TYPE");
    expect(RuleType.ROUND_ROBIN).toBe("ROUND_ROBIN");
  });

  it("has exactly 3 members", () => {
    const values = Object.values(RuleType);
    expect(values).toHaveLength(3);
  });
});
