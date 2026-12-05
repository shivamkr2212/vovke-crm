'use client';

import { useActionState, useState } from 'react';

import Alert from '@mui/material/Alert';
import Box from '@mui/material/Box';
import Button from '@mui/material/Button';
import Chip from '@mui/material/Chip';
import Grid from '@mui/material/Grid';
import IconButton from '@mui/material/IconButton';
import Stack from '@mui/material/Stack';
import Switch from '@mui/material/Switch';
import TextField from '@mui/material/TextField';
import Tooltip from '@mui/material/Tooltip';
import Typography from '@mui/material/Typography';

import { Iconify } from '@/src/components/iconify/iconify';

import {
  resetHomeLayout,
  saveHomeLayout,
  type HomeActionState,
} from './actions';
import { HOME_TITLE_MAX, blockOf, moveRow, type HomeRow } from './blocks';

function Said({ state }: { state: HomeActionState }) {
  return (
    <>
      {state.ok && (
        <Alert severity="success" variant="outlined">
          {state.ok}
        </Alert>
      )}
      {state.error && (
        <Alert severity="error" variant="outlined">
          {state.error}
        </Alert>
      )}
    </>
  );
}

/** What always sits above the blocks, whatever the layout says. */
const FIXED_TOP = [
  'Greeting, bell and photo',
  'Step-counting prompt (when needed)',
  'Campaign banner (when one is live)',
];

/**
 * Home as a phone draws it from the list as it stands — before saving, so
 * the order is checked where it will be seen.
 */
function PhonePreview({
  rows,
  shippedTitles,
}: {
  rows: HomeRow[];
  shippedTitles: Record<string, string | null>;
}) {
  const shown = rows.filter(row => row.enabled);
  return (
    <Box sx={{ position: { lg: 'sticky' }, top: { lg: 88 } }}>
      <Typography variant="overline" sx={{ color: 'text.secondary' }}>
        On the phone, top to bottom
      </Typography>
      <Box
        sx={{
          mt: 1,
          mx: 'auto',
          maxWidth: 300,
          p: 1.5,
          borderRadius: 4,
          border: 6,
          borderColor: 'grey.800',
          bgcolor: 'background.neutral',
        }}
      >
        <Stack spacing={0.75}>
          {FIXED_TOP.map(line => (
            <Box
              key={line}
              sx={{
                px: 1.25,
                py: 0.75,
                borderRadius: 1,
                border: 1,
                borderStyle: 'dashed',
                borderColor: 'divider',
              }}
            >
              <Typography variant="caption" sx={{ color: 'text.disabled' }}>
                {line}
              </Typography>
            </Box>
          ))}
          {shown.length === 0 && (
            <Typography variant="caption" sx={{ color: 'error.main', px: 1 }}>
              Every block is off — Home would be empty under the greeting.
            </Typography>
          )}
          {shown.map(row => {
            const block = blockOf(row.id);
            const heading = block.titled
              ? row.title?.trim() || shippedTitles[row.id] || block.label
              : null;
            return (
              <Box
                key={row.id}
                sx={{
                  px: 1.25,
                  py: 1,
                  borderRadius: 1,
                  bgcolor: 'background.paper',
                  boxShadow: 1,
                }}
              >
                <Typography variant="subtitle2" noWrap>
                  {heading ?? block.label}
                </Typography>
                {heading && heading !== block.label && (
                  <Typography
                    variant="caption"
                    sx={{ color: 'text.secondary' }}
                    noWrap
                  >
                    {block.label}
                  </Typography>
                )}
              </Box>
            );
          })}
        </Stack>
      </Box>
    </Box>
  );
}

/**
 * Home's blocks as a list to arrange: up and down to move one, the switch
 * to take it off Home, and a heading for the blocks that are drawn under
 * one. Nothing is sent until Save, and Save sends the whole list.
 *
 * Keyed by the caller on what the server holds, so after a save the list
 * is redrawn from the answer rather than from what was typed.
 */
