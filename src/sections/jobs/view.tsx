import Alert from '@mui/material/Alert';
import Box from '@mui/material/Box';
import Grid from '@mui/material/Grid';
import Stack from '@mui/material/Stack';
import Tooltip from '@mui/material/Tooltip';
import Typography from '@mui/material/Typography';

import { Label } from '@/src/components/label';
import { DialogButton, DialogIconButton } from '@/src/components/ui/dialog-button';
import {
  DataTable,
  Evidence,
  FilterBar,
  Kv,
  LinkButton,
  Mono,
  OffsetPager,
  Panel,
  RowLink,
  SelectFilter,
  Stat,
  TextLink,
  ToggleFilter,
} from '@/src/components/ui';
import { paths } from '@/src/layout/paths';
import { ADMIN_TIMEZONE, adminGet, currentStaff } from '@/src/lib/api';
import { ago, dateTime, duration, number } from '@/src/lib/format';
import type {
  CronJob,
  CronJobDetail,
  CronOverview,
  CronRun,
  CronRunList,
  CronRunStatus,
  CronScript,
  CronTrigger,
  CronWorker,
  ScriptCategory,
} from '@/src/lib/types';

import { AutoRefresh } from './auto-refresh';
import { DeleteJobForm, EnableSwitch, JobForm, RunJobButton, RunScriptForm } from './forms';
import { CATEGORIES, DangerChip, RUN_STATUSES, RunStatusChip, TriggerChip, paramValue, statusLabel, timeoutLabel } from './labels';
import { isActiveRun, jobBusy, workerNotices, workerSummary } from './worker';

/**
 * What the server runs on its own clock (spec: cron-jobs §7).
 *
 * Three readings of one thing. **Jobs** is what is scheduled and whether it
 * is working; **Scripts** is everything the server can run, which is where a
 * new job starts; **Run history** is every run of either, scheduled or by
 * hand. Scripts live in the API's code — this page picks, schedules and runs
 * them, and never takes code.
 *
 * Controls are hidden or disabled by the person's permissions (`jobs.run`,
 * `jobs.edit`, `jobs.dangerous`) as a courtesy; the API refuses them either
 * way, and checks `jobs.dangerous` itself for any script that moves money or
 * data.
 */

export type JobsTab = 'jobs' | 'scripts' | 'runs';

export type JobsQuery = {
  tab: JobsTab;
  category: '' | ScriptCategory;
  kind: 'all' | 'builtin' | 'custom';
  failing: 'all' | 'failing';
  jobId: string;
  scriptKey: string;
  status: '' | CronRunStatus;
  trigger: '' | CronTrigger;
  offset: number;
  pageSize: number;
};

type Can = { run: boolean; edit: boolean; dangerous: boolean };

async function permissions(): Promise<Can> {
  const me = await currentStaff();
  if (!me) return { run: false, edit: false, dangerous: false };
  const top = me.kind === 'root' || me.role === 'admin';
  const held = new Set(me.effectivePermissions);
  const has = (permission: string) => top || held.has(permission);
  return { run: has('jobs.run'), edit: has('jobs.edit'), dangerous: has('jobs.dangerous') };
}

/** Built-ins in their groups' running order, then the ones made here by name. */
function inOrder(jobs: CronJob[]): CronJob[] {
  return [...jobs].sort((a, b) => {
    if (a.builtIn !== b.builtIn) return a.builtIn ? -1 : 1;
    const group = (a.group ?? '').localeCompare(b.group ?? '');
    if (group !== 0) return group;
    return a.order - b.order || a.name.localeCompare(b.name);
  });
}

function switchBlocked(job: CronJob, can: Can): string | null {
  if (!can.edit) return 'Pausing and resuming jobs needs the “edit scheduled jobs” permission.';
  if (!job.enabled && job.danger && !can.dangerous) return 'This job moves money or data. Resuming it needs the “dangerous scripts” permission.';
  if (!job.enabled && job.scriptMissing) return 'Its script is missing from the code, so it can\'t run.';
  return null;
}

function JobChips({ job }: { job: CronJob }) {
  return (
    <Stack direction="row" sx={{ flexWrap: 'wrap', gap: 0.5 }}>
      {job.builtIn && (
        <Label color="info" variant="soft">
          Built-in
        </Label>
      )}
      {job.danger && <DangerChip />}
      {job.scriptMissing && (
        <Label color="error" variant="filled">
          script missing
        </Label>
      )}
      {!job.enabled && (
        <Label color="default" variant="soft">
          paused
        </Label>
      )}
    </Stack>
  );
}

