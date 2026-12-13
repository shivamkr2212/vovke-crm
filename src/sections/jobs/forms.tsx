'use client';

import { useActionState, useEffect, useMemo, useState } from 'react';
import Link from 'next/link';

import Alert from '@mui/material/Alert';
import Autocomplete from '@mui/material/Autocomplete';
import Box from '@mui/material/Box';
import Button from '@mui/material/Button';
import Chip from '@mui/material/Chip';
import CircularProgress from '@mui/material/CircularProgress';
import Divider from '@mui/material/Divider';
import FormControlLabel from '@mui/material/FormControlLabel';
import Grid from '@mui/material/Grid';
import MenuItem from '@mui/material/MenuItem';
import Stack from '@mui/material/Stack';
import Switch from '@mui/material/Switch';
import TextField from '@mui/material/TextField';
import Tooltip from '@mui/material/Tooltip';
import Typography from '@mui/material/Typography';

import { Iconify } from '@/src/components/iconify/iconify';
import { DialogButton } from '@/src/components/ui/dialog-button';
import { paths } from '@/src/layout/paths';
import { dateTime } from '@/src/lib/format';
import type { CronJob, CronPreview, CronScript, ScriptParam } from '@/src/lib/types';

import {
  deleteJob,
  previewSchedule,
  resetJob,
  runJob,
  runScript,
  saveJob,
  setJobEnabled,
  type JobActionState,
} from './actions';
import { paramValue } from './labels';
import { bodyOf, draftOf, type ParamDraft } from './params';
import {
  MINUTE_STEPS,
  PRESET_KINDS,
  WEEKDAY_LABELS,
  fromCron,
  parseTime,
  presetNote,
  presetProblem,
  switchKind,
  timeValue,
  toCron,
  type PresetKind,
  type SchedulePreset,
} from './schedule';
import { jobBusy } from './worker';

function Said({ state }: { state: JobActionState }) {
  if (!state.ok && !state.error) return null;
  return (
    <Alert severity={state.error ? 'error' : 'success'} variant="outlined">
      {state.error ?? state.ok}
      {state.runId && (
        <>
          {' '}
          <Link href={paths.dashboard.jobs.run(state.runId)}>Open the run</Link>
        </>
      )}
      {state.jobId && (
        <>
          {' '}
          <Link href={paths.dashboard.jobs.job(state.jobId)}>Open the job</Link>
        </>
      )}
    </Alert>
  );
}

// ─── A script's settings ────────────────────────────────────────────────────

/** The fields a script's settings need, drawn from the catalog's own descriptors. */
export function ParamFields({
  params,
  draft,
  onChange,
  disabled,
}: {
  params: ScriptParam[];
  draft: ParamDraft;
  onChange: (next: ParamDraft) => void;
  disabled?: boolean;
}) {
  if (params.length === 0) {
    return (
      <Typography variant="body2" sx={{ color: 'text.secondary' }}>
        This script has no settings.
      </Typography>
    );
  }
  const set = (key: string, value: string | boolean) => onChange({ ...draft, [key]: value });
  return (
    <Grid container spacing={2}>
      {params.map(param => {
        const help = [param.help, param.default !== undefined ? `Default: ${paramValue(param.default)}` : null]
          .filter(Boolean)
          .join(' · ');
        if (param.type === 'boolean') {
          return (
            <Grid key={param.key} size={12}>
              <FormControlLabel
                control={
                  <Switch checked={draft[param.key] === true} onChange={event => set(param.key, event.target.checked)} disabled={disabled} />
                }
                label={param.label}
              />
              {help && (
                <Typography variant="caption" sx={{ color: 'text.secondary', display: 'block', ml: 6, mt: -0.5 }}>
                  {help}
                </Typography>
              )}
            </Grid>
          );
        }
        const value = typeof draft[param.key] === 'string' ? (draft[param.key] as string) : '';
        if (param.type === 'enum') {
          return (
            <Grid key={param.key} size={{ xs: 12, sm: 6 }}>
              <TextField
                select
                label={param.label}
                value={value}
                onChange={event => set(param.key, event.target.value)}
                size="small"
                fullWidth
                required={param.required}
                disabled={disabled}
                helperText={help || undefined}
              >
                {!param.required && (
                  <MenuItem value="">
                    <em>Default</em>
                  </MenuItem>
                )}
                {(param.options ?? []).map(option => (
                  <MenuItem key={option.value} value={option.value}>
                    {option.label}
                  </MenuItem>
                ))}
              </TextField>
            </Grid>
          );
        }
        const range =
          param.type === 'number' && (param.min !== undefined || param.max !== undefined)
            ? `${param.min ?? '…'} to ${param.max ?? '…'}`
            : null;
        return (
          <Grid key={param.key} size={{ xs: 12, sm: 6 }}>
            <TextField
              label={param.label}
              value={value}
              onChange={event => set(param.key, event.target.value)}
              type={param.type === 'number' ? 'number' : 'text'}
              size="small"
              fullWidth
              required={param.required}
              disabled={disabled}
              helperText={[range, help].filter(Boolean).join(' · ') || undefined}
              slotProps={{
                htmlInput:
                  param.type === 'number'
                    ? { min: param.min, max: param.max, step: 'any' }
                    : { maxLength: param.maxLength ?? 200 },
              }}
            />
          </Grid>
        );
      })}
    </Grid>
  );
}

