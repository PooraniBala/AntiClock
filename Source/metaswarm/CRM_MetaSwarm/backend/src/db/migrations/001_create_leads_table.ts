import type { Knex } from 'knex';

export async function up(knex: Knex): Promise<void> {
  // Create lead_source enum
  await knex.raw(`
    CREATE TYPE lead_source AS ENUM (
      'WEBSITE', 'REFERRAL', 'COLD_OUTREACH', 'SOCIAL_MEDIA',
      'EVENT', 'PAID_AD', 'PARTNER', 'OTHER'
    )
  `);

  // Create qualification_stage enum
  await knex.raw(`
    CREATE TYPE qualification_stage AS ENUM (
      'NEW', 'MQL', 'SQL', 'UNQUALIFIED', 'CONVERTED'
    )
  `);

  // Create lead_status enum
  await knex.raw(`
    CREATE TYPE lead_status AS ENUM (
      'ACTIVE', 'INCOMPLETE', 'CONVERTED', 'ARCHIVED', 'UNASSIGNED'
    )
  `);

  // Create lead_action_type enum
  await knex.raw(`
    CREATE TYPE lead_action_type AS ENUM (
      'CREATED', 'STAGE_CHANGED', 'SCORE_UPDATED', 'MERGED',
      'CONVERTED', 'NOTE', 'EMAIL', 'CALL', 'ASSIGNED'
    )
  `);

  // Create entity_type enum
  await knex.raw(`
    CREATE TYPE entity_type AS ENUM (
      'ACCOUNT', 'CONTACT'
    )
  `);

  // Create leads table
  await knex.schema.createTable('leads', (table) => {
    table.uuid('id').primary().defaultTo(knex.raw('gen_random_uuid()'));
    table.string('first_name').notNullable();
    table.string('last_name').notNullable();
    table.string('email').notNullable();
    table.string('phone').nullable();
    table.string('company_name').nullable();
    table.string('job_title').nullable();
    table.specificType('lead_source', 'lead_source').notNullable();
    table.jsonb('utm_params').nullable();
    table.uuid('assigned_rep_id').nullable();
    table.specificType('qualification_stage', 'qualification_stage')
      .notNullable()
      .defaultTo('NEW');
    table.integer('lead_score').notNullable().defaultTo(0);
    table.string('bant_budget').nullable();
    table.string('bant_authority').nullable();
    table.string('bant_need').nullable();
    table.string('bant_timeline').nullable();
    table.specificType('status', 'lead_status').notNullable().defaultTo('UNASSIGNED');
    table.boolean('converted').notNullable().defaultTo(false);
    table.timestamp('converted_at', { useTz: true }).nullable();
    table.uuid('account_id').nullable();
    table.uuid('contact_id').nullable();
    table.uuid('opportunity_id').nullable();
    table.timestamp('created_at', { useTz: true }).notNullable().defaultTo(knex.fn.now());
    table.timestamp('updated_at', { useTz: true }).notNullable().defaultTo(knex.fn.now());
  });

  // Create lead_activities table
  await knex.schema.createTable('lead_activities', (table) => {
    table.uuid('id').primary().defaultTo(knex.raw('gen_random_uuid()'));
    table.uuid('lead_id').notNullable().references('id').inTable('leads').onDelete('CASCADE');
    table.uuid('actor_id').notNullable();
    table.specificType('action_type', 'lead_action_type').notNullable();
    table.jsonb('detail').nullable();
    table.timestamp('created_at', { useTz: true }).notNullable().defaultTo(knex.fn.now());
  });

  // Create entity_activities table
  await knex.schema.createTable('entity_activities', (table) => {
    table.uuid('id').primary().defaultTo(knex.raw('gen_random_uuid()'));
    table.uuid('lead_id').notNullable().references('id').inTable('leads').onDelete('CASCADE');
    table.specificType('entity_type', 'entity_type').notNullable();
    table.uuid('entity_id').notNullable();
    table.uuid('actor_id').notNullable();
    table.specificType('action_type', 'lead_action_type').notNullable();
    table.jsonb('detail').nullable();
    table.timestamp('created_at', { useTz: true }).notNullable().defaultTo(knex.fn.now());
  });

  // Create round_robin_state table (references lead_assignment_rules which is created in 002,
  // so we defer the FK constraint — added in 002's up function)
  await knex.schema.createTable('round_robin_state', (table) => {
    table.uuid('id').primary().defaultTo(knex.raw('gen_random_uuid()'));
    table.uuid('rule_id').notNullable();
    table.integer('current_index').notNullable().defaultTo(0);
    table.timestamp('updated_at', { useTz: true }).notNullable().defaultTo(knex.fn.now());
  });
}

export async function down(knex: Knex): Promise<void> {
  await knex.schema.dropTableIfExists('round_robin_state');
  await knex.schema.dropTableIfExists('entity_activities');
  await knex.schema.dropTableIfExists('lead_activities');
  await knex.schema.dropTableIfExists('leads');

  await knex.raw('DROP TYPE IF EXISTS entity_type');
  await knex.raw('DROP TYPE IF EXISTS lead_action_type');
  await knex.raw('DROP TYPE IF EXISTS lead_status');
  await knex.raw('DROP TYPE IF EXISTS qualification_stage');
  await knex.raw('DROP TYPE IF EXISTS lead_source');
}