function NextRun({ job }: { job: CronJob }) {
  if (job.scriptMissing) return <Typography variant="body2" sx={{ color: 'error.main' }}>never — no script</Typography>;
  if (!job.enabled || !job.nextRunAt) return <Typography variant="body2" sx={{ color: 'text.disabled' }}>paused</Typography>;
  return (
    <Stack spacing={0}>
      <Typography variant="body2">{ago(job.nextRunAt)}</Typography>
      <Typography variant="caption" sx={{ color: 'text.secondary' }}>
        {dateTime(job.nextRunAt)}
      </Typography>
    </Stack>
  );
}

function LastRun({ job }: { job: CronJob }) {
  return (
    <Stack spacing={0.5} sx={{ alignItems: 'flex-start' }}>
      {job.running && job.runningRunId && job.lastRun?.id !== job.runningRunId && (
        <RowLink href={paths.dashboard.jobs.run(job.runningRunId)}>
          <RunStatusChip status="running" />
        </RowLink>
      )}
      {job.lastRun ? (
        <>
          <Stack direction="row" spacing={0.75} sx={{ alignItems: 'center' }}>
            <RowLink href={paths.dashboard.jobs.run(job.lastRun.id)}>
              <RunStatusChip status={job.lastRun.status} />
            </RowLink>
            <Typography variant="caption" sx={{ color: 'text.secondary' }}>
              {duration(job.lastRun.durationMs)}
            </Typography>
          </Stack>
          <Typography variant="caption" sx={{ color: 'text.secondary' }}>
            {ago(job.lastRun.startedAt)}
          </Typography>
        </>
      ) : (
        !job.running && (
          <Typography variant="body2" sx={{ color: 'text.disabled' }}>
            never run
          </Typography>
        )
      )}
      {job.consecutiveFailures > 0 && (
        <Label color="error" variant="filled">
          {job.consecutiveFailures === 1 ? 'failed last time' : `failed ${job.consecutiveFailures} in a row`}
        </Label>
      )}
      {job.skippedCount > 0 && job.lastSkippedAt && (
        <Typography variant="caption" sx={{ color: 'warning.main' }}>
          skipped {number(job.skippedCount)}× while still running, last {ago(job.lastSkippedAt)}
        </Typography>
      )}
    </Stack>
  );
}

function EditJobButton({ job, scripts, can, icon }: { job: CronJob; scripts: CronScript[]; can: Can; icon?: boolean }) {
  const disabled = !can.edit || (job.danger && !can.dangerous);
  const props = {
    title: `Edit “${job.name}”`,
    subtitle: job.builtIn
      ? 'Its schedule, time zone and settings. Changing the schedule or zone works out the next run again from now.'
      : 'Changing the schedule or zone works out the next run again from now.',
    maxWidth: 'md' as const,
    disabled,
  };
  const form = <JobForm job={job} scripts={scripts} adminZone={ADMIN_TIMEZONE} canDangerous={can.dangerous} />;
  return icon ? (
    <DialogIconButton
      icon="solar:pen-bold-duotone"
      tooltip={disabled ? (can.edit ? 'Editing this job needs the “dangerous scripts” permission' : 'Editing needs the “edit scheduled jobs” permission') : 'Edit'}
      {...props}
    >
      {form}
    </DialogIconButton>
  ) : (
    <DialogButton label="Edit" icon="solar:pen-bold-duotone" {...props}>
      {form}
    </DialogButton>
  );
}

function canRun(job: Pick<CronJob, 'danger'>, can: Can): boolean {
  return can.run && (!job.danger || can.dangerous);
}

/** Why Delete is greyed out, or null when it isn't. A job that moves money or data needs `jobs.dangerous` to delete. */
function deleteBlocked(job: CronJob, can: Can): string | null {
  if (job.danger && !can.dangerous) return 'This job moves money or data. Deleting it needs the “dangerous scripts” permission.';
  return null;
}

/** The worker is down or the queue can't be reached: said above everything else, error first. */
function WorkerBanner({ worker }: { worker: CronWorker | undefined }) {
  const notices = workerNotices(worker);
  if (notices.length === 0) return null;
  return (
    <Stack spacing={1.5}>
      {notices.map(notice => (
        <Alert key={notice.text} severity={notice.severity} variant={notice.severity === 'error' ? 'filled' : 'outlined'}>
          {notice.text}
        </Alert>
      ))}
    </Stack>
  );
}