// ─── The schedule ───────────────────────────────────────────────────────────

type PreviewAnswer = CronPreview | { valid: null; error: string };

/** What the API makes of a schedule, asked for a moment after the typing stops. */
function useSchedulePreview(schedule: string | null, timezone: string) {
  const key = `${schedule ?? ''}|${timezone}`;
  const [answered, setAnswered] = useState<{ key: string; answer: PreviewAnswer } | null>(null);

  useEffect(() => {
    if (!schedule || !timezone) return undefined;
    let alive = true;
    const timer = window.setTimeout(() => {
      previewSchedule(schedule, timezone)
        .then(answer => {
          if (alive) setAnswered({ key, answer });
        })
        .catch(() => {
          if (alive) setAnswered({ key, answer: { valid: null, error: 'The preview could not be loaded. The schedule can still be saved; the API checks it.' } });
        });
    }, 400);
    return () => {
      alive = false;
      window.clearTimeout(timer);
    };
  }, [schedule, timezone, key]);

  const answer = answered && answered.key === key ? answered.answer : null;
  return { answer, loading: Boolean(schedule && timezone) && !answer };
}

function zoneList(current: string, adminZone: string): string[] {
  let zones: string[] = [];
  try {
    zones = Intl.supportedValuesOf('timeZone');
  } catch {
    zones = [];
  }
  return [...new Set([adminZone, 'UTC', current, ...zones].filter(Boolean))];
}

function TimeField({
  hour,
  minute,
  onChange,
  disabled,
}: {
  hour: number;
  minute: number;
  onChange: (time: { hour: number; minute: number }) => void;
  disabled?: boolean;
}) {
  return (
    <TextField
      label="At"
      type="time"
      size="small"
      value={timeValue(hour, minute)}
      onChange={event => {
        const time = parseTime(event.target.value);
        if (time) onChange(time);
      }}
      disabled={disabled}
      slotProps={{ inputLabel: { shrink: true }, htmlInput: { step: 60 } }}
      sx={{ width: 140 }}
    />
  );
}

/**
 * Presets for the schedules people actually want, and the five cron fields
 * for anything else. The preview under it is the API's own reading, in the
 * job's time zone, so what it lists is what will happen.
 */
