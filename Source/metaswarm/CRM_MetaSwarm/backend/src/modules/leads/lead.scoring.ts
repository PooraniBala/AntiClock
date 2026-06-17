import { QualificationStage } from "../../types/lead.types";

// ---------------------------------------------------------------------------
// Types
// ---------------------------------------------------------------------------

export interface ScoringCriteria {
  criterionName: string;
  weight: number;
  mqlThreshold: number;
  sqlThreshold: number;
}

export interface ScoringResult {
  score: number;
  qualificationStage: QualificationStage;
}

// ---------------------------------------------------------------------------
// Pure scoring function
// ---------------------------------------------------------------------------

/**
 * Calculates a numeric lead score and qualification stage from the lead's
 * data and the active scoring configuration.
 *
 * Each criterion in `config` is evaluated independently; matching ones add
 * their `weight` to the running total. Thresholds are read from the first
 * config entry (all entries share the same thresholds by convention).
 *
 * @param lead   - Plain lead record (may be partial / unknown fields)
 * @param config - Ordered array of scoring criteria from the database
 * @returns      - `{ score, qualificationStage }`
 */
export function scoreLead(
  lead: Record<string, unknown>,
  config: ScoringCriteria[]
): ScoringResult {
  // With no config there is nothing to score — stage remains NEW.
  if (config.length === 0) {
    return { score: 0, qualificationStage: QualificationStage.NEW };
  }

  const bant =
    (lead["bant"] as Record<string, string | undefined> | undefined) ?? {};

  const mqlThreshold = config[0].mqlThreshold;
  const sqlThreshold = config[0].sqlThreshold;

  let score = 0;

  for (const criterion of config) {
    switch (criterion.criterionName) {
      case "company_size":
      case "industry":
        if (
          typeof lead["companyName"] === "string" &&
          lead["companyName"].trim() !== ""
        ) {
          score += criterion.weight;
        }
        break;

      case "bant_budget":
        if (bant["budget"] !== undefined && bant["budget"].trim() !== "") {
          score += criterion.weight;
        }
        break;

      case "bant_authority":
        if (bant["authority"] !== undefined && bant["authority"].trim() !== "") {
          score += criterion.weight;
        }
        break;

      case "bant_need":
        if (bant["need"] !== undefined && bant["need"].trim() !== "") {
          score += criterion.weight;
        }
        break;

      case "bant_timeline":
        if (bant["timeline"] !== undefined && bant["timeline"].trim() !== "") {
          score += criterion.weight;
        }
        break;

      case "engagement_level":
        // Any lead is considered engaged — always award the weight.
        score += criterion.weight;
        break;

      default:
        // Unknown criterion contributes 0.
        break;
    }
  }

  let qualificationStage: QualificationStage;
  if (score >= sqlThreshold) {
    qualificationStage = QualificationStage.SQL;
  } else if (score >= mqlThreshold) {
    qualificationStage = QualificationStage.MQL;
  } else {
    qualificationStage = QualificationStage.UNQUALIFIED;
  }

  return { score, qualificationStage };
}