function WorkerStat({ worker }: { worker: CronWorker | undefined }) {
  const summary = workerSummary(worker);
  const value =
    summary.state === 'online' ? (
      'Online'
    ) : summary.state === 'offline' ? (
      <Box component="span" sx={{ color: 'error.main' }}>
        Offline
      </Box>
    ) : (
      '—'
    );
  return (
    <Stat
      label="Worker"
      value={value}
      icon={summary.state === 'offline' ? 'solar:danger-triangle-bold-duotone' : 'solar:play-circle-bold-duotone'}
      goodDirection="none"
      hint={summary.hint}
    />
  );
}

// ─── The page ───────────────────────────────────────────────────────────────

export async function JobsView({ query }: { query: JobsQuery }) {
  const [data, can] = await Promise.all([adminGet<CronOverview>('/admin/cron'), permissions()]);
  const jobs = inOrder(data.jobs);
  const busy = jobs.filter(jobBusy).length;
  const failing = jobs.filter(job => job.consecutiveFailures > 0).length;
  const on = jobs.filter(job => job.enabled && !job.scriptMissing).length;
  const missing = jobs.filter(job => job.scriptMissing).length;
  const next = jobs
    .filter(job => job.enabled && job.nextRunAt)
    .sort((a, b) => Date.parse(a.nextRunAt!) - Date.parse(b.nextRunAt!))[0];

  return (
    <Stack spacing={3}>
      <WorkerBanner worker={data.worker} />
      <Grid container spacing={3}>
        <Grid size={{ xs: 12, sm: 6, md: 3 }}>
          <Stat
            label="Jobs on"
            value={`${number(on)} of ${number(jobs.length)}`}
            icon="solar:alarm-bold-duotone"
            goodDirection="none"
            hint={missing > 0 ? `${missing} with a missing script` : `${jobs.length - on} paused`}
          />
        </Grid>
        <Grid size={{ xs: 12, sm: 6, md: 3 }}>
          <WorkerStat worker={data.worker} />
        </Grid>
        <Grid size={{ xs: 12, sm: 6, md: 3 }}>
          <Stat
            label="Failing"
            value={number(failing)}
            icon={failing > 0 ? 'solar:danger-triangle-bold-duotone' : 'solar:check-circle-bold-duotone'}
            goodDirection="none"
            hint="failed their last run"
          />
        </Grid>
        <Grid size={{ xs: 12, sm: 6, md: 3 }}>
          <Stat
            label="Next run"
            value={next?.nextRunAt ? ago(next.nextRunAt) : '—'}
            icon="solar:clock-circle-bold-duotone"
            goodDirection="none"
            hint={next ? next.name : 'nothing scheduled'}
          />
        </Grid>
      </Grid>

      <Stack direction="row" spacing={2} sx={{ alignItems: 'center', flexWrap: 'wrap', gap: 1.5 }}>
        <ToggleFilter
          param="tab"
          value={query.tab}
          options={[
            { value: 'jobs', label: 'Jobs' },
            { value: 'scripts', label: 'Scripts' },
            { value: 'runs', label: 'Run history' },
          ]}
          resets="offset"
          ariaLabel="Show"
        />
        <AutoRefresh active={busy > 0} />
      </Stack>

      {query.tab === 'jobs' && <JobsList jobs={jobs} scripts={data.scripts} query={query} can={can} />}
      {query.tab === 'scripts' && <ScriptCatalog scripts={data.scripts} jobs={jobs} can={can} />}
      {query.tab === 'runs' && <RunHistory query={query} jobs={jobs} scripts={data.scripts} />}
    </Stack>
  );
}

