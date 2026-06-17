import { Knex } from 'knex';

export async function up(knex: Knex): Promise<void> {
  await knex.raw(`
    DO $$ BEGIN
      CREATE TYPE document_type_enum AS ENUM ('CONTRACT','PROPOSAL','SOW','NDA','OTHER');
    EXCEPTION WHEN duplicate_object THEN NULL; END $$;
  `);

  await knex.schema.createTable('account_documents', (t) => {
    t.uuid('id').primary().defaultTo(knex.raw('gen_random_uuid()'));
    t.uuid('account_id').notNullable().references('id').inTable('accounts').onDelete('CASCADE');
    t.string('file_name', 500).notNullable();
    t.specificType('document_type', 'document_type_enum').notNullable();
    t.string('version_label', 100);
    t.integer('file_size').notNullable();
    t.string('storage_path', 1000).notNullable();
    t.string('mime_type', 100).notNullable();
    t.uuid('uploaded_by').notNullable();
    t.timestamp('uploaded_at', { useTz: true }).notNullable().defaultTo(knex.fn.now());
  });

  await knex.raw(`
    CREATE INDEX idx_account_documents_account_date ON account_documents (account_id, uploaded_at DESC);
  `);
}

export async function down(knex: Knex): Promise<void> {
  await knex.schema.dropTableIfExists('account_documents');
  await knex.raw(`DROP TYPE IF EXISTS document_type_enum;`);
}
