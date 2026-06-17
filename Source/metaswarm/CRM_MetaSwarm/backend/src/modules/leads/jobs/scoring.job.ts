/**
 * Bulk scoring recalculation job.
 *
 * processScoringJob is the worker function that processes leads in batches.
 * In production it would be called by the Bull worker; here it is exported
 * so it can be unit-tested in isolation.
 */

export interface ScoringJobResult {
  batches: number;
  processed: number;
}

/**
 * Process a set of leads in fixed-size batches.
 *
 * @param batchSize - Number of leads per batch (e.g. 500)
 * @param leads     - All leads to process
 * @returns         - Count of batches created and total leads processed
 */
export function processScoringJob(
  batchSize: number,
  leads: unknown[]
): Promise<ScoringJobResult> {
  const batches: unknown[][] = [];

  for (let i = 0; i < leads.length; i += batchSize) {
    batches.push(leads.slice(i, i + batchSize));
  }

  // Each batch would normally re-score its leads and persist the results.
  // This stub returns the structural result so the queue worker can log it.
  return Promise.resolve({ batches: batches.length, processed: leads.length });
}