function JobsList({ jobs, scripts, query, can }: { jobs: CronJob[]; scripts: CronScript[]; query: JobsQuery; can: Can }) {
  const shown = jobs.filter(
    job =>
      (!query.category || job.category === query.category) &&
      (query.kind === 'all' || (query.kind === 'builtin') === job.builtIn) &&
      (query.failing === 'all' || job.consecutiveFailures > 0),
  );

  return (
    <Panel
      title="Jobs"
      subtitle={`${number(shown.length)} of ${number(jobs.length)} shown · times in ${ADMIN_TIMEZONE}`}
      note="Built-in jobs in the same group run one after another in the order listed; every other job runs alongside them. A job still running when its next time comes round is skipped, never run twice at once."
      action={
        can.edit ? (
          <DialogButton
            label="New job"
            icon="solar:add-circle-bold-duotone"
            variant="contained"
            color="primary"
            title="New scheduled job"
            subtitle="Pick a script, its settings and when it runs. The preview shows the next five runs before anything is saved."
            maxWidth="md"
          >
            <JobForm scripts={scripts} adminZone={ADMIN_TIMEZONE} canDangerous={can.dangerous} />
          </DialogButton>
        ) : undefined
      }
      dense
    >
      <Box sx={{ px: 3, pb: 2 }}>
        <FilterBar>
          <SelectFilter
            label="Category"
            param="category"
            value={query.category}
            options={[{ value: '', label: 'Every category' }, ...CATEGORIES.map(category => ({ value: category, label: category }))]}
            width={170}
            resets={null}
          />
          <SelectFilter
            label="Kind"
            param="kind"
            value={query.kind}
            options={[
              { value: 'all', label: 'Built-in and custom' },
              { value: 'builtin', label: 'Built-in' },
              { value: 'custom', label: 'Made here' },
            ]}
            width={190}
            resets={null}
          />
          <ToggleFilter
            param="failing"
            value={query.failing}
            options={[
              { value: 'all', label: 'All' },
              { value: 'failing', label: 'Failing only' },
            ]}
            resets={null}
            ariaLabel="Failing"
          />
        </FilterBar>
      </Box>
      <DataTable
        columns={[
          { label: 'Job' },
          { label: 'Schedule', width: 200 },
          { label: 'Next run', width: 170 },
          { label: 'Last run', width: 180 },
          { label: 'On', width: 64 },
          { label: 'Actions', align: 'right', width: 220 },
        ]}
        rows={shown.map(job => ({
          key: job.id,
          tone: job.consecutiveFailures > 0 || job.scriptMissing ? 'danger' : 'default',
          cells: [
            <Stack key="job" spacing={0.5} sx={{ maxWidth: 380 }}>
              <RowLink href={paths.dashboard.jobs.job(job.id)} secondary={job.description || undefined}>
                {job.name}
              </RowLink>
              <JobChips job={job} />
              <Typography variant="caption" sx={{ color: 'text.disabled' }}>
                {job.scriptLabel} · <Mono>{job.scriptKey}</Mono>
              </Typography>
            </Stack>,
            <Stack key="schedule" spacing={0.25}>
              <Typography variant="body2">{job.scheduleText}</Typography>
              <Typography variant="caption" sx={{ color: 'text.secondary' }}>
                {job.timezone}
              </Typography>
              <Mono>{job.schedule}</Mono>
            </Stack>,
            <NextRun key="next" job={job} />,
            <LastRun key="last" job={job} />,
            <EnableSwitch key="on" job={job} disabledReason={switchBlocked(job, can)} />,
            <Stack key="actions" direction="row" spacing={0.5} sx={{ justifyContent: 'flex-end', alignItems: 'flex-start' }}>
              {canRun(job, can) && !job.scriptMissing && <RunJobButton job={job} name={job.name} />}
              <EditJobButton job={job} scripts={scripts} can={can} icon />
              <LinkButton href={paths.dashboard.jobs.job(job.id)} size="small" color="inherit">
                History
              </LinkButton>
            </Stack>,
          ],
        }))}
        empty={jobs.length === 0 ? 'No jobs yet. The built-in ones appear once the API has started.' : 'No job matches these filters.'}
      />
    </Panel>
  );
}

