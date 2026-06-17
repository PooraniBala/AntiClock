import type { Knex } from 'knex';

export async function up(knex: Knex): Promise<void> {
  // Indexes on leads table
  await knex.raw('CREATE INDEX idx_leads_email ON leads (email)');
  await knex.raw('CREATE INDEX idx_leads_phone ON leads (phone)');
  await knex.raw('CREATE INDEX idx_leads_assigned_rep_id ON leads (assigned_rep_id)');
  await knex.raw('CREATE INDEX idx_leads_qualification_stage ON leads (qualification_stage)');
  await knex.raw('CREATE INDEX idx_leads_created_at ON leads (created_at)');

  // Indexes on lead_activities table
  await knex.raw('CREATE INDEX idx_lead_activities_lead_id ON lead_activities (lead_id)');

  // Indexes on entity_activities table
  await knex.raw('CREATE INDEX idx_entity_activities_entity_id ON entity_activities (entity_id)');

  // Materialized view: lead_stage_counts
  await knex.raw(`
    CREATE MATERIALIZED VIEW lead_stage_counts AS
    SELECT
      qualification_stage AS stage,
      COUNT(*) AS count
    FROM leads
    GROUP BY qualification_stage
  `);
}

export async function down(knex: Knex): Promise<void> {
  await knex.raw('DROP MATERIALIZED VIEW IF EXISTS lead_stage_counts');

  await knex.raw('DROP INDEX IF EXISTS idx_entity_activities_entity_id');
  await knex.raw('DROP INDEX IF EXISTS idx_lead_activities_lead_id');
  await knex.raw('DROP INDEX IF EXISTS idx_leads_created_at');
  await knex.raw('DROP INDEX IF EXISTS idx_leads_qualification_stage');
  await knex.raw('DROP INDEX IF EXISTS idx_leads_assigned_rep_id');
  await knex.raw('DROP INDEX IF EXISTS idx_leads_phone');
  await knex.raw('DROP INDEX IF EXISTS idx_leads_email');
}
