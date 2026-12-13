'use server';

import { revalidatePath } from 'next/cache';

import { adminWrite } from '@/src/lib/api';
import { dateTime } from '@/src/lib/format';
import type { CronJob, CronPreview, CronRun } from '@/src/lib/types';

/**
 * Scheduled jobs and the script catalog (spec: cron-jobs §6).
 *
 * The API decides everything here: whether a schedule is a schedule, whether
 * the person may run a script that moves coins (`jobs.dangerous`), whether a
 * job is already running. These read the form, send it, and put the answer
 * in a sentence.
 */

export type JobActionState = {
  ok?: string;
  error?: string;
  /** The job a create made, or the run a "Run now" started, so the answer can link to it. */
  jobId?: string;
  runId?: string;
};

const text = (form: FormData, key: string): string => String(form.get(key) ?? '').trim();

function json<T>(form: FormData, key: string): T | null {
  try {
    return JSON.parse(text(form, key)) as T;
  } catch {
    return null;
  }
}

function changed(): void {
  revalidatePath('/dashboard/jobs');
  revalidatePath('/dashboard/jobs/[jobId]', 'page');
  revalidatePath('/dashboard/jobs/runs/[runId]', 'page');
}

/**
 * 503 QUEUE_UNAVAILABLE: Redis is down and nothing was started. The API's own
 * sentence says so ("The job queue is not reachable, so nothing was
 * started."); the fallback is for an answer without one.
 */
function queueRefusal(result: { error: string; code: string }): string {
  if (result.code === 'QUEUE_UNAVAILABLE') return result.error || 'The job queue is not reachable, so nothing was started.';
  return result.error;
}

const jobPath = (jobId: string) => `/admin/cron/jobs/${encodeURIComponent(jobId)}`;

function nextRunSentence(job: CronJob): string {
  if (!job.enabled) return 'It is paused, so it won\'t run until you resume it.';
  if (job.scriptMissing) return 'Its script is missing from the code, so it won\'t run.';
  return job.nextRunAt ? `Next run ${dateTime(job.nextRunAt, job.timezone)}.` : '';
}

/** A new job, or an existing one's schedule, zone, settings (and, for one made here, its name). */
export async function saveJob(_previous: JobActionState, form: FormData): Promise<JobActionState> {
  const intent = text(form, 'intent');
  const params = json<Record<string, unknown>>(form, 'params');
  const schedule = text(form, 'schedule');
  const timezone = text(form, 'timezone');
  if (!params) return { error: 'The settings could not be read. Reload the page and try again.' };
  if (!schedule) return { error: 'Pick a schedule.' };
  if (!timezone) return { error: 'Pick a time zone.' };

  if (intent === 'create') {
    const name = text(form, 'name');
    const scriptKey = text(form, 'scriptKey');
    if (!name) return { error: 'Give the job a name people will recognise in the list.' };
    if (!scriptKey) return { error: 'Pick the script it runs.' };
    const result = await adminWrite<{ job: CronJob }>('POST', '/admin/cron/jobs', {
      name,
      description: text(form, 'description') || undefined,
      scriptKey,
      params,
      schedule,
      timezone,
      enabled: text(form, 'enabled') === 'on',
    });
    if (!result.ok) return { error: result.error };
    changed();
    const { job } = result.data;
    return { ok: `Created “${job.name}”, ${job.scheduleText.toLowerCase()} (${job.timezone}). ${nextRunSentence(job)}`, jobId: job.id };
  }

  if (intent !== 'edit') return { error: 'Create or edit?' };
  const jobId = text(form, 'jobId');
  if (!jobId) return { error: 'Which job?' };
  const body: Record<string, unknown> = { params, schedule, timezone };
  // A built-in's name and description are the code's; the API refuses them.
  if (text(form, 'builtIn') !== 'true') {
    const name = text(form, 'name');
    if (!name) return { error: 'The job needs a name.' };
    body.name = name;
    body.description = text(form, 'description');
  }
  const result = await adminWrite<{ job: CronJob }>('PUT', jobPath(jobId), body);
  if (!result.ok) return { error: result.error };
  changed();
  const { job } = result.data;
  return { ok: `Saved. “${job.name}” runs ${job.scheduleText.toLowerCase()} (${job.timezone}). ${nextRunSentence(job)}` };
}