function ScriptCatalog({ scripts, jobs, can }: { scripts: CronScript[]; jobs: CronJob[]; can: Can }) {
  const byJob = new Map(jobs.map(job => [job.id, job]));
  const categories = [...CATEGORIES, ...new Set(scripts.map(script => script.category).filter(category => !CATEGORIES.includes(category)))];

  return (
    <Stack spacing={3}>
      {categories.map(category => {
        const inCategory = scripts.filter(script => script.category === category);
        if (inCategory.length === 0) return null;
        return (
          <Panel key={category} title={category} subtitle={`${inCategory.length} script${inCategory.length === 1 ? '' : 's'}`} dense>
            <DataTable
              columns={[
                { label: 'Script' },
                { label: 'Settings', width: 260 },
                { label: 'Actions', align: 'right', width: 240 },
              ]}
              rows={inCategory.map(script => {
                const builtIn = script.builtInJobId ? byJob.get(script.builtInJobId) : undefined;
                const runnable = can.run && (!script.danger || can.dangerous);
                const schedulable = can.edit && script.allowCustomJobs && (!script.danger || can.dangerous);
                return {
                  key: script.key,
                  cells: [
                    <Stack key="script" spacing={0.5} sx={{ maxWidth: 520 }}>
                      <Typography variant="subtitle2">{script.label}</Typography>
                      <Typography variant="body2" sx={{ color: 'text.secondary' }}>
                        {script.description}
                      </Typography>
                      <Stack direction="row" sx={{ flexWrap: 'wrap', gap: 0.5, alignItems: 'center' }}>
                        {script.danger && <DangerChip />}
                        <Mono>{script.key}</Mono>
                        <Typography variant="caption" sx={{ color: 'text.disabled' }}>
                          · stops after {timeoutLabel(script.timeoutMs)}
                        </Typography>
                      </Stack>
                      {script.builtInJobId && (
                        <Typography variant="caption" sx={{ color: 'text.secondary' }}>
                          Runs as the built-in job{' '}
                          <TextLink href={paths.dashboard.jobs.job(script.builtInJobId)} variant="caption">
                            {builtIn?.name ?? script.builtInJobId}
                          </TextLink>
                          {script.allowCustomJobs ? '' : ', and only there'}.
                        </Typography>
                      )}
                    </Stack>,
                    script.params.length === 0 ? (
                      <Typography key="params" variant="body2" sx={{ color: 'text.disabled' }}>
                        none
                      </Typography>
                    ) : (
                      <Stack key="params" spacing={0.25}>
                        {script.params.map(param => (
                          <Typography key={param.key} variant="caption" sx={{ color: 'text.secondary' }}>
                            {param.label}
                            {param.default !== undefined ? ` (default ${paramValue(param.default)})` : ''}
                            {param.required ? ' · required' : ''}
                          </Typography>
                        ))}
                      </Stack>
                    ),
                    <Stack key="actions" direction="row" spacing={1} sx={{ justifyContent: 'flex-end', flexWrap: 'wrap', gap: 1 }}>
                      {runnable && (
                        <DialogButton
                          label="Run now"
                          icon="solar:play-bold-duotone"
                          color={script.danger ? 'error' : 'primary'}
                          title={`Run ${script.label} now`}
                          subtitle="Once, by hand, with the settings below. It is recorded in Run history with your name."
                          maxWidth="md"
                        >
                          <RunScriptForm script={script} />
                        </DialogButton>
                      )}
                      {schedulable && (
                        <DialogButton
                          label="Schedule this"
                          icon="solar:calendar-add-bold-duotone"
                          title={`Schedule ${script.label}`}
                          subtitle="A job of your own that runs this script on a schedule."
                          maxWidth="md"
                        >
                          <JobForm scripts={[script]} adminZone={ADMIN_TIMEZONE} initialScriptKey={script.key} canDangerous={can.dangerous} />
                        </DialogButton>
                      )}
                      {!runnable && !schedulable && (
                        <Typography variant="caption" sx={{ color: 'text.disabled' }}>
                          {script.danger && can.run ? 'Needs the dangerous-scripts permission' : '—'}
                        </Typography>
                      )}
                    </Stack>,
                  ],
                };
              })}
            />
          </Panel>
        );
      })}
      {scripts.length === 0 && (
        <Alert severity="info" variant="outlined">
          The API has no scripts in its catalog.
        </Alert>
      )}
    </Stack>
  );
}

// ─── Runs ───────────────────────────────────────────────────────────────────