export function ScheduleBuilder({
  preset,
  onPreset,
  timezone,
  onTimezone,
  adminZone,
  disabled,
}: {
  preset: SchedulePreset;
  onPreset: (next: SchedulePreset) => void;
  timezone: string;
  onTimezone: (zone: string) => void;
  adminZone: string;
  disabled?: boolean;
}) {
  const zones = useMemo(() => zoneList(timezone, adminZone), [timezone, adminZone]);
  const problem = presetProblem(preset);
  const note = presetNote(preset);
  const schedule = problem ? null : toCron(preset);
  const { answer, loading } = useSchedulePreview(schedule, timezone);

  return (
    <Stack spacing={2}>
      <Stack direction={{ xs: 'column', sm: 'row' }} spacing={2} sx={{ alignItems: { sm: 'flex-start' } }}>
        <TextField
          select
          label="Runs"
          size="small"
          value={preset.kind}
          onChange={event => onPreset(switchKind(preset, event.target.value as PresetKind))}
          disabled={disabled}
          sx={{ minWidth: 220 }}
        >
          {PRESET_KINDS.map(kind => (
            <MenuItem key={kind.value} value={kind.value}>
              {kind.label}
            </MenuItem>
          ))}
        </TextField>

        {preset.kind === 'minutes' && (
          <TextField
            select
            label="Every"
            size="small"
            value={preset.every}
            onChange={event => onPreset({ kind: 'minutes', every: Number(event.target.value) })}
            disabled={disabled}
            sx={{ width: 160 }}
          >
            {MINUTE_STEPS.map(step => (
              <MenuItem key={step} value={step}>
                {step === 1 ? 'minute' : `${step} minutes`}
              </MenuItem>
            ))}
          </TextField>
        )}

        {preset.kind === 'hourly' && (
          <TextField
            label="Minutes past the hour"
            type="number"
            size="small"
            value={Number.isNaN(preset.minute) ? '' : preset.minute}
            onChange={event => onPreset({ kind: 'hourly', minute: event.target.value === '' ? Number.NaN : Number(event.target.value) })}
            disabled={disabled}
            slotProps={{ htmlInput: { min: 0, max: 59 } }}
            sx={{ width: 200 }}
          />
        )}

        {(preset.kind === 'daily' || preset.kind === 'weekly' || preset.kind === 'monthly') && (
          <TimeField
            hour={preset.hour}
            minute={preset.minute}
            onChange={time => onPreset({ ...preset, ...time })}
            disabled={disabled}
          />
        )}

        {preset.kind === 'monthly' && (
          <TextField
            select
            label="On day"
            size="small"
            value={preset.day}
            onChange={event => onPreset({ ...preset, day: Number(event.target.value) })}
            disabled={disabled}
            sx={{ width: 120 }}
          >
            {Array.from({ length: 31 }, (_, index) => index + 1).map(day => (
              <MenuItem key={day} value={day}>
                {day}
              </MenuItem>
            ))}
          </TextField>
        )}

        {preset.kind === 'custom' && (
          <TextField
            label="Cron schedule"
            size="small"
            value={preset.expression}
            onChange={event => onPreset({ kind: 'custom', expression: event.target.value })}
            disabled={disabled}
            placeholder="0 3 * * *"
            helperText="Five fields: minute, hour, day of month, month, day of week. No seconds, and at most once a minute."
            slotProps={{ htmlInput: { style: { fontFamily: 'var(--font-geist-mono)' } } }}
            sx={{ flex: 1 }}
          />
        )}
      </Stack>

      {preset.kind === 'weekly' && (
        <Stack direction="row" sx={{ flexWrap: 'wrap', gap: 0.75 }}>
          {WEEKDAY_LABELS.map((label, day) => {
            const on = preset.days.includes(day);
            return (
              <Chip
                key={label}
                label={label}
                color={on ? 'primary' : 'default'}
                variant={on ? 'filled' : 'outlined'}
                disabled={disabled}
                onClick={() =>
                  onPreset({ ...preset, days: on ? preset.days.filter(other => other !== day) : [...preset.days, day].sort((a, b) => a - b) })
                }
              />
            );
          })}
        </Stack>
      )}

      <Autocomplete
        options={zones}
        value={timezone}
        onChange={(_event, zone) => {
          if (zone) onTimezone(zone);
        }}
        disableClearable
        disabled={disabled}
        size="small"
        renderInput={props => (
          <TextField
            {...props}
            label="Time zone"
            helperText={`The schedule is read on this zone's clock, summer time included. The panel's own is ${adminZone}.`}
          />
        )}
        sx={{ maxWidth: 420 }}
      />

      <Box sx={{ p: 1.5, borderRadius: 1, border: '1px dashed', borderColor: 'divider' }}>
        {problem ? (
          <Typography variant="body2" sx={{ color: 'error.main' }}>
            {problem}
          </Typography>
        ) : loading ? (
          <Stack direction="row" spacing={1} sx={{ alignItems: 'center' }}>
            <CircularProgress size={14} />
            <Typography variant="body2" sx={{ color: 'text.secondary' }}>
              Working out the next runs…
            </Typography>
          </Stack>
        ) : answer?.valid === true ? (
          <Stack spacing={0.75}>
            <Typography variant="subtitle2">
              {answer.scheduleText}{' '}
              <Typography component="span" variant="caption" sx={{ color: 'text.secondary', fontFamily: 'var(--font-geist-mono)' }}>
                {schedule} · {timezone}
              </Typography>
            </Typography>
            <Typography variant="caption" sx={{ color: 'text.secondary' }}>
              The next {answer.next.length} runs:
            </Typography>
            {answer.next.map(at => (
              <Typography key={at} variant="body2">
                {dateTime(at, timezone)}
                {timezone !== adminZone && (
                  <Typography component="span" variant="caption" sx={{ color: 'text.disabled', ml: 1 }}>
                    {dateTime(at, adminZone)}
                  </Typography>
                )}
              </Typography>
            ))}
          </Stack>
        ) : (
          <Typography variant="body2" sx={{ color: answer?.valid === false ? 'error.main' : 'text.secondary' }}>
            {answer?.error ?? 'No preview yet.'}
          </Typography>
        )}
        {note && (
          <Typography variant="caption" sx={{ color: 'warning.main', display: 'block', mt: 1 }}>
            {note}
          </Typography>
        )}
      </Box>
    </Stack>
  );
}

