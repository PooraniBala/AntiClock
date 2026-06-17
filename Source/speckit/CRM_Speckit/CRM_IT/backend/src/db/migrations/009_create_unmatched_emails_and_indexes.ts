import { Knex } from 'knex';

export async function up(knex: Knex): Promise<void> {
  await knex.schema.createTable('unmatched_emails', (t) => {
    t.uuid('id').primary().defaultTo(knex.raw('gen_random_uuid()'));
    t.string('from_address', 255).notNullable();
    t.string('to_address', 255).notNullable();
    t.string('subject', 500).nullable();
    t.timestamp('received_at', { useTz: true }).notNullable();
    t.text('raw_preview').nullable();
    t.uuid('reviewed_by').nullable();
    t.timestamp('reviewed_at', { useTz: true }).nullable();
    t.timestamp('created_at', { useTz: true }).notNullable().defaultTo(knex.fn.now());
  });
}

export async function down(knex: Knex): Promise<void> {
  await knex.schema.dropTableIfExists('unmatched_emails');
}