/** The runs, newest first: a row opens the run with its result, error and log. */
export function RunsTable({ runs, showJob = true, empty }: { runs: CronRun[]; showJob?: boolean; empty: string }) {
  return (
    <DataTable
      columns={[
        { label: 'Status', width: 130 },
        ...(showJob ? [{ label: 'Job or script' }] : []),
        { label: 'Trigger', width: 120 },
        { label: 'Who', width: 160 },
        { label: 'Started', width: 200 },
        { label: 'Took', align: 'right', width: 90 },
      ]}
      rows={runs.map(run => ({
        key: run.id,
        tone: run.status === 'failed' || run.status === 'timed_out' ? 'danger' : 'default',
        cells: [
          <RowLink key="status" href={paths.dashboard.jobs.run(run.id)}>
            <RunStatusChip status={run.status} />
          </RowLink>,
          ...(showJob
            ? [
                <RowLink key="what" href={paths.dashboard.jobs.run(run.id)} secondary={run.error ? run.error.slice(0, 140) : run.scriptKey}>
                  {run.jobName ?? `${run.scriptLabel} (by hand)`}
                </RowLink>,
              ]
            : []),
          <TriggerChip key="trigger" trigger={run.trigger} />,
          <Typography key="who" variant="body2">
            {run.actor ?? 'the scheduler'}
          </Typography>,
          <Stack key="started" spacing={0}>
            <RowLink href={paths.dashboard.jobs.run(run.id)}>{dateTime(run.startedAt)}</RowLink>
            <Typography variant="caption" sx={{ color: 'text.secondary' }}>
              {ago(run.startedAt)}
            </Typography>
            {!showJob && run.error && (
              <Typography variant="caption" sx={{ color: 'error.main' }}>
                {run.error.slice(0, 140)}
              </Typography>
            )}
          </Stack>,
          run.status === 'running' ? 'running…' : run.status === 'queued' ? 'waiting…' : duration(run.durationMs),
        ],
      }))}
      empty={empty}
    />
  );
}

async function RunHistory({ query, jobs, scripts }: { query: JobsQuery; jobs: CronJob[]; scripts: CronScript[] }) {
  const page = Math.floor(query.offset / query.pageSize) + 1;
  const list = await adminGet<CronRunList>('/admin/cron/runs', {
    jobId: query.jobId || undefined,
    scriptKey: query.scriptKey || undefined,
    status: query.status || undefined,
    trigger: query.trigger || undefined,
    page,
    pageSize: query.pageSize,
  });
  const anyRunning = list.runs.some(run => isActiveRun(run.status));

  return (
    <Panel
      title="Run history"
      subtitle={`${number(list.total)} run${list.total === 1 ? '' : 's'} · newest first · times in ${ADMIN_TIMEZONE}`}
      note="Runs are kept for 30 days. Open one for what it returned, its error and its log."
      dense
    >
      <Box sx={{ px: 3, pb: 2 }}>
        <Stack spacing={1.5}>
          <FilterBar>
            <SelectFilter
              label="Job"
              param="jobId"
              value={query.jobId}
              options={[{ value: '', label: 'Every job' }, ...jobs.map(job => ({ value: job.id, label: job.name }))]}
              width={220}
            />
            <SelectFilter
              label="Script"
              param="scriptKey"
              value={query.scriptKey}
              options={[{ value: '', label: 'Every script' }, ...scripts.map(script => ({ value: script.key, label: script.label }))]}
              width={220}
            />
            <SelectFilter
              label="Status"
              param="status"
              value={query.status}
              options={[{ value: '', label: 'Any status' }, ...RUN_STATUSES.map(status => ({ value: status, label: statusLabel(status) }))]}
              width={150}
            />
            <SelectFilter
              label="Trigger"
              param="trigger"
              value={query.trigger}
              options={[
                { value: '', label: 'Scheduled or by hand' },
                { value: 'schedule', label: 'On schedule' },
                { value: 'manual', label: 'By hand' },
              ]}
              width={190}
            />
          </FilterBar>
          <AutoRefresh active={anyRunning} />
        </Stack>
      </Box>
      <RunsTable runs={list.runs} empty="No runs match these filters." />
      <OffsetPager total={list.total} offset={(list.page - 1) * list.pageSize} limit={list.pageSize} />
    </Panel>
  );
}

// ─── One job ────────────────────────────────────────────────────────────────