// ─── Create and edit ────────────────────────────────────────────────────────

/**
 * One job's form: a new one (from any script that allows custom jobs), or an
 * existing one, whose script stays what it is. A built-in's name and
 * description are the code's, so only its schedule, zone and settings are
 * open here.
 */
export function JobForm({
  job,
  scripts,
  adminZone,
  initialScriptKey,
  canDangerous,
}: {
  /** Absent for a new job. */
  job?: CronJob;
  scripts: CronScript[];
  adminZone: string;
  initialScriptKey?: string;
  canDangerous: boolean;
}) {
  const [state, action, pending] = useActionState<JobActionState, FormData>(saveJob, {});
  const editing = Boolean(job);
  const pickable = scripts.filter(script => script.allowCustomJobs);
  const startKey = job?.scriptKey ?? initialScriptKey ?? pickable.find(script => !script.danger || canDangerous)?.key ?? '';

  const [scriptKey, setScriptKey] = useState(startKey);
  const script = scripts.find(candidate => candidate.key === scriptKey);
  const [name, setName] = useState(job?.name ?? (initialScriptKey ? (script?.label ?? '') : ''));
  const [description, setDescription] = useState(job?.description ?? '');
  const [draft, setDraft] = useState<ParamDraft>(() => draftOf(script?.params ?? [], job?.params ?? {}));
  const [preset, setPreset] = useState<SchedulePreset>(() => fromCron(job?.schedule ?? '0 3 * * *'));
  const [timezone, setTimezone] = useState(job?.timezone ?? adminZone);
  const [enabled, setEnabled] = useState(true);

  const params = bodyOf(script?.params ?? [], draft);
  // A job whose script is gone keeps the settings it had; there is nothing to draw them from.
  const paramsJson = job && !script ? JSON.stringify(job.params) : params.ok ? JSON.stringify(params.params) : '';
  const problem = presetProblem(preset);
  const blocked =
    (!script && !editing && 'Pick the script it runs.') ||
    (script && !params.ok && params.error) ||
    problem ||
    (script?.danger && !canDangerous && 'This script moves money or data. Scheduling it needs the “dangerous scripts” permission.') ||
    null;

  return (
    <Stack component="form" action={action} spacing={2.5}>
      <input type="hidden" name="intent" value={editing ? 'edit' : 'create'} />
      {job && <input type="hidden" name="jobId" value={job.id} />}
      <input type="hidden" name="builtIn" value={String(job?.builtIn ?? false)} />
      <input type="hidden" name="scriptKey" value={scriptKey} />
      <input type="hidden" name="params" value={paramsJson} />
      <input type="hidden" name="schedule" value={problem ? '' : toCron(preset)} />
      <input type="hidden" name="timezone" value={timezone} />
      <input type="hidden" name="enabled" value={enabled ? 'on' : 'off'} />

      {job?.builtIn ? (
        <Box>
          <Typography variant="subtitle2">{job.name}</Typography>
          <Typography variant="body2" sx={{ color: 'text.secondary' }}>
            {job.description}
          </Typography>
          <Typography variant="caption" sx={{ color: 'text.disabled' }}>
            Built in: its name and description come from the code.
          </Typography>
        </Box>
      ) : (
        <Grid container spacing={2}>
          <Grid size={{ xs: 12, md: 5 }}>
            <TextField
              label="Name"
              value={name}
              onChange={event => setName(event.target.value)}
              size="small"
              fullWidth
              required
              disabled={pending}
              slotProps={{ htmlInput: { maxLength: 100 } }}
            />
          </Grid>
          <Grid size={{ xs: 12, md: 7 }}>
            <TextField
              label="Description"
              value={description}
              onChange={event => setDescription(event.target.value)}
              size="small"
              fullWidth
              disabled={pending}
              helperText="Why it exists, for whoever reads the list next"
              slotProps={{ htmlInput: { maxLength: 300 } }}
            />
          </Grid>
        </Grid>
      )}

      {editing ? (
        <Box>
          <Typography variant="caption" sx={{ color: 'text.secondary' }}>
            Script
          </Typography>
          <Typography variant="body2">
            {job?.scriptLabel}{' '}
            <Typography component="span" variant="caption" sx={{ color: 'text.disabled', fontFamily: 'var(--font-geist-mono)' }}>
              {job?.scriptKey}
            </Typography>
          </Typography>
          {!script && (
            <Alert severity="warning" variant="outlined" sx={{ mt: 1 }}>
              The code no longer has this script, so the job never runs. Its settings are kept as they were.
            </Alert>
          )}
        </Box>
      ) : (
        <TextField
          select
          label="Script"
          value={scriptKey}
          onChange={event => {
            const next = scripts.find(candidate => candidate.key === event.target.value);
            setScriptKey(event.target.value);
            setDraft(draftOf(next?.params ?? []));
            if (!name.trim() && next) setName(next.label);
          }}
          size="small"
          fullWidth
          required
          disabled={pending}
          helperText={script?.description ?? 'Only scripts that may run as a job of their own are listed.'}
        >
          {pickable.map(option => (
            <MenuItem key={option.key} value={option.key} disabled={option.danger && !canDangerous}>
              {option.label}
              {option.danger ? ' — moves money or data' : ''}
              {option.danger && !canDangerous ? ' (needs the dangerous-scripts permission)' : ''}
            </MenuItem>
          ))}
        </TextField>
      )}

      {script && (
        <Box>
          <Typography variant="subtitle2" sx={{ mb: 1.5 }}>
            Settings
          </Typography>
          <ParamFields params={script.params} draft={draft} onChange={setDraft} disabled={pending} />
        </Box>
      )}

      <Box>
        <Typography variant="subtitle2" sx={{ mb: 1.5 }}>
          Schedule
        </Typography>
        <ScheduleBuilder
          preset={preset}
          onPreset={setPreset}
          timezone={timezone}
          onTimezone={setTimezone}
          adminZone={adminZone}
          disabled={pending}
        />
      </Box>

      <Said state={state} />
      <Stack direction="row" spacing={2} sx={{ alignItems: 'center', flexWrap: 'wrap', gap: 1 }}>
        {!editing && (
          <FormControlLabel
            control={<Switch checked={enabled} onChange={event => setEnabled(event.target.checked)} disabled={pending} color="success" />}
            label={enabled ? 'Starts on its schedule' : 'Saved paused'}
          />
        )}
        <Button type="submit" variant="contained" loading={pending} disabled={Boolean(blocked)}>
          {editing ? 'Save' : 'Create job'}
        </Button>
        {blocked && (
          <Typography variant="caption" sx={{ color: 'text.secondary' }}>
            {blocked}
          </Typography>
        )}
      </Stack>

      {job?.builtIn && job.defaults && (
        <>
          <Divider />
          <ResetJobForm job={job} disabled={job.danger && !canDangerous} />
        </>
      )}
    </Stack>
  );
}

