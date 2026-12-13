/**
 * The schedule builder's presets and the cron expressions they stand for.
 *
 * Pure on purpose: the form turns a preset into five cron fields and turns a
 * saved job's fields back into the preset it was made with, and both have to
 * agree or reopening a job would show a different schedule than the one it
 * runs on. Nothing here reads a clock or a zone. The API works out the actual
 * run times (`POST /admin/cron/preview`), in the job's own time zone.
 *
 * Anything the presets cannot say exactly comes back as `custom` with the
 * expression as typed, so opening a job never rewrites its schedule.
 */

/** Steps that divide the hour evenly. `*\/7` would fire at :56 and again at :00. */
export const MINUTE_STEPS = [1, 2, 3, 4, 5, 6, 10, 12, 15, 20, 30] as const;

/** Cron's day-of-week numbers: 0 is Sunday. */
export const WEEKDAY_LABELS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'] as const;

export type SchedulePreset =
  | { kind: 'minutes'; every: number }
  | { kind: 'hourly'; minute: number }
  | { kind: 'daily'; hour: number; minute: number }
  | { kind: 'weekly'; days: number[]; hour: number; minute: number }
  | { kind: 'monthly'; day: number; hour: number; minute: number }
  | { kind: 'custom'; expression: string };

export type PresetKind = SchedulePreset['kind'];

export const PRESET_KINDS: { value: PresetKind; label: string }[] = [
  { value: 'minutes', label: 'Every few minutes' },
  { value: 'hourly', label: 'Every hour' },
  { value: 'daily', label: 'Every day' },
  { value: 'weekly', label: 'Some days of the week' },
  { value: 'monthly', label: 'Once a month' },
  { value: 'custom', label: 'Custom (cron)' },
];

/** One space between fields, none around them. */
export function normalizeCron(expression: string): string {
  return expression.trim().split(/\s+/).filter(Boolean).join(' ');
}

const DAY_NAMES: Record<string, number> = { SUN: 0, MON: 1, TUE: 2, WED: 3, THU: 4, FRI: 5, SAT: 6 };

/** A plain number in range, or null. `05` is 5; `5-6`, `*`, `*\/2` are not plain. */
function plain(field: string, min: number, max: number): number | null {
  if (!/^\d{1,2}$/.test(field)) return null;
  const value = Number(field);
  return value >= min && value <= max ? value : null;
}

function weekday(token: string): number | null {
  const named = DAY_NAMES[token.toUpperCase()];
  if (named !== undefined) return named;
  const value = plain(token, 0, 7);
  return value === null ? null : value % 7;
}

/** `1-5`, `1,3,5`, `MON-FRI`, `0,6`, `7` → sorted, unique day numbers; null for anything with a step or a `*`. */
function weekdays(field: string): number[] | null {
  const days = new Set<number>();
  for (const part of field.split(',')) {
    const range = part.split('-');
    if (range.length === 1) {
      const day = weekday(range[0]);
      if (day === null) return null;
      days.add(day);
    } else if (range.length === 2) {
      // `5-7` is Friday to Sunday: read the upper end before folding 7 to 0.
      // `7-7` is Sunday alone, so the lower end is read the same way —
      // folded first, it would make `0-7`, every day.
      const from = range[0] === '7' ? 7 : weekday(range[0]);
      const to = range[1] === '7' ? 7 : weekday(range[1]);
      if (from === null || to === null || to < from) return null;
      for (let day = from; day <= to; day += 1) days.add(day % 7);
    } else {
      return null;
    }
  }
  return [...days].sort((a, b) => a - b);
}

/** [1,2,3,4,5] → "1-5"; [0,6] → "0,6"; a run of three or more becomes a range. */
function weekdayField(days: number[]): string {
  const sorted = [...new Set(days)].sort((a, b) => a - b);
  const parts: string[] = [];
  let start = 0;
  while (start < sorted.length) {
    let end = start;
    while (end + 1 < sorted.length && sorted[end + 1] === sorted[end] + 1) end += 1;
    if (end - start >= 2) parts.push(`${sorted[start]}-${sorted[end]}`);
    else for (let i = start; i <= end; i += 1) parts.push(String(sorted[i]));
    start = end + 1;
  }
  return parts.join(',');
}

/** The five cron fields a preset stands for. */
export function toCron(preset: SchedulePreset): string {
  switch (preset.kind) {
    case 'minutes':
      return preset.every === 1 ? '* * * * *' : `*/${preset.every} * * * *`;
    case 'hourly':
      return `${preset.minute} * * * *`;
    case 'daily':
      return `${preset.minute} ${preset.hour} * * *`;
    case 'weekly':
      return `${preset.minute} ${preset.hour} * * ${weekdayField(preset.days)}`;
    case 'monthly':
      return `${preset.minute} ${preset.hour} ${preset.day} * *`;
    case 'custom':
      return normalizeCron(preset.expression);
  }
}