export function HomeLayoutForm({
  rows: initial,
  shippedTitles,
  isDefault,
}: {
  rows: HomeRow[];
  /** Block id → the heading the code ships, shown as the placeholder. */
  shippedTitles: Record<string, string | null>;
  /** The saved list is the code's own — nothing to put back. */
  isDefault: boolean;
}) {
  const [rows, setRows] = useState(initial);
  const [saved, save, saving] = useActionState<HomeActionState, FormData>(
    saveHomeLayout,
    {},
  );
  const [reset, putBack, resetting] = useActionState<HomeActionState>(
    resetHomeLayout,
    {},
  );
  const busy = saving || resetting;

  const update = (index: number, change: Partial<HomeRow>) =>
    setRows(current =>
      current.map((row, at) => (at === index ? { ...row, ...change } : row)),
    );
  const move = (index: number, delta: -1 | 1) => () =>
    setRows(current => moveRow(current, index, delta));
  const changed = JSON.stringify(rows) !== JSON.stringify(initial);
  const on = rows.filter(row => row.enabled).length;

  return (
    <Stack spacing={2}>
      <Said state={saved} />
      <Said state={reset} />

      <Grid container spacing={3}>
        <Grid size={{ xs: 12, lg: 8 }}>
          <Stack spacing={1}>
            {rows.map((row, index) => {
              const block = blockOf(row.id);
              return (
                <Box
                  key={row.id}
                  sx={{
                    p: 1.5,
                    borderRadius: 1.5,
                    border: 1,
                    borderColor: 'divider',
                    opacity: row.enabled ? 1 : 0.6,
                  }}
                >
                  <Stack
                    direction={{ xs: 'column', md: 'row' }}
                    spacing={2}
                    sx={{ alignItems: { md: 'center' } }}
                  >
                    <Stack
                      direction="row"
                      spacing={0.5}
                      sx={{ alignItems: 'center', flexShrink: 0 }}
                    >
                      <Typography
                        variant="subtitle2"
                        sx={{
                          width: 24,
                          textAlign: 'right',
                          color: 'text.disabled',
                        }}
                      >
                        {index + 1}
                      </Typography>
                      <Tooltip title="Move up">
                        <span>
                          <IconButton
                            size="small"
                            onClick={move(index, -1)}
                            disabled={busy || index === 0}
                            aria-label={`Move ${block.label} up`}
                          >
                            <Iconify icon="solar:alt-arrow-up-bold" />
                          </IconButton>
                        </span>
                      </Tooltip>
                      <Tooltip title="Move down">
                        <span>
                          <IconButton
                            size="small"
                            onClick={move(index, 1)}
                            disabled={busy || index === rows.length - 1}
                            aria-label={`Move ${block.label} down`}
                          >
                            <Iconify icon="solar:alt-arrow-down-bold" />
                          </IconButton>
                        </span>
                      </Tooltip>
                    </Stack>

                    <Stack spacing={0.25} sx={{ flex: 1, minWidth: 0 }}>
                      <Stack
                        direction="row"
                        spacing={1}
                        sx={{ alignItems: 'center' }}
                      >
                        <Typography variant="subtitle2">
                          {block.label}
                        </Typography>
                        {!row.enabled && <Chip size="small" label="Off" />}
                      </Stack>
                      <Typography
                        variant="caption"
                        sx={{ color: 'text.secondary' }}
                      >
                        {block.shows}
                      </Typography>
                    </Stack>

                    {block.titled && (
                      <TextField
                        size="small"
                        label="Heading on Home"
                        value={row.title ?? ''}
                        placeholder={shippedTitles[row.id] ?? ''}
                        onChange={event =>
                          update(index, { title: event.target.value })
                        }
                        disabled={busy}
                        error={(row.title ?? '').trim().length > HOME_TITLE_MAX}
                        helperText={
                          (row.title ?? '').trim().length > HOME_TITLE_MAX
                            ? `Keep it under ${HOME_TITLE_MAX} characters`
                            : row.title?.trim()
                            ? `${row.title.trim().length}/${HOME_TITLE_MAX}`
                            : 'Empty = the default heading'
                        }
                        slotProps={{
                          inputLabel: { shrink: true },
                          htmlInput: { maxLength: HOME_TITLE_MAX + 10 },
                        }}
                        sx={{ width: { xs: '100%', md: 260 }, flexShrink: 0 }}
                      />
                    )}

                    <Switch
                      checked={row.enabled}
                      onChange={event =>
                        update(index, { enabled: event.target.checked })
                      }
                      disabled={busy}
                      slotProps={{
                        input: { 'aria-label': `${block.label} on Home` },
                      }}
                      sx={{ flexShrink: 0 }}
                    />
                  </Stack>
                </Box>
              );
            })}
          </Stack>
        </Grid>
        <Grid size={{ xs: 12, lg: 4 }}>
          <PhonePreview rows={rows} shippedTitles={shippedTitles} />
        </Grid>
      </Grid>

      <Stack
        direction="row"
        spacing={1}
        sx={{ alignItems: 'center', flexWrap: 'wrap', gap: 1 }}
      >
        <form action={save}>
          <input type="hidden" name="sections" value={JSON.stringify(rows)} />
          <Button
            type="submit"
            variant="contained"
            loading={saving}
            disabled={busy || !changed}
            startIcon={<Iconify icon="solar:diskette-bold-duotone" />}
          >
            Save layout
          </Button>
        </form>
        <Button
          color="inherit"
          disabled={busy || !changed}
          onClick={() => setRows(initial)}
        >
          Undo changes
        </Button>
        {!isDefault && (
          <form action={putBack}>
            <Button
              type="submit"
              color="inherit"
              loading={resetting}
              disabled={busy}
              startIcon={<Iconify icon="solar:restart-bold-duotone" />}
            >
              Back to default
            </Button>
          </form>
        )}
        <Typography variant="caption" sx={{ color: 'text.disabled' }}>
          {on} of {rows.length} blocks on. Phones read the layout each time Home
          opens — no app update needed.
        </Typography>
      </Stack>
    </Stack>
  );
}