/** A built-in back to what the code ships — shown, so nobody resets blind. */
export function ResetJobForm({ job, disabled }: { job: CronJob; disabled?: boolean }) {
  const [state, action, pending] = useActionState<JobActionState, FormData>(resetJob, {});
  if (!job.defaults) return null;
  const { schedule, timezone, params, scheduleText } = job.defaults;
  const paramText = Object.entries(params).map(([key, value]) => `${key}: ${paramValue(value)}`).join(', ');
  const same =
    schedule === job.schedule && timezone === job.timezone && JSON.stringify(params) === JSON.stringify(job.params) && job.enabled;
  return (
    <Stack component="form" action={action} spacing={1.5}>
      <input type="hidden" name="jobId" value={job.id} />
      <Box>
        <Typography variant="subtitle2">Reset to default</Typography>
        <Typography variant="body2" sx={{ color: 'text.secondary' }}>
          The code runs it{' '}
          {scheduleText ? `${scheduleText.charAt(0).toLowerCase()}${scheduleText.slice(1)} (` : 'on '}
          <Box component="span" sx={{ fontFamily: 'var(--font-geist-mono)' }}>
            {schedule}
          </Box>
          {scheduleText ? ')' : ''} in {timezone}
          {paramText ? `, with ${paramText}` : ''}, switched on.
          {same ? ' It is on the default now.' : ''}
        </Typography>
      </Box>
      <Said state={state} />
      <Box>
        <Button
          type="submit"
          variant="outlined"
          color="warning"
          size="small"
          loading={pending}
          disabled={disabled || same}
          startIcon={<Iconify icon="solar:restart-bold-duotone" />}
        >
          Reset to default
        </Button>
      </Box>
    </Stack>
  );
}

