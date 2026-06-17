import {
  createLeadSchema,
  updateLeadSchema,
  mergeLeadSchema,
  importSchema,
} from "../../modules/leads/lead.validator";
import { LeadSource, QualificationStage } from "../../types/lead.types";

describe("createLeadSchema", () => {
  const valid = {
    firstName: "Jane",
    lastName: "Doe",
    email: "jane@example.com",
    leadSource: LeadSource.WEBSITE,
  };

  it("accepts a minimal valid payload", () => {
    expect(() => createLeadSchema.parse(valid)).not.toThrow();
  });

  it("accepts all optional fields", () => {
    expect(() =>
      createLeadSchema.parse({
        ...valid,
        phone: "+919876543210",
        companyName: "Acme",
        jobTitle: "CEO",
        utmParams: { utm_source: "google" },
      })
    ).not.toThrow();
  });

  it("rejects missing firstName", () => {
    const { firstName: _f, ...rest } = valid;
    expect(() => createLeadSchema.parse(rest)).toThrow();
  });

  it("rejects empty firstName", () => {
    expect(() => createLeadSchema.parse({ ...valid, firstName: "" })).toThrow();
  });

  it("rejects missing lastName", () => {
    const { lastName: _l, ...rest } = valid;
    expect(() => createLeadSchema.parse(rest)).toThrow();
  });

  it("rejects invalid email", () => {
    expect(() =>
      createLeadSchema.parse({ ...valid, email: "not-an-email" })
    ).toThrow();
  });

  it("rejects invalid leadSource enum value", () => {
    expect(() =>
      createLeadSchema.parse({ ...valid, leadSource: "UNKNOWN_SOURCE" })
    ).toThrow();
  });

  it("rejects missing leadSource", () => {
    const { leadSource: _s, ...rest } = valid;
    expect(() => createLeadSchema.parse(rest)).toThrow();
  });
});

describe("updateLeadSchema", () => {
  it("accepts an empty object (all fields optional)", () => {
    expect(() => updateLeadSchema.parse({})).not.toThrow();
  });

  it("accepts a partial update with only email", () => {
    expect(() =>
      updateLeadSchema.parse({ email: "new@example.com" })
    ).not.toThrow();
  });

  it("accepts qualificationStage", () => {
    expect(() =>
      updateLeadSchema.parse({ qualificationStage: QualificationStage.MQL })
    ).not.toThrow();
  });

  it("accepts leadScore as a number", () => {
    expect(() => updateLeadSchema.parse({ leadScore: 75 })).not.toThrow();
  });

  it("rejects invalid email when email is provided", () => {
    expect(() =>
      updateLeadSchema.parse({ email: "bad-email" })
    ).toThrow();
  });

  it("rejects invalid qualificationStage enum", () => {
    expect(() =>
      updateLeadSchema.parse({ qualificationStage: "INVALID_STAGE" })
    ).toThrow();
  });
});

describe("mergeLeadSchema", () => {
  it("accepts a valid UUID sourceLeadId", () => {
    expect(() =>
      mergeLeadSchema.parse({ sourceLeadId: "550e8400-e29b-41d4-a716-446655440000" })
    ).not.toThrow();
  });

  it("rejects missing sourceLeadId", () => {
    expect(() => mergeLeadSchema.parse({})).toThrow();
  });

  it("rejects non-UUID sourceLeadId", () => {
    expect(() =>
      mergeLeadSchema.parse({ sourceLeadId: "not-a-uuid" })
    ).toThrow();
  });
});

describe("importSchema", () => {
  it("accepts a minimal valid payload with only fileName", () => {
    expect(() => importSchema.parse({ fileName: "leads.csv" })).not.toThrow();
  });

  it("accepts all optional fields", () => {
    expect(() =>
      importSchema.parse({
        fileName: "leads.csv",
        mimeType: "text/csv",
        rowCount: 100,
      })
    ).not.toThrow();
  });

  it("rejects missing fileName", () => {
    expect(() => importSchema.parse({})).toThrow();
  });

  it("rejects empty fileName", () => {
    expect(() => importSchema.parse({ fileName: "" })).toThrow();
  });

  it("rejects non-integer rowCount", () => {
    expect(() =>
      importSchema.parse({ fileName: "leads.csv", rowCount: 1.5 })
    ).toThrow();
  });

  it("rejects zero rowCount (must be positive)", () => {
    expect(() =>
      importSchema.parse({ fileName: "leads.csv", rowCount: 0 })
    ).toThrow();
  });

  it("rejects negative rowCount", () => {
    expect(() =>
      importSchema.parse({ fileName: "leads.csv", rowCount: -1 })
    ).toThrow();
  });
});
