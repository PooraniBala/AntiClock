import { scoringQueue } from '../../../config/queues';
import { recalculateAllScores } from '../lead.service';
import { refreshMaterializedView } from '../lead.model';

scoringQueue.process(async (job) => {
  console.log(`[ScoringJob] Starting bulk recalculation job ${job.id}`);
  await recalculateAllScores();
  await refreshMaterializedView();
  console.log(`[ScoringJob] Completed job ${job.id}`);
});

export function scheduleScoringJob(): void {
  // Refresh materialised view every 60 seconds
  setInterval(async () => {
    try {
      await refreshMaterializedView();
    } catch (err) {
      console.error('[ScoringJob] Materialised view refresh failed', err);
    }
  }, 60_000);
}
