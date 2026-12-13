import { Label } from '@/src/components/label';
import { Iconify } from '@/src/components/iconify/iconify';
import type { CronRunStatus, CronTrigger, ScriptCategory } from '@/src/lib/types';

/** The categories in the order the catalog is read. */
export const CATEGORIES: ScriptCategory[] = ['Economy', 'Messages', 'Commerce', 'Members', 'Fitness', 'System'];

const STATUS: Record<CronRunStatus, { label: string; color: 'info' | 'success' | 'error' | 'warning' | 'default'; icon: string; title?: string }> = {
  queued: { label: 'queued', color: 'info', icon: 'solar:hourglass-bold-duotone', title: 'Waiting for the worker' },
  running: { label: 'running', color: 'info', icon: 'solar:play-circle-bold' },
  succeeded: { label: 'succeeded', color: 'success', icon: 'solar:check-circle-bold' },
  failed: { label: 'failed', color: 'error', icon: 'solar:danger-triangle-bold' },
  timed_out: { label: 'timed out', color: 'error', icon: 'solar:clock-circle-bold' },
  abandoned: { label: 'abandoned', color: 'warning', icon: 'solar:minus-circle-bold' },
  skipped: { label: 'skipped', color: 'default', icon: 'solar:pause-circle-bold-duotone', title: 'Not started — see the run for why (already running, paused, deleted or its turn never came)' },
};

export const RUN_STATUSES = Object.keys(STATUS) as CronRunStatus[];

export function statusLabel(status: CronRunStatus): string {
  return STATUS[status]?.label ?? status;
}

/** A run's outcome, as a word with its colour — never the colour alone. */
export function RunStatusChip({ status }: { status: CronRunStatus }) {
  const { label, color, icon, title } = STATUS[status] ?? { label: status, color: 'default', icon: 'solar:minus-circle-bold' };
  return (
    <Label color={color} variant="soft" startIcon={<Iconify icon={icon} />} title={title}>
      {label}
    </Label>
  );
}

export function TriggerChip({ trigger }: { trigger: CronTrigger }) {
  return (
    <Label color="default" variant="outlined">
      {trigger === 'manual' ? 'by hand' : 'on schedule'}
    </Label>
  );
}

/** The script can move coins, delete data or change config. */
export function DangerChip() {
  return (
    <Label color="error" variant="soft" startIcon={<Iconify icon="solar:shield-warning-bold" />}>
      moves money or data
    </Label>
  );
}

/** 600000 → "10 min"; 50000 → "50 s". */
export function timeoutLabel(ms: number): string {
  if (ms < 60_000) return `${Math.round(ms / 1000)} s`;
  return `${Math.round(ms / 60_000)} min`;
}

/** A param value as a person reads it. */
export function paramValue(value: unknown): string {
  if (value === true) return 'yes';
  if (value === false) return 'no';
  if (value === null || value === undefined || value === '') return '—';
  return typeof value === 'object' ? JSON.stringify(value) : String(value);
}
