import { Knex } from 'knex';

export async function up(knex: Knex): Promise<void> {
  await knex.raw(`
    DO $$ BEGIN
      CREATE TYPE account_type_enum AS ENUM ('PROSPECT','CUSTOMER','PARTNER','VENDOR');
    EXCEPTION WHEN duplicate_object THEN NULL; END $$;

    DO $$ BEGIN
      CREATE TYPE account_status_enum AS ENUM ('ACTIVE','INACTIVE','CHURNED');
    EXCEPTION WHEN duplicate_object THEN NULL; END $$;

    DO $$ BEGIN
      CREATE TYPE account_source_enum AS ENUM ('DIRECT','CONVERTED','IMPORTED');
    EXCEPTION WHEN duplicate_object THEN NULL; END $$;
  `);

  await knex.schema.createTable('accounts', (t) => {
    t.uuid('id').primary().defaultTo(knex.raw('gen_random_uuid()'));
    t.string('name', 255).notNullable();
    t.string('industry', 100);
    t.specificType('account_type', 'account_type_enum').notNullable();
    t.string('website', 500);
    t.string('billing_street', 255);
    t.string('billing_city', 100);
    t.string('billing_state', 100);
    t.string('billing_country', 100);
    t.string('billing_postal_code', 20);
    t.integer('employee_count');
    t.decimal('annual_revenue', 18, 2);
    t.specificType('status', 'account_status_enum').notNullable().defaultTo('ACTIVE');
    t.specificType('source', 'account_source_enum').notNullable().defaultTo('DIRECT');
    t.uuid('converted_from_lead_id').nullable();
    t.uuid('owner_id').notNullable();
    t.uuid('parent_account_id').nullable().references('id').inTable('accounts').onDelete('SET NULL');
    t.uuid('created_by').notNullable();
    t.timestamp('created_at', { useTz: true }).notNullable().defaultTo(knex.fn.now());
    t.timestamp('updated_at', { useTz: true }).notNullable().defaultTo(knex.fn.now());
    t.timestamp('archived_at', { useTz: true }).nullable();
  });

  await knex.raw(`
    CREATE INDEX idx_accounts_fts ON accounts
      USING GIN (to_tsvector('english', name || ' ' || COALESCE(industry,'') || ' ' || account_type::text));
    CREATE INDEX idx_accounts_status ON accounts (status);
    CREATE INDEX idx_accounts_owner ON accounts (owner_id);
    CREATE INDEX idx_accounts_parent ON accounts (parent_account_id);
  `);

  await knex.schema.createTable('account_audit_log', (t) => {
    t.uuid('id').primary().defaultTo(knex.raw('gen_random_uuid()'));
    t.uuid('account_id').notNullable().references('id').inTable('accounts').onDelete('CASCADE');
    t.uuid('changed_by').notNullable();
    t.timestamp('changed_at', { useTz: true }).notNullable().defaultTo(knex.fn.now());
    t.string('field_name', 100).notNullable();
    t.text('old_value').nullable();
    t.text('new_value').nullable();
  });

  await knex.raw(`
    CREATE INDEX idx_account_audit_account_date ON account_audit_log (account_id, changed_at DESC);
  `);
}

export async function down(knex: Knex): Promise<void> {
  await knex.schema.dropTableIfExists('account_audit_log');
  await knex.schema.dropTableIfExists('accounts');
  await knex.raw(`
    DROP TYPE IF EXISTS account_source_enum;
    DROP TYPE IF EXISTS account_status_enum;
    DROP TYPE IF EXISTS account_type_enum;
  `);
}
