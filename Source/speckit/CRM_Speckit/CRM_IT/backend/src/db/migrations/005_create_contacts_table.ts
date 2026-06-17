import { Knex } from 'knex';

export async function up(knex: Knex): Promise<void> {
  await knex.schema.createTable('contacts', (t) => {
    t.uuid('id').primary().defaultTo(knex.raw('gen_random_uuid()'));
    t.string('first_name', 100).notNullable();
    t.string('last_name', 100).notNullable();
    t.string('email', 255).notNullable();
    t.string('phone', 30).nullable();
    t.string('designation', 150).nullable();
    t.string('linkedin_url', 500).nullable();
    t.string('timezone', 80).nullable();
    t.text('notes').nullable();
    t.string('status', 20).notNullable().defaultTo('ACTIVE');
    t.string('source', 20).notNullable().defaultTo('MANUAL');
    t.uuid('created_by').notNullable();
    t.timestamp('created_at', { useTz: true }).notNullable().defaultTo(knex.fn.now());
    t.timestamp('updated_at', { useTz: true }).notNullable().defaultTo(knex.fn.now());
  });

  // Unique index on normalised email
  await knex.raw(`CREATE UNIQUE INDEX idx_contacts_email ON contacts (lower(email))`);

  // GIN full-text search index
  await knex.raw(`
    CREATE INDEX idx_contacts_fts ON contacts
    USING GIN (to_tsvector('english',
      first_name || ' ' || last_name || ' ' || email || ' ' || coalesce(designation, '')
    ))
  `);

  await knex.raw(`CREATE INDEX idx_contacts_created_at ON contacts (created_at)`);
}

export async function down(knex: Knex): Promise<void> {
  await knex.schema.dropTableIfExists('contacts');
}