export async function JobDetailView({ jobId }: { jobId: string }) {
  const [detail, can] = await Promise.all([
    adminGet<CronJobDetail>(`/admin/cron/jobs/${encodeURIComponent(jobId)}`),
    permissions(),
  ]);
  const { job, script, runs } = detail;
  const paramEntries = Object.entries(job.params);
  const anyRunning = jobBusy(job) || runs.some(run => isActiveRun(run.status));
  const deleteReason = deleteBlocked(job, can);

  return (
    <Stack spacing={3}>
      <Stack direction="row" spacing={1} sx={{ alignItems: 'center', flexWrap: 'wrap', gap: 1 }}>
        <Typography variant="h5" sx={{ mr: 1 }}>
          {job.name}
        </Typography>
        <JobChips job={job} />
      </Stack>
      {job.description && (
        <Typography variant="body2" sx={{ color: 'text.secondary', mt: -2 }}>
          {job.description}
        </Typography>
      )}
      {job.scriptMissing && (
        <Alert severity="error" variant="outlined">
          The code no longer has the script “{job.scriptKey}”, so this job never runs.{' '}
          {job.builtIn ? 'Deploy the code that has it again.' : 'Delete the job, or deploy the code that has the script again.'}
        </Alert>
      )}

      <Stack direction="row" spacing={1.5} sx={{ alignItems: 'flex-start', flexWrap: 'wrap', gap: 1.5 }}>
        <Stack direction="row" spacing={0.5} sx={{ alignItems: 'center' }}>
          <EnableSwitch job={job} disabledReason={switchBlocked(job, can)} />
          <Typography variant="body2" sx={{ pt: 0.5 }}>
            {job.enabled ? 'On' : 'Paused'}
          </Typography>
        </Stack>
        {canRun(job, can) && !job.scriptMissing && <RunJobButton job={job} name={job.name} />}
        <EditJobButton job={job} scripts={script ? [script] : []} can={can} />
        {!job.builtIn && can.edit && (
          <Tooltip title={deleteReason ?? ''}>
            {/* A disabled button swallows the pointer events the tooltip needs, so the span carries them. */}
            <span>
              <DialogButton
                label="Delete"
                icon="solar:trash-bin-minimalistic-bold-duotone"
                color="error"
                title={`Delete “${job.name}”`}
                disabled={Boolean(deleteReason)}
              >
                <DeleteJobForm job={job} />
              </DialogButton>
            </span>
          </Tooltip>
        )}
        <AutoRefresh active={anyRunning} />
      </Stack>

      <Grid container spacing={3}>
        <Grid size={{ xs: 12, md: 6 }}>
          <Panel title="When it runs">
            <Kv
              items={[
                { label: 'Schedule', value: job.scheduleText, hint: `${job.schedule} · ${job.timezone}` },
                {
                  label: 'Next run',
                  value: job.enabled && job.nextRunAt ? `${dateTime(job.nextRunAt)} (${ago(job.nextRunAt)})` : 'paused',
                  hint: job.enabled && job.nextRunAt && job.timezone !== ADMIN_TIMEZONE ? dateTime(job.nextRunAt, job.timezone) : undefined,
                },
                {
                  label: 'Last run',
                  value: job.lastRun ? <RunStatusChip status={job.lastRun.status} /> : 'never',
                  hint: job.lastRun ? `${dateTime(job.lastRun.startedAt)} · took ${duration(job.lastRun.durationMs)}` : undefined,
                },
                {
                  label: 'Failures in a row',
                  value: number(job.consecutiveFailures),
                },
                {
                  label: 'Skipped while running',
                  value: number(job.skippedCount),
                  hint: job.lastSkippedAt ? `last ${dateTime(job.lastSkippedAt)}` : undefined,
                },
                ...(job.group ? [{ label: 'Runs in group', value: `${job.group}, number ${job.order}`, hint: 'one after another, in this order' }] : []),
                { label: 'Stops after', value: timeoutLabel(job.timeoutMs) },
              ]}
            />
          </Panel>
        </Grid>
        <Grid size={{ xs: 12, md: 6 }}>
          <Panel title="What it runs">
            <Kv
              items={[
                { label: 'Script', value: job.scriptLabel, hint: job.scriptKey },
                { label: 'Category', value: job.category },
                ...(paramEntries.length === 0
                  ? [{ label: 'Settings', value: 'none' }]
                  : paramEntries.map(([key, value]) => ({ label: key, value: paramValue(value) }))),
                ...(job.defaults
                  ? [{ label: 'Code default', value: job.defaults.scheduleText ?? job.defaults.schedule, hint: `${job.defaults.scheduleText ? `${job.defaults.schedule} · ` : ''}${job.defaults.timezone}${Object.keys(job.defaults.params).length ? ` · ${JSON.stringify(job.defaults.params)}` : ''}` }]
                  : []),
                { label: 'Created', value: dateTime(job.createdAt), hint: job.createdBy ? `by ${job.createdBy}` : undefined },
                { label: 'Changed', value: dateTime(job.updatedAt), hint: job.updatedBy ? `by ${job.updatedBy}` : undefined },
              ]}
            />
          </Panel>
        </Grid>
      </Grid>

      <Panel
        title="Runs"
        subtitle={`The latest ${runs.length}, newest first`}
        action={
          <LinkButton href={`${paths.dashboard.jobs.root}?tab=runs&jobId=${encodeURIComponent(job.id)}`} size="small" color="inherit">
            All its runs
          </LinkButton>
        }
        dense
      >
        <RunsTable runs={runs} showJob={false} empty="It hasn't run yet." />
      </Panel>
    </Stack>
  );
}

