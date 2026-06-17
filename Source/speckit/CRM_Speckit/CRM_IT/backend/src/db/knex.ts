import Knex from 'knex';
import path from 'path';

const config = {
  client: 'pg',
  connection: {
    host: process.env.DB_HOST ?? 'localhost',
    port: Number(process.env.DB_PORT ?? 5432),
    database: process.env.DB_NAME ?? 'crm_db',
    user: process.env.DB_USER ?? 'crm_user',
    password: process.env.DB_PASSWORD ?? '',
    ssl: process.env.DB_SSL === 'true' ? { rejectUnauthorized: true } : false,
  },
  pool: { min: 2, max: 20 },
  migrations: {
    directory: path.join(__dirname, 'migrations'),
    extension: 'ts',
  },
};

export const db = Knex(config);
export default config;
