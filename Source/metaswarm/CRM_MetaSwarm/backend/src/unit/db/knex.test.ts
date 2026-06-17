jest.mock("knex", () => {
  return jest.fn().mockReturnValue({ client: "pg" });
});

describe("knex.ts db module", () => {
  const ORIGINAL_DB_URL = process.env["DATABASE_URL"];

  beforeEach(() => {
    jest.resetModules();
    jest.clearAllMocks();
  });

  afterEach(() => {
    if (ORIGINAL_DB_URL === undefined) {
      delete process.env["DATABASE_URL"];
    } else {
      process.env["DATABASE_URL"] = ORIGINAL_DB_URL;
    }
  });

  it("throws a descriptive error when DATABASE_URL is not set", async () => {
    delete process.env["DATABASE_URL"];
    await expect(import("../../db/knex")).rejects.toThrow(
      "DATABASE_URL environment variable is required"
    );
  });

  it("exports a knex instance when DATABASE_URL is set", async () => {
    process.env["DATABASE_URL"] = "postgresql://localhost:5432/test";
    const mod = await import("../../db/knex");
    expect(mod.default).toBeDefined();
    const MockKnex = jest.requireMock("knex") as jest.Mock;
    expect(MockKnex).toHaveBeenCalledWith(
      expect.objectContaining({
        client: "pg",
        connection: "postgresql://localhost:5432/test",
      })
    );
  });
});
