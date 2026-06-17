import { Knex } from 'knex';

export async function up(knex: Knex): Promise<void> {
  await knex.schema.createTable('contact_activities', (t) => {
    t.uuid('id').primary().defaultTo(knex.raw('gen_random_uuid()'));
    t.uuid('contact_id').notNullable().references('id').inTable('contacts').onDelete('RESTRICT');
    t.uuid('actor_id').notNullable();
    t.string('interaction_type', 30).notNullable();
    t.timestamp('occurred_at', { useTz: true }).notNullable();
    t.integer('duration_minutes').nullable();
    t.string('outcome', 255).nullable();
    t.text('detail').nullable();
    t.timestamp('created_at', { useTz: true }).notNullable().defaultTo(knex.fn.now());
  });

  await knex.raw(
    `CREATE INDEX idx_contact_activities_contact_id ON contact_activities (contact_id, occurred_at DESC)`
  );
}

export async function down(knex: Knex): Promise<void> {
  await knex.schema.dropTableIfExists('contact_activities');
}
