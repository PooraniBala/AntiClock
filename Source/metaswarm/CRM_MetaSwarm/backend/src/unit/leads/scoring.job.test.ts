/**
 * Unit tests for the processScoringJob Bull worker function.
 */

import { processScoringJob } from "../../modules/leads/jobs/scoring.job";

describe("processScoringJob", () => {
  it("returns 0 batches and 0 processed for empty leads array", async () => {
    const result = await processScoringJob(500, []);
    expect(result.batches).toBe(0);
    expect(result.processed).toBe(0);
  });

  it("returns 1 batch when leads count is less than batchSize", async () => {
    const leads = Array.from({ length: 100 }, (_, i) => ({ id: `lead-${i}` }));
    const result = await processScoringJob(500, leads);
    expect(result.batches).toBe(1);
    expect(result.processed).toBe(100);
  });

  it("returns correct batch count for exactly batchSize leads", async () => {
    const leads = Array.from({ length: 500 }, (_, i) => ({ id: `lead-${i}` }));
    const result = await processScoringJob(500, leads);
    expect(result.batches).toBe(1);
    expect(result.processed).toBe(500);
  });

  it("processes 1250 leads in 3 batches of 500", async () => {
    const leads = Array.from({ length: 1250 }, (_, i) => ({ id: `lead-${i}` }));
    const result = await processScoringJob(500, leads);
    expect(result.batches).toBe(3);
    expect(result.processed).toBe(1250);
  });

  it("processes leads in batches of custom size", async () => {
    const leads = Array.from({ length: 10 }, (_, i) => ({ id: `lead-${i}` }));
    const result = await processScoringJob(3, leads);
    // 10 / 3 = 4 batches (3, 3, 3, 1)
    expect(result.batches).toBe(4);
    expect(result.processed).toBe(10);
  });
});
