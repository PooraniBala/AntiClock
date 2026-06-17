import type { Knex } from 'knex';

export async function up(knex: Knex): Promise<void> {
  await knex.schema.createTable('lead_scoring_config', (table) => {
    table.uuid('id').primary().defaultTo(knex.raw('gen_random_uuid()'));
    table.string('criterion_name').notNullable();
    table.decimal('weight', 10, 4).notNullable();
    table.integer('mql_threshold').notNullable();
    table.integer('sql_threshold').notNullable();
    table.timestamp('last_updated_at', { useTz: true }).notNullable().defaultTo(knex.fn.now());
    table.uuid('updated_by').notNullable();
  });
}

export async function down(knex: Knex): Promise<void> {
  await knex.schema.dropTableIfExists('lead_scoring_config');
}
