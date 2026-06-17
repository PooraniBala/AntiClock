import Queue from 'bull';
import { markTasksOverdue } from '../contact.model';

export const overdueTasksQueue = new Queue('contact-overdue-tasks', {
  redis: {
    host: process.env.REDIS_HOST ?? 'localhost',
    port: parseInt(process.env.REDIS_PORT ?? '6379', 10),
  },
});

overdueTasksQueue.process('mark-overdue', async () => {
  const count = await markTasksOverdue();
  if (count > 0) {
    console.info(`[overdue-tasks] Marked ${count} task(s) as OVERDUE`);
  }
});

export function startOverdueTasksJob() {
  // Run every 15 minutes
  overdueTasksQueue.add(
    'mark-overdue',
    {},
    { repeat: { cron: '*/15 * * * *' }, removeOnComplete: true }
  );
}
