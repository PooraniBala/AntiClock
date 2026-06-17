import { Knex } from 'knex';

export async function up(knex: Knex): Promise<void> {
  await knex.schema.createTable('lead_scoring_config', (t) => {
    t.uuid('id').primary().defaultTo(knex.raw('gen_random_uuid()'));
    t.string('criterion_key', 50).notNullable().unique();
    t.string('criterion_label', 150).notNullable();
    t.integer('weight').notNullable();
    t.jsonb('value_map').notNullable();
    t.integer('mql_threshold').notNullable();
    t.integer('sql_threshold').notNullable();
    t.boolean('active').notNullable().defaultTo(true);
    t.uuid('updated_by').notNullable();
    t.timestamp('updated_at', { useTz: true }).notNullable().defaultTo(knex.fn.now());
  });
}

export async function down(knex: Knex): Promise<void> {
  await knex.schema.dropTableIfExists('lead_scoring_config');
}
