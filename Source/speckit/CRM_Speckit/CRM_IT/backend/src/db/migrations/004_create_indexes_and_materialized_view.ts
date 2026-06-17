import { Knex } from 'knex';

export async function up(knex: Knex): Promise<void> {
  await knex.raw('CREATE UNIQUE INDEX idx_leads_email ON leads (lower(email))');
  await knex.raw('CREATE INDEX idx_leads_assigned_to ON leads (assigned_to)');
  await knex.raw('CREATE INDEX idx_leads_qualification_stage ON leads (qualification_stage)');
  await knex.raw('CREATE INDEX idx_leads_created_at ON leads (created_at DESC)');
  await knex.raw('CREATE INDEX idx_lead_activities_lead_id ON lead_activities (lead_id, created_at DESC)');

  await knex.raw(`
    CREATE MATERIALIZED VIEW lead_stage_counts AS
    SELECT
      qualification_stage,
      assigned_to,
      COUNT(*) AS lead_count,
      SUM(CASE WHEN status = 'INCOMPLETE' THEN 1 ELSE 0 END) AS incomplete_count
    FROM leads
    WHERE status NOT IN ('CONVERTED', 'ARCHIVED')
    GROUP BY qualification_stage, assigned_to
  `);

  await knex.raw(`
    CREATE UNIQUE INDEX idx_lead_stage_counts
    ON lead_stage_counts (qualification_stage, assigned_to)
  `);
}

export async function down(knex: Knex): Promise<void> {
  await knex.raw('DROP MATERIALIZED VIEW IF EXISTS lead_stage_counts');
  await knex.raw('DROP INDEX IF EXISTS idx_leads_email');
  await knex.raw('DROP INDEX IF EXISTS idx_leads_assigned_to');
  await knex.raw('DROP INDEX IF EXISTS idx_leads_qualification_stage');
  await knex.raw('DROP INDEX IF EXISTS idx_leads_created_at');
  await knex.raw('DROP INDEX IF EXISTS idx_lead_activities_lead_id');
}
