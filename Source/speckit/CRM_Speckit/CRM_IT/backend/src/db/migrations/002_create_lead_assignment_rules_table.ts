import { Knex } from 'knex';

export async function up(knex: Knex): Promise<void> {
  await knex.schema.createTable('lead_assignment_rules', (t) => {
    t.uuid('id').primary().defaultTo(knex.raw('gen_random_uuid()'));
    t.string('name', 150).notNullable();
    t.string('rule_type', 20).notNullable();
    t.jsonb('criteria').notNullable();
    t.uuid('target_user_id').nullable();
    t.uuid('target_team_id').nullable();
    t.integer('priority').notNullable().defaultTo(100);
    t.boolean('active').notNullable().defaultTo(true);
    t.uuid('created_by').notNullable();
    t.timestamp('created_at', { useTz: true }).notNullable().defaultTo(knex.fn.now());
    t.timestamp('updated_at', { useTz: true }).notNullable().defaultTo(knex.fn.now());
  });
}

export async function down(knex: Knex): Promise<void> {
  await knex.schema.dropTableIfExists('lead_assignment_rules');
}
