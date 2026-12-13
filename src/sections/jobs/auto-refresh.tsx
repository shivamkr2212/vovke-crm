'use client';

import { useEffect } from 'react';
import { useRouter } from 'next/navigation';

import Stack from '@mui/material/Stack';
import Typography from '@mui/material/Typography';
import CircularProgress from '@mui/material/CircularProgress';

/**
 * Reads the page again every few seconds while something on it is running
 * or queued, and stops by itself once nothing is: the server renders the next
 * state, and the first render with `active` false ends the polling.
 */
export function AutoRefresh({ active, everyMs = 5000 }: { active: boolean; everyMs?: number }) {
  const router = useRouter();

  useEffect(() => {
    if (!active) return undefined;
    const timer = window.setInterval(() => {
      if (document.visibilityState === 'visible') router.refresh();
    }, everyMs);
    return () => window.clearInterval(timer);
  }, [active, everyMs, router]);

  if (!active) return null;
  return (
    <Stack direction="row" spacing={1} sx={{ alignItems: 'center' }}>
      <CircularProgress size={14} />
      <Typography variant="caption" sx={{ color: 'text.secondary' }}>
        Something is running or waiting for the worker. This page refreshes every {Math.round(everyMs / 1000)} seconds until it finishes.
      </Typography>
    </Stack>
  );
}