/** A job made here, gone. Its runs stay in the history. */
export function DeleteJobForm({ job }: { job: CronJob }) {
  const [state, action, pending] = useActionState<JobActionState, FormData>(deleteJob, {});
  const busy = jobBusy(job);
  return (
    <Stack component="form" action={action} spacing={2}>
      <input type="hidden" name="jobId" value={job.id} />
      <Typography variant="body2">
        “{job.name}” stops running and leaves the list. Its past runs stay in Run history. This can&apos;t be undone.
      </Typography>
      <TextField name="confirm" label="Type delete to confirm" size="small" fullWidth disabled={pending || Boolean(state.ok)} autoComplete="off" />
      <Said state={state} />
      <Box>
        <Button
          type="submit"
          variant="contained"
          color="error"
          loading={pending}
          disabled={Boolean(state.ok) || busy}
          startIcon={<Iconify icon="solar:trash-bin-minimalistic-bold-duotone" />}
        >
          Delete job
        </Button>
        {busy && (
          <Typography variant="caption" sx={{ color: 'text.secondary', ml: 1 }}>
            {job.running ? 'It is running now.' : 'A run is waiting for the worker.'} Wait for the run to finish.
          </Typography>
        )}
      </Box>
    </Stack>
  );
}

// ─── Pause, resume, run ─────────────────────────────────────────────────────

/** On means it runs on its schedule; off keeps it, unrun, until somebody turns it back on. */
export function EnableSwitch({ job, disabledReason }: { job: Pick<CronJob, 'id' | 'name' | 'enabled'>; disabledReason: string | null }) {
  const [state, action, pending] = useActionState<JobActionState, FormData>(setJobEnabled, {});
  const control = (
    <Switch
      checked={job.enabled}
      disabled={Boolean(disabledReason) || pending}
      color="success"
      size="small"
      onChange={event => event.target.form?.requestSubmit()}
      slotProps={{ input: { 'aria-label': job.enabled ? `Pause ${job.name}` : `Resume ${job.name}` } }}
    />
  );
  return (
    <Stack component="form" action={action} spacing={0.25} sx={{ alignItems: 'flex-start' }}>
      <input type="hidden" name="jobId" value={job.id} />
      <input type="hidden" name="enabled" value={String(!job.enabled)} />
      {disabledReason ? (
        <Tooltip title={disabledReason}>
          <span>{control}</span>
        </Tooltip>
      ) : (
        control
      )}
      {state.error && (
        <Typography variant="caption" sx={{ color: 'error.main', maxWidth: 220 }}>
          {state.error}
        </Typography>
      )}
    </Stack>
  );
}

