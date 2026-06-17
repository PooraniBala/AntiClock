// Mock ioredis and bull BEFORE importing the module under test.
// Jest hoists jest.mock() calls so these run before any imports.
jest.mock("ioredis", () => {
  return jest.fn().mockImplementation(() => ({
    // minimal stub — Bull only needs a connection object
  }));
});

jest.mock("bull", () => {
  return jest.fn().mockImplementation((name: string, opts: unknown) => ({ name, opts }));
});

describe("queues config", () => {
  const ORIGINAL_REDIS_URL = process.env["REDIS_URL"];

  beforeEach(() => {
    jest.resetModules();
    jest.clearAllMocks(); // reset mock.calls counts between tests
  });

  afterEach(() => {
    if (ORIGINAL_REDIS_URL === undefined) {
      delete process.env["REDIS_URL"];
    } else {
      process.env["REDIS_URL"] = ORIGINAL_REDIS_URL;
    }
  });

  it("throws a descriptive error when REDIS_URL is not set", async () => {
    delete process.env["REDIS_URL"];
    await expect(import("../../config/queues")).rejects.toThrow(
      "REDIS_URL environment variable is required"
    );
  });

  it("creates leadScoringQueue with the correct name", async () => {
    process.env["REDIS_URL"] = "redis://localhost:6379";
    const mod = await import("../../config/queues");
    expect(mod.leadScoringQueue).toBeDefined();
    const MockBull = jest.requireMock("bull") as jest.Mock;
    expect(MockBull.mock.calls[0][0]).toBe("lead-scoring");
  });

  it("creates leadImportQueue with the correct name", async () => {
    process.env["REDIS_URL"] = "redis://localhost:6379";
    const mod = await import("../../config/queues");
    expect(mod.leadImportQueue).toBeDefined();
    const MockBull = jest.requireMock("bull") as jest.Mock;
    expect(MockBull.mock.calls[1][0]).toBe("lead-import");
  });

  it("passes a Redis connection via createClient factory to both queues", async () => {
    process.env["REDIS_URL"] = "redis://localhost:6379";
    await import("../../config/queues");
    const MockRedis = jest.requireMock("ioredis") as jest.Mock;
    const MockBull = jest.requireMock("bull") as jest.Mock;

    // ioredis constructor called once per createClient invocation at module load
    // (Bull mock doesn't call createClient, so we invoke it manually)
    const bullCalls = MockBull.mock.calls as [string, { createClient: (t: string) => unknown }][];
    expect(bullCalls).toHaveLength(2);

    // Invoke createClient to exercise line 18 and verify ioredis is used
    const createClient = bullCalls[0][1].createClient;
    expect(typeof createClient).toBe("function");
    createClient("client");
    expect(MockRedis).toHaveBeenCalledWith("redis://localhost:6379");

    bullCalls.forEach(([, opts]) => {
      expect(opts).toHaveProperty("createClient");
    });
  });
});
