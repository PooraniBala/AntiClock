import { Knex } from 'knex';

export async function up(knex: Knex): Promise<void> {
  await knex.schema.createTable('leads', (t) => {
    t.uuid('id').primary().defaultTo(knex.raw('gen_random_uuid()'));
    t.string('first_name', 100).notNullable();
    t.string('last_name', 100).notNullable();
    t.string('email', 255).notNullable();
    t.string('phone', 30).nullable();
    t.string('company_name', 255).notNullable();
    t.string('job_title', 150).nullable();
    t.string('lead_source', 50).notNullable();
    t.jsonb('utm_params').nullable();
    t.uuid('assigned_to').nullable();
    t.string('qualification_stage', 20).notNullable().defaultTo('NEW');
    t.integer('lead_score').notNullable().defaultTo(0);
    t.string('bant_budget', 100).nullable();
    t.string('bant_authority', 100).nullable();
    t.text('bant_need').nullable();
    t.string('bant_timeline', 100).nullable();
    t.string('status', 20).notNullable().defaultTo('ACTIVE');
    t.boolean('converted').notNullable().defaultTo(false);
    t.uuid('converted_account_id').nullable();
    t.uuid('converted_contact_id').nullable();
    t.uuid('converted_opportunity_id').nullable();
    t.timestamp('converted_at', { useTz: true }).nullable();
    t.uuid('created_by').notNullable();
    t.timestamp('created_at', { useTz: true }).notNullable().defaultTo(knex.fn.now());
    t.timestamp('updated_at', { useTz: true }).notNullable().defaultTo(knex.fn.now());
  });

  await knex.schema.createTable('lead_activities', (t) => {
    t.uuid('id').primary().defaultTo(knex.raw('gen_random_uuid()'));
    t.uuid('lead_id').notNullable().references('id').inTable('leads').onDelete('RESTRICT');
    t.uuid('actor_id').notNullable();
    t.string('action_type', 30).notNullable();
    t.text('previous_value').nullable();
    t.text('new_value').nullable();
    t.text('detail').nullable();
    t.timestamp('created_at', { useTz: true }).notNullable().defaultTo(knex.fn.now());
  });

  await knex.schema.createTable('entity_activities', (t) => {
    t.uuid('id').primary().defaultTo(knex.raw('gen_random_uuid()'));
    t.uuid('lead_activity_id').notNullable().references('id').inTable('lead_activities').onDelete('CASCADE');
    t.string('entity_type', 20).notNullable();
    t.uuid('entity_id').notNullable();
  });

  await knex.schema.createTable('round_robin_state', (t) => {
    t.uuid('team_id').primary();
    t.integer('current_index').notNullable().defaultTo(0);
    t.timestamp('updated_at', { useTz: true }).notNullable().defaultTo(knex.fn.now());
  });
}

export async function down(knex: Knex): Promise<void> {
  await knex.schema.dropTableIfExists('entity_activities');
  await knex.schema.dropTableIfExists('lead_activities');
  await knex.schema.dropTableIfExists('round_robin_state');
  await knex.schema.dropTableIfExists('leads');
}
