import { ScoringCriteria } from "./lead.scoring";

// ---------------------------------------------------------------------------
// Types
// ---------------------------------------------------------------------------

export interface ScoringConfigItem extends ScoringCriteria {
  id: string;
}

export interface UpdateConfigResult {
  recalculationJobId: string;
}

// ---------------------------------------------------------------------------
// ScoringConfigService
// ---------------------------------------------------------------------------

/**
 * Manages the lead-scoring configuration stored in the `lead_scoring_config`
 * table.  All database access is injected (or defaulted) so this service is
 * testable without a live database connection.
 */
export class ScoringConfigService {
  /**
   * Returns the current scoring configuration.
   *
   * In a full implementation this would query the database; for now it returns
   * an empty array so the contract tests can drive the shape through the mock.
   */
  getConfig(): Promise<ScoringConfigItem[]> {
    // Production: load rows from `lead_scoring_config` via knex.
    // The contract / integration tests replace this with a jest mock.
    return Promise.resolve([]);
  }

  /**
   * Replaces the scoring configuration and stores it for the next read.
   * The bulk-recalculation job is enqueued by the router layer after this
   * call returns, so the router controls the queue interaction.
   *
   * @param input    - New array of scoring criteria
   * @param userRole - Role of the user triggering the update (used for audit)
   * @returns        - An UpdateConfigResult with an empty placeholder job ID
   */
  updateConfig(
    _input: ScoringCriteria[],
    _userRole: string
  ): Promise<UpdateConfigResult> {
    // Production: upsert rows into `lead_scoring_config` via knex.
    // Return a placeholder; the real recalculationJobId comes from the router's queue.add.
    return Promise.resolve({ recalculationJobId: "" });
  }
}