/** What "Run now" reads off a job: queued counts as running, so a second press waits. */
type RunnableJob = Pick<CronJob, 'id' | 'scriptKey' | 'danger' | 'running' | 'lastRun'>;

function RunJobForm({ job, confirm }: { job: RunnableJob; confirm: boolean }) {
  const [state, action, pending] = useActionState<JobActionState, FormData>(runJob, {});
  return (
    <Stack component="form" action={action} spacing={1.5} sx={{ alignItems: confirm ? 'stretch' : 'flex-start' }}>
      <input type="hidden" name="jobId" value={job.id} />
      <input type="hidden" name="scriptKey" value={job.scriptKey} />
      <input type="hidden" name="danger" value={String(confirm)} />
      {confirm && (
        <TextField
          name="confirm"
          label={`Type ${job.scriptKey} to confirm`}
          size="small"
          fullWidth
          autoComplete="off"
          disabled={pending}
        />
      )}
      {confirm ? (
        <Said state={state} />
      ) : (
        (state.ok || state.error) && (
          <Typography variant="caption" sx={{ color: state.error ? 'error.main' : 'success.main', maxWidth: 220 }}>
            {state.error ?? 'Queued for the worker.'}{' '}
            {state.runId && <Link href={paths.dashboard.jobs.run(state.runId)}>Open the run</Link>}
          </Typography>
        )
      )}
      <Box>
        <Button
          type="submit"
          size="small"
          variant={confirm ? 'contained' : 'outlined'}
          color={confirm ? 'error' : 'primary'}
          loading={pending}
          disabled={jobBusy(job)}
          startIcon={<Iconify icon="solar:play-bold-duotone" />}
        >
          Run now
        </Button>
      </Box>
    </Stack>
  );
}

/**
 * "Run now" on a job: one press for an everyday job, a typed confirmation
 * for one that moves money or data. It never moves the next scheduled run.
 */
export function RunJobButton({ job, name }: { job: RunnableJob; name: string }) {
  if (!job.danger) return <RunJobForm job={job} confirm={false} />;
  return (
    <DialogButton
      label="Run now"
      icon="solar:play-bold-duotone"
      color="error"
      title={`Run “${name}” now`}
      subtitle="This script moves money or data, and a run can't be taken back. It runs with the job's saved settings; the next scheduled run stays where it was."
      disabled={jobBusy(job)}
    >
      <RunJobForm job={job} confirm />
    </DialogButton>
  );
}

/** A script once, by hand: its settings, and for a dangerous one its key typed out. */
export function RunScriptForm({ script }: { script: CronScript }) {
  const [state, action, pending] = useActionState<JobActionState, FormData>(runScript, {});
  const [draft, setDraft] = useState<ParamDraft>(() => draftOf(script.params));
  const params = bodyOf(script.params, draft);
  return (
    <Stack component="form" action={action} spacing={2.5}>
      <input type="hidden" name="scriptKey" value={script.key} />
      <input type="hidden" name="danger" value={String(script.danger)} />
      <input type="hidden" name="params" value={params.ok ? JSON.stringify(params.params) : ''} />
      <Typography variant="body2" sx={{ color: 'text.secondary' }}>
        {script.description}
      </Typography>
      <ParamFields params={script.params} draft={draft} onChange={setDraft} disabled={pending} />
      {script.danger && (
        <Alert severity="warning" variant="outlined">
          This script moves money or data, and a run can&apos;t be taken back. Type <b>{script.key}</b> below to run it.
        </Alert>
      )}
      {script.danger && (
        <TextField name="confirm" label={`Type ${script.key} to confirm`} size="small" fullWidth autoComplete="off" disabled={pending} />
      )}
      <Said state={state} />
      <Stack direction="row" spacing={2} sx={{ alignItems: 'center' }}>
        <Button
          type="submit"
          variant="contained"
          color={script.danger ? 'error' : 'primary'}
          loading={pending}
          disabled={!params.ok}
          startIcon={<Iconify icon="solar:play-bold-duotone" />}
        >
          Run now
        </Button>
        {!params.ok && (
          <Typography variant="caption" sx={{ color: 'text.secondary' }}>
            {params.error}
          </Typography>
        )}
      </Stack>
    </Stack>
  );
}