/** Pause or resume. */
export async function setJobEnabled(_previous: JobActionState, form: FormData): Promise<JobActionState> {
  const jobId = text(form, 'jobId');
  const enabled = text(form, 'enabled') === 'true';
  if (!jobId) return { error: 'Which job?' };
  const result = await adminWrite<{ job: CronJob }>('PUT', jobPath(jobId), { enabled });
  if (!result.ok) return { error: result.error };
  changed();
  const { job } = result.data;
  return { ok: job.enabled ? `Resumed. ${nextRunSentence(job)}` : 'Paused. It won\'t run until you resume it.' };
}

/** A built-in back to the code's schedule, zone and settings, switched on. */
export async function resetJob(_previous: JobActionState, form: FormData): Promise<JobActionState> {
  const jobId = text(form, 'jobId');
  if (!jobId) return { error: 'Which job?' };
  const result = await adminWrite<{ job: CronJob }>('POST', `${jobPath(jobId)}/reset`);
  if (!result.ok) return { error: result.error };
  changed();
  const { job } = result.data;
  return { ok: `Back to the default: ${job.scheduleText.toLowerCase()} (${job.timezone}), switched on. ${nextRunSentence(job)}` };
}

/** A job made here. Its runs stay in the history. */
export async function deleteJob(_previous: JobActionState, form: FormData): Promise<JobActionState> {
  const jobId = text(form, 'jobId');
  if (!jobId) return { error: 'Which job?' };
  if (text(form, 'confirm').toLowerCase() !== 'delete') return { error: 'Type delete to confirm.' };
  const result = await adminWrite<{ deleted: true }>('DELETE', jobPath(jobId));
  if (!result.ok) return { error: result.error };
  changed();
  return { ok: 'Deleted. It won\'t run again; its past runs are still in Run history.' };
}

/** "Run now" on a job: queued at once for the worker, out of band, under the job's own lock. */
export async function runJob(_previous: JobActionState, form: FormData): Promise<JobActionState> {
  const jobId = text(form, 'jobId');
  if (!jobId) return { error: 'Which job?' };
  if (text(form, 'danger') === 'true' && text(form, 'confirm') !== text(form, 'scriptKey')) {
    return { error: `Type ${text(form, 'scriptKey')} to confirm.` };
  }
  const result = await adminWrite<{ run: CronRun }>('POST', `${jobPath(jobId)}/run`);
  if (!result.ok) {
    if (result.code === 'JOB_RUNNING') return { error: 'It is already running or waiting for the worker. Wait for that run to finish; this page refreshes itself.' };
    return { error: queueRefusal(result) };
  }
  changed();
  return { ok: 'Queued. The worker starts it in a moment; the next scheduled run stays where it was.', runId: result.data.run.id };
}

/** Any script, once, with the settings given. */
export async function runScript(_previous: JobActionState, form: FormData): Promise<JobActionState> {
  const scriptKey = text(form, 'scriptKey');
  const params = json<Record<string, unknown>>(form, 'params');
  if (!scriptKey) return { error: 'Which script?' };
  if (!params) return { error: 'The settings could not be read. Reload the page and try again.' };
  if (text(form, 'danger') === 'true' && text(form, 'confirm') !== scriptKey) return { error: `Type ${scriptKey} to confirm.` };
  const result = await adminWrite<{ run: CronRun }>('POST', `/admin/cron/scripts/${encodeURIComponent(scriptKey)}/run`, { params });
  if (!result.ok) return { error: queueRefusal(result) };
  changed();
  return { ok: `Queued ${result.data.run.scriptLabel}. Open the run to watch it; it refreshes itself until it finishes.`, runId: result.data.run.id };
}

/** What a schedule means and when it would run next, before anything is saved. */
export async function previewSchedule(schedule: string, timezone: string): Promise<CronPreview | { valid: null; error: string }> {
  const result = await adminWrite<CronPreview>('POST', '/admin/cron/preview', { schedule, timezone });
  if (!result.ok) return { valid: null, error: result.error };
  return result.data;
}
