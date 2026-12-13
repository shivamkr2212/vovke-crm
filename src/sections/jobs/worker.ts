import type { CronJob, CronRunStatus, CronWorker } from '@/src/lib/types';

/**
 * The worker and the queue, as the jobs page reads them (spec: cron-bullmq §8).
 *
 * Pure, so the tests can hold every state the API can answer without a page.
 */

/** A run that hasn't finished: waiting for the worker, or on it. */
export function isActiveRun(status: CronRunStatus | null | undefined): boolean {
  return status === 'queued' || status === 'running';
}

/**
 * The job is running or has a run waiting for the worker: the page keeps
 * refreshing and "Run now" waits. `running` is the job's lock; a run started
 * by hand is `queued` before the worker takes the lock, and the API refuses a
 * second one either way.
 */
export function jobBusy(job: Pick<CronJob, 'running' | 'lastRun'>): boolean {
  return job.running || isActiveRun(job.lastRun?.status);
}

export type WorkerNotice = { severity: 'error' | 'warning'; text: string };

/**
 * What has to be said above the jobs: nothing when the worker is up and the
 * queue answers. An API from before the worker sends no `worker` and gets no
 * notice.
 */
export function workerNotices(worker: CronWorker | undefined): WorkerNotice[] {
  if (!worker) return [];
  const notices: WorkerNotice[] = [];
  if (!worker.online) {
    notices.push({
      severity: 'error',
      text: 'The job worker is not running — nothing scheduled will run until it is started (pm2 start vokve-worker).',
    });
  }
  if (worker.redis === 'not_configured') {
    notices.push({
      severity: 'warning',
      text: 'The API has no REDIS_URL, so there is no job queue. No job runs, on schedule or by hand, until it is set and the API and worker are restarted.',
    });
  } else if (worker.redis === 'unreachable') {
    notices.push({
      severity: 'warning',
      text: 'The API can\'t reach Redis, so the job queue can\'t be read and "Run now" is refused until it is back.',
    });
  }
  return notices;
}

export type WorkerSummary = {
  /** "online", "offline", or "unknown" for an API that doesn't report one. */
  state: 'online' | 'offline' | 'unknown';
  /** "Worker online · 2 running · 0 waiting". */
  line: string;
  /** For the stat tile under the value. */
  hint: string;
};

const plural = (count: number, one: string, many = `${one}s`) => `${count} ${count === 1 ? one : many}`;

/** The worker in one line. Running and waiting come from the queue, or from the heartbeats when the queue can't be read. */
export function workerSummary(worker: CronWorker | undefined): WorkerSummary {
  if (!worker) return { state: 'unknown', line: 'This API does not report a job worker.', hint: 'the API does not report one' };
  if (!worker.online) {
    const hint = worker.redis === 'ok' ? 'no heartbeat in the last 45 seconds' : 'no queue to read';
    const waiting = worker.queue?.waiting ?? 0;
    return {
      state: 'offline',
      line: waiting > 0 ? `Worker offline · ${waiting} waiting` : 'Worker offline',
      hint: waiting > 0 ? `${hint} · ${waiting} waiting` : hint,
    };
  }
  const running = worker.queue?.active ?? worker.instances.reduce((sum, instance) => sum + instance.active, 0);
  const parts = [`${running} running`];
  if (worker.queue) parts.push(`${worker.queue.waiting} waiting`);
  const who = worker.instances.length > 1 ? `${worker.instances.length} workers online` : 'Worker online';
  const capacity = worker.instances.reduce((sum, instance) => sum + instance.concurrency, 0);
  return {
    state: 'online',
    line: [who, ...parts].join(' · '),
    hint: [...parts, `${plural(worker.instances.length, 'process', 'processes')}, ${capacity} at a time`].join(' · '),
  };
}