/** The preset a saved expression was made with, or `custom` when no preset says it exactly. */
export function fromCron(expression: string): SchedulePreset {
  const normalized = normalizeCron(expression);
  const custom: SchedulePreset = { kind: 'custom', expression: normalized };
  const fields = normalized.split(' ');
  if (fields.length !== 5) return custom;
  const [minuteField, hourField, dayField, monthField, weekdayField_] = fields;
  if (monthField !== '*') return custom;

  if (hourField === '*' && dayField === '*' && weekdayField_ === '*') {
    if (minuteField === '*') return { kind: 'minutes', every: 1 };
    const step = /^\*\/(\d{1,2})$/.exec(minuteField);
    if (step) {
      const every = Number(step[1]);
      return (MINUTE_STEPS as readonly number[]).includes(every) ? { kind: 'minutes', every } : custom;
    }
    const minute = plain(minuteField, 0, 59);
    return minute === null ? custom : { kind: 'hourly', minute };
  }

  const minute = plain(minuteField, 0, 59);
  const hour = plain(hourField, 0, 23);
  if (minute === null || hour === null) return custom;

  if (dayField === '*' && weekdayField_ === '*') return { kind: 'daily', hour, minute };
  if (dayField === '*') {
    const days = weekdays(weekdayField_);
    if (!days || days.length === 0) return custom;
    return days.length === 7 ? { kind: 'daily', hour, minute } : { kind: 'weekly', days, hour, minute };
  }
  if (weekdayField_ === '*') {
    const day = plain(dayField, 1, 31);
    return day === null ? custom : { kind: 'monthly', day, hour, minute };
  }
  return custom;
}

/** What is wrong with a preset, in a sentence; null when it can be saved. */
export function presetProblem(preset: SchedulePreset): string | null {
  const time = (hour: number, minute: number): string | null =>
    Number.isInteger(hour) && hour >= 0 && hour <= 23 && Number.isInteger(minute) && minute >= 0 && minute <= 59
      ? null
      : 'Pick a time of day.';
  switch (preset.kind) {
    case 'minutes':
      return (MINUTE_STEPS as readonly number[]).includes(preset.every)
        ? null
        : `Every ${MINUTE_STEPS.slice(0, -1).join(', ')} or ${MINUTE_STEPS.at(-1)} minutes — steps that divide the hour evenly.`;
    case 'hourly':
      return Number.isInteger(preset.minute) && preset.minute >= 0 && preset.minute <= 59
        ? null
        : 'Pick the minute past the hour, 0 to 59.';
    case 'daily':
      return time(preset.hour, preset.minute);
    case 'weekly':
      if (preset.days.length === 0) return 'Pick at least one day.';
      if (preset.days.some(day => !Number.isInteger(day) || day < 0 || day > 6)) return 'Pick days from Sunday to Saturday.';
      return time(preset.hour, preset.minute);
    case 'monthly':
      if (!Number.isInteger(preset.day) || preset.day < 1 || preset.day > 31) return 'Pick a day of the month, 1 to 31.';
      return time(preset.hour, preset.minute);
    case 'custom': {
      const fields = normalizeCron(preset.expression).split(' ').filter(Boolean);
      if (fields.length === 0) return 'Type a cron schedule, such as 0 3 * * *.';
      if (fields.length !== 5) return 'A cron schedule has five fields: minute, hour, day of month, month, day of week.';
      return null;
    }
  }
}

/** Worth saying, though it saves: a day the short months do not have. */
export function presetNote(preset: SchedulePreset): string | null {
  if (preset.kind === 'monthly' && preset.day > 28) {
    return `Months without a day ${preset.day} are skipped. Pick 28 or earlier to run every month.`;
  }
  return null;
}

/** `{ 7, 5 }` → "07:05", what an `<input type="time">` holds. */
export function timeValue(hour: number, minute: number): string {
  return `${String(hour).padStart(2, '0')}:${String(minute).padStart(2, '0')}`;
}

/** "07:05" → `{ hour: 7, minute: 5 }`; null for anything else. */
export function parseTime(value: string): { hour: number; minute: number } | null {
  const match = /^(\d{1,2}):(\d{2})$/.exec(value.trim());
  if (!match) return null;
  const hour = Number(match[1]);
  const minute = Number(match[2]);
  return hour <= 23 && minute <= 59 ? { hour, minute } : null;
}

/**
 * The same schedule as another kind, keeping what carries over — the time of
 * day, the minute past the hour — so switching from "every day at 03:30" to
 * "some days of the week" starts at 03:30 rather than midnight. Custom starts
 * from the expression the current preset makes.
 */
export function switchKind(current: SchedulePreset, kind: PresetKind): SchedulePreset {
  if (current.kind === kind) return current;
  const carried = current.kind === 'custom' ? fromCron(current.expression) : current;
  const hour = 'hour' in carried ? carried.hour : 0;
  const minute = 'minute' in carried ? carried.minute : 0;
  switch (kind) {
    case 'minutes':
      return { kind, every: 5 };
    case 'hourly':
      return { kind, minute };
    case 'daily':
      return { kind, hour, minute };
    case 'weekly':
      return { kind, days: carried.kind === 'weekly' ? carried.days : [1, 2, 3, 4, 5], hour, minute };
    case 'monthly':
      return { kind, day: carried.kind === 'monthly' ? carried.day : 1, hour, minute };
    case 'custom':
      return { kind, expression: presetProblem(current) ? '' : toCron(current) };
  }
}
