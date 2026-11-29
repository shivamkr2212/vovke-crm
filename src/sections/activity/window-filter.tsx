'use client';

import { useEffect, useRef } from 'react';

import Stack from '@mui/material/Stack';
import TextField from '@mui/material/TextField';
import ToggleButton from '@mui/material/ToggleButton';
import ToggleButtonGroup from '@mui/material/ToggleButtonGroup';

// From the module itself, not the `ui` index: that re-exports server-only readers.
import { useParamNav } from '@/src/components/ui/filters';

/** The longest window the API reads in one go (`trail.service.ts`). */
const MAX_SPAN_DAYS = 90;

const DAY = /^\d{4}-\d{2}-\d{2}$/;

function addDays(day: string, days: number): string {
  const [y, m, d] = day.split('-').map(Number);
  return new Date(Date.UTC(y, m - 1, d + days)).toISOString().slice(0, 10);
}

function daysBetween(from: string, to: string): number {
  return Math.round((Date.parse(`${to}T00:00:00Z`) - Date.parse(`${from}T00:00:00Z`)) / 86_400_000);
}

/**
 * Which days the trail is read over: today, yesterday, the last 7/30/90
 * days, or any two days picked by hand.
 *
 * `from` and `to` are the window the API actually answered for, so the two
 * date boxes always show what the figures below cover, whichever way it was
 * chosen. A hand-picked window is kept the right way round and inside the
 * API's 90 days here, by moving the other end, rather than sent to be refused.
 *
 * The boxes are uncontrolled and remounted (`key`) when the window changes,
 * and a pick is sent after a short pause: typing a date in segments is a
 * valid date after every keystroke, and each one would otherwise be a page load.
 */
export function TrailWindowFilter({
  from,
  to,
  today,
}: {
  from: string;
  to: string;
  /** Today in the zone the panel reads in, which is the API's "today" too. */
  today: string;
}) {
  const { set, pending } = useParamNav();
  // Any change of window starts both lists over.
  const reset = { offset: null, cursor: null };
  const yesterday = addDays(today, -1);
  const span = daysBetween(from, to) + 1;
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  useEffect(() => () => {
    if (timer.current) clearTimeout(timer.current);
  }, []);

  const preset =
    from === yesterday && to === yesterday
      ? 'yesterday'
      : to === today && [1, 7, 30, 90].includes(span)
        ? String(span)
        : null;

  const choose = (next: string) => {
    if (next === 'yesterday') set({ from: yesterday, to: yesterday, days: null, ...reset });
    else set({ days: next, from: null, to: null, ...reset });
  };

  const pick = (end: 'from' | 'to', value: string) => {
    if (timer.current) clearTimeout(timer.current);
    if (!DAY.test(value)) return;
    timer.current = setTimeout(() => apply(end, value), 600);
  };

  const apply = (end: 'from' | 'to', value: string) => {
    let nextFrom = end === 'from' ? value : from;
    let nextTo = end === 'to' ? value : to;
    if (nextFrom > nextTo) {
      if (end === 'from') nextTo = nextFrom;
      else nextFrom = nextTo;
    }
    if (daysBetween(nextFrom, nextTo) >= MAX_SPAN_DAYS) {
      if (end === 'from') nextTo = addDays(nextFrom, MAX_SPAN_DAYS - 1);
      else nextFrom = addDays(nextTo, -(MAX_SPAN_DAYS - 1));
    }
    set({ from: nextFrom, to: nextTo, days: null, ...reset });
  };

  return (
    <Stack direction="row" sx={{ flexWrap: 'wrap', columnGap: 1.5, rowGap: 1.5, alignItems: 'center' }}>
      <ToggleButtonGroup
        size="small"
        exclusive
        value={preset}
        disabled={pending}
        onChange={(_event, next: string | null) => {
          if (next) choose(next);
        }}
        aria-label="Window"
      >
        <ToggleButton value="1" sx={{ px: 1.5 }}>
          Today
        </ToggleButton>
        <ToggleButton value="yesterday" sx={{ px: 1.5 }}>
          Yesterday
        </ToggleButton>
        {[7, 30, 90].map(days => (
          <ToggleButton key={days} value={String(days)} sx={{ px: 1.5 }}>
            {days}d
          </ToggleButton>
        ))}
      </ToggleButtonGroup>
      <TextField
        key={`from-${from}`}
        type="date"
        size="small"
        label="From"
        defaultValue={from}
        disabled={pending}
        onChange={event => pick('from', event.target.value)}
        slotProps={{ inputLabel: { shrink: true }, htmlInput: { max: today } }}
        sx={{ width: 160 }}
      />
      <TextField
        key={`to-${to}`}
        type="date"
        size="small"
        label="To"
        defaultValue={to}
        disabled={pending}
        onChange={event => pick('to', event.target.value)}
        slotProps={{ inputLabel: { shrink: true }, htmlInput: { max: today } }}
        sx={{ width: 160 }}
      />
    </Stack>
  );
}