// ─── One run ────────────────────────────────────────────────────────────────

export async function RunDetailView({ runId }: { runId: string }) {
  const { run } = await adminGet<{ run: CronRun }>(`/admin/cron/runs/${encodeURIComponent(runId)}`);
  const logs = run.logs ?? [];
  const truncated =
    run.result && typeof run.result === 'object' && (run.result as { truncated?: unknown }).truncated === true;

  return (
    <Stack spacing={3}>
      <Stack direction="row" spacing={1} sx={{ alignItems: 'center', flexWrap: 'wrap', gap: 1 }}>
        <Typography variant="h5" sx={{ mr: 1 }}>
          {run.jobName ?? run.scriptLabel}
        </Typography>
        <RunStatusChip status={run.status} />
        <TriggerChip trigger={run.trigger} />
        <AutoRefresh active={isActiveRun(run.status)} />
      </Stack>

      {run.status === 'queued' && (
        <Alert severity="info" variant="outlined">
          Waiting for the worker to pick it up. If no worker takes it within 15 minutes it is marked abandoned and nothing runs.
        </Alert>
      )}
      {run.status === 'skipped' && !run.error && (
        <Alert severity="info" variant="outlined">
          Not started: the job was already running when the worker reached this one. Nothing ran.
        </Alert>
      )}

      {run.error && (
        <Alert severity="error" variant="outlined" sx={{ whiteSpace: 'pre-wrap', wordBreak: 'break-word' }}>
          {run.error}
        </Alert>
      )}

      <Grid container spacing={3}>
        <Grid size={{ xs: 12, md: 5 }}>
          <Panel title="The run">
            <Kv
              items={[
                {
                  label: 'Job',
                  value: run.jobId ? (
                    <TextLink href={paths.dashboard.jobs.job(run.jobId)}>{run.jobName ?? run.jobId}</TextLink>
                  ) : (
                    'none — the script was run by hand'
                  ),
                },
                { label: 'Script', value: run.scriptLabel, hint: run.scriptKey },
                { label: 'Started by', value: run.actor ?? 'the scheduler' },
                { label: 'Started', value: dateTime(run.startedAt), hint: ago(run.startedAt) },
                { label: 'Finished', value: run.finishedAt ? dateTime(run.finishedAt) : 'not yet' },
                {
                  label: 'Took',
                  value: run.status === 'running' ? 'still running' : run.status === 'queued' ? 'not started yet' : duration(run.durationMs),
                },
                { label: 'Server', value: <Mono>{run.instanceId}</Mono> },
                { label: 'Run id', value: <Mono>{run.id}</Mono> },
              ]}
            />
            <Evidence data={run.params} label="Settings it ran with" />
          </Panel>
        </Grid>
        <Grid size={{ xs: 12, md: 7 }}>
          <Panel
            title="What it returned"
            subtitle={truncated ? 'Over 64 KB, so only the start was kept' : undefined}
          >
            {run.result === null || run.result === undefined ? (
              <Typography variant="body2" sx={{ color: 'text.disabled' }}>
                {run.status === 'running'
                  ? 'Nothing yet — it is still running.'
                  : run.status === 'queued'
                    ? 'Nothing yet — it hasn\'t started.'
                    : 'Nothing.'}
              </Typography>
            ) : (
              <Evidence data={run.result} label="" />
            )}
          </Panel>
        </Grid>
      </Grid>

      <Panel title="Log" subtitle={`${logs.length} line${logs.length === 1 ? '' : 's'} · the last 200 are kept`}>
        {logs.length === 0 ? (
          <Typography variant="body2" sx={{ color: 'text.disabled' }}>
            It logged nothing.
          </Typography>
        ) : (
          <Box
            component="pre"
            sx={{
              m: 0,
              p: 1.5,
              borderRadius: 1,
              bgcolor: 'var(--mui-palette-background-neutral)',
              fontFamily: 'var(--font-geist-mono)',
              fontSize: 12,
              lineHeight: 1.6,
              overflow: 'auto',
              maxHeight: 480,
              whiteSpace: 'pre-wrap',
              wordBreak: 'break-word',
            }}
          >
            {logs.join('\n')}
          </Box>
        )}
      </Panel>
    </Stack>
  );
}
