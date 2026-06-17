import knex from "../../db/knex";
import { LeadActivity, LeadActionType } from "../../types/lead.types";

// ---------------------------------------------------------------------------
// LeadActivityModel
// ---------------------------------------------------------------------------

/**
 * Logs lead lifecycle events to the lead_activities table.
 */
export class LeadActivityModel {
  async logActivity(
    leadId: string,
    actorId: string,
    actionType: LeadActionType,
    detail?: Record<string, unknown>
  ): Promise<void> {
    await knex("lead_activities").insert({
      lead_id: leadId,
      performed_by: actorId,
      action_type: actionType,
      metadata: detail ? JSON.stringify(detail) : null,
      created_at: new Date(),
    });
  }

  async getActivities(leadId: string): Promise<LeadActivity[]> {
    const rows = (await knex("lead_activities")
      .where({ lead_id: leadId })
      .orderBy("created_at", "desc")) as Array<{
      id: string;
      lead_id: string;
      action_type: string;
      performed_by?: string;
      metadata?: string;
      created_at: string | Date;
    }>;
    return rows.map((row) => ({
      id: row.id,
      leadId: row.lead_id,
      actionType: row.action_type as LeadActionType,
      performedBy: row.performed_by,
      metadata: row.metadata ? (JSON.parse(row.metadata) as Record<string, unknown>) : undefined,
      createdAt: new Date(row.created_at),
    }));
  }
}
