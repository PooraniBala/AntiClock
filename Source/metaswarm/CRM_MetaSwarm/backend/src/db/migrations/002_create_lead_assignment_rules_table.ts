import type { Knex } from 'knex';

export async function up(knex: Knex): Promise<void> {
  // Create rule_type enum
  await knex.raw(`
    CREATE TYPE rule_type AS ENUM (
      'TERRITORY', 'SERVICE_TYPE', 'ROUND_ROBIN'
    )
  `);

  // Create lead_assignment_rules table
  await knex.schema.createTable('lead_assignment_rules', (table) => {
    table.uuid('id').primary().defaultTo(knex.raw('gen_random_uuid()'));
    table.specificType('rule_type', 'rule_type').notNullable();
    table.jsonb('criteria').notNullable();
    table.uuid('target_rep_id').nullable();
    table.uuid('target_group_id').nullable();
    table.integer('priority').notNullable();
    table.boolean('active').notNullable().defaultTo(true);
    table.timestamp('created_at', { useTz: true }).notNullable().defaultTo(knex.fn.now());
    table.timestamp('updated_at', { useTz: true }).notNullable().defaultTo(knex.fn.now());
  });

  // Now add the FK constraint to round_robin_state that references this table
  await knex.schema.alterTable('round_robin_state', (table) => {
    table.foreign('rule_id').references('id').inTable('lead_assignment_rules').onDelete('CASCADE');
  });
}

export async function down(knex: Knex): Promise<void> {
  // Drop FK on round_robin_state before dropping the referenced table
  await knex.schema.alterTable('round_robin_state', (table) => {
    table.dropForeign(['rule_id']);
  });

  await knex.schema.dropTableIfExists('lead_assignment_rules');
  await knex.raw('DROP TYPE IF EXISTS rule_type');
}
