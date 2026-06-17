import { Knex } from 'knex';

export async function up(knex: Knex): Promise<void> {
  await knex.schema.createTable('contact_tasks', (t) => {
    t.uuid('id').primary().defaultTo(knex.raw('gen_random_uuid()'));
    t.uuid('contact_id').notNullable().references('id').inTable('contacts').onDelete('RESTRICT');
    t.string('title', 255).notNullable();
    t.text('description').nullable();
    t.timestamp('due_date', { useTz: true }).notNullable();
    t.string('priority', 10).notNullable().defaultTo('MEDIUM');
    t.uuid('assignee_id').notNullable();
    t.string('status', 10).notNullable().defaultTo('OPEN');
    t.timestamp('completed_at', { useTz: true }).nullable();
    t.uuid('created_by').notNullable();
    t.timestamp('created_at', { useTz: true }).notNullable().defaultTo(knex.fn.now());
    t.timestamp('updated_at', { useTz: true }).notNullable().defaultTo(knex.fn.now());
  });

  await knex.raw(
    `CREATE INDEX idx_contact_tasks_contact_id ON contact_tasks (contact_id, due_date ASC)`
  );
  await knex.raw(`
    CREATE INDEX idx_contact_tasks_assignee_open
    ON contact_tasks (assignee_id, status)
    WHERE status IN ('OPEN', 'OVERDUE')
  `);
}

export async function down(knex: Knex): Promise<void> {
  await knex.schema.dropTableIfExists('contact_tasks');
}
