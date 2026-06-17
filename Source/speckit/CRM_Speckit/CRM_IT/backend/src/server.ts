import 'dotenv/config';
import app from './app';
import { db } from './db/knex';
import { startOverdueTasksJob } from './modules/contacts/jobs/overdue-tasks.job';

const PORT = Number(process.env.PORT ?? 3000);

async function start(): Promise<void> {
  await db.raw('SELECT 1');
  console.log('[DB] Connected');

  startOverdueTasksJob();
  console.log('[Jobs] Overdue tasks job scheduled (every 15 min)');

  app.listen(PORT, () => {
    console.log(`[Server] Running on port ${PORT}`);
  });
}

start().catch((err) => {
  console.error('[Fatal]', err);
  process.exit(1);
});
