'use client';

import { useActionState, useState } from 'react';

import Alert from '@mui/material/Alert';
import Box from '@mui/material/Box';
import Button from '@mui/material/Button';
import FormControlLabel from '@mui/material/FormControlLabel';
import Grid from '@mui/material/Grid';
import IconButton from '@mui/material/IconButton';
import MenuItem from '@mui/material/MenuItem';
import Stack from '@mui/material/Stack';
import Switch from '@mui/material/Switch';
import TextField from '@mui/material/TextField';
import Tooltip from '@mui/material/Tooltip';
import Typography from '@mui/material/Typography';

import { Iconify } from '@/src/components/iconify/iconify';
import type { PopupSettings } from '@/src/lib/types';

import {
  deletePopup,
  duplicatePopup,
  explainPopup,
  movePopup,
  savePopupSettings,
  switchPopup,
  testPopup,
  type ExplainState,
  type PopupActionState,
} from './actions';
import { MODE_LABEL } from './labels';

function Said({ state }: { state: { ok?: string; error?: string } }) {
  if (!state.ok && !state.error) return null;
  return (
    <Alert severity={state.error ? 'error' : 'success'} variant="outlined">
      {state.error ?? state.ok}
    </Alert>
  );
}

/** On or off from the list or its page, without opening the editor. */
export function PopupSwitch({ id, enabled, compact }: { id: string; enabled: boolean; compact?: boolean }) {
  const [state, action, pending] = useActionState<PopupActionState, FormData>(switchPopup, {});
  return (
    <Stack component="form" action={action} spacing={1}>
      <input type="hidden" name="id" value={id} />
      <input type="hidden" name="enabled" value={enabled ? 'false' : 'true'} />
      {compact ? (
        <Tooltip title={enabled ? 'Turn off' : 'Turn on'}>
          <span>
            <Switch checked={enabled} disabled={pending} slotProps={{ input: { 'aria-label': enabled ? 'Turn off' : 'Turn on' } }} onChange={event => event.currentTarget.form?.requestSubmit()} />
          </span>
        </Tooltip>
      ) : (
        <Button type="submit" variant="outlined" color={enabled ? 'warning' : 'success'} loading={pending}>
          {enabled ? 'Turn off' : 'Turn on'}
        </Button>
      )}
      {!compact && <Said state={state} />}
      {compact && state.error && (
        <Typography variant="caption" sx={{ color: 'error.main' }}>
          {state.error}
        </Typography>
      )}
    </Stack>
  );
}

/** Up, down and to the top — the order they show in, first to last. */
export function PopupMove({ id, order }: { id: string; order: string[] }) {
  const [, action, pending] = useActionState<PopupActionState, FormData>(movePopup, {});
  const at = order.indexOf(id);
  const button = (direction: 'top' | 'up' | 'down', icon: string, label: string, disabled: boolean) => (
    <Box component="form" action={action} sx={{ display: 'inline-flex' }}>
      <input type="hidden" name="id" value={id} />
      <input type="hidden" name="direction" value={direction} />
      <input type="hidden" name="order" value={JSON.stringify(order)} />
      <Tooltip title={label}>
        <span>
          <IconButton type="submit" size="small" disabled={disabled || pending} aria-label={label}>
            <Iconify icon={icon} width={18} />
          </IconButton>
        </span>
      </Tooltip>
    </Box>
  );
  return (
    <Stack direction="row" spacing={0}>
      {button('top', 'solar:double-alt-arrow-up-bold-duotone', 'Show first', at <= 0)}
      {button('up', 'eva:arrow-ios-upward-fill', 'Move up', at <= 0)}
      {button('down', 'eva:arrow-ios-downward-fill', 'Move down', at < 0 || at >= order.length - 1)}
    </Stack>
  );
}

/** A copy to change — switched off, no figures. */
export function PopupDuplicate({ id }: { id: string }) {
  const [state, action, pending] = useActionState<PopupActionState, FormData>(duplicatePopup, {});
  return (
    <Stack component="form" action={action} spacing={1}>
      <input type="hidden" name="id" value={id} />
      <Button type="submit" variant="outlined" loading={pending} startIcon={<Iconify icon="solar:copy-bold-duotone" width={18} />}>
        Make a copy
      </Button>
      <Said state={state} />
    </Stack>
  );
}

/** Deletes it and its figures, once "delete" is typed. */
export function PopupDelete({ id }: { id: string }) {
  const [state, action, pending] = useActionState<PopupActionState, FormData>(deletePopup, {});
  return (
    <Stack component="form" action={action} spacing={1}>
      <input type="hidden" name="id" value={id} />
      <Stack direction="row" spacing={1} sx={{ alignItems: 'center' }}>
        <TextField name="confirm" label="Type delete" size="small" disabled={pending} sx={{ flex: 1 }} />
        <Button type="submit" color="error" variant="outlined" loading={pending} startIcon={<Iconify icon="solar:trash-bin-trash-bold" width={18} />}>
          Delete
        </Button>
      </Stack>
      <Said state={state} />
    </Stack>
  );
}

/** On one member's next app open, for an hour, past every rule. */
export function PopupTestForm({ id }: { id: string }) {
  const [state, action, pending] = useActionState<PopupActionState, FormData>(testPopup, {});
  return (
    <Stack component="form" action={action} spacing={1.5}>
      <input type="hidden" name="id" value={id} />
      <Stack direction={{ xs: 'column', sm: 'row' }} spacing={1.5}>
        <TextField name="identifier" label="Their email, phone or member id" size="small" fullWidth disabled={pending} />
        <Button type="submit" variant="outlined" loading={pending} sx={{ flexShrink: 0 }} startIcon={<Iconify icon="solar:smartphone-bold-duotone" width={18} />}>
          Show on that phone
        </Button>
      </Stack>
      <Said state={state} />
    </Stack>
  );
}

/** Would this member see it now — every rule, ticked or crossed. */
export function PopupExplainForm({ id }: { id: string }) {
  const [state, action, pending] = useActionState<ExplainState, FormData>(explainPopup, {});
  const result = state.result;
  return (
    <Stack spacing={1.5}>
      <Stack component="form" action={action} direction={{ xs: 'column', sm: 'row' }} spacing={1.5}>
        <input type="hidden" name="id" value={id} />
        <TextField name="identifier" label="Their email, phone or member id" size="small" fullWidth disabled={pending} />
        <Button type="submit" variant="outlined" loading={pending} sx={{ flexShrink: 0 }}>
          Check
        </Button>
      </Stack>
      {state.error && (
        <Alert severity="error" variant="outlined">
          {state.error}
        </Alert>
      )}
      {result && (
        <Stack spacing={1}>
          <Alert severity={result.wouldShow ? 'success' : 'warning'} variant="outlined">
            {result.member.name || result.member.email || result.member.id} —{' '}
            {result.test
              ? 'a test is waiting for their next open.'
              : result.wouldShow
                ? 'would be eligible on their next open.'
                : 'would not see it now. The crossed rule below is why.'}{' '}
            On {result.member.platform ?? 'an unknown phone'}, app {result.member.appVersion ?? 'unknown'}, their time {result.member.localTime} ({result.member.zone}).
            {result.seen ? ` Seen ${result.seen.views}× so far${result.seen.taps ? `, tapped ${result.seen.taps}×` : ''}${result.seen.neverAt ? ', turned down for good' : ''}.` : ' Never seen it.'}
          </Alert>
          {[...result.overall, ...result.checks].map(check => (
            <Stack key={check.key} direction="row" spacing={1} sx={{ alignItems: 'flex-start' }}>
              <Box sx={{ color: check.ok ? 'success.main' : 'error.main', pt: '2px' }}>
                <Iconify icon={check.ok ? 'solar:check-circle-bold' : 'solar:close-circle-bold'} width={18} />
              </Box>
              <Box>
                <Typography variant="body2" sx={{ fontWeight: 600 }}>
                  {check.label}
                </Typography>
                <Typography variant="caption" sx={{ color: 'text.secondary' }}>
                  {check.detail}
                </Typography>
              </Box>
            </Stack>
          ))}
          <Typography variant="caption" sx={{ color: 'text.secondary' }}>
            {result.note}
          </Typography>
        </Stack>
      )}
    </Stack>
  );
}

/** The rules over every pop-up: the switch, how several share an open, and the gaps. */
export function PopupSettingsForm({ settings, modes }: { settings: PopupSettings; modes: PopupSettings['mode'][] }) {
  const [state, action, pending] = useActionState<PopupActionState, FormData>(savePopupSettings, {});
  const [enabled, setEnabled] = useState(settings.enabled);
  const [mode, setMode] = useState(settings.mode);
  return (
    <Stack component="form" action={action} spacing={2}>
      <input type="hidden" name="enabled" value="off" />
      <FormControlLabel
        control={<Switch name="enabled" checked={enabled} onChange={event => setEnabled(event.target.checked)} disabled={pending} />}
        label={enabled ? 'Pop-ups are on' : 'Pop-ups are off for everyone'}
      />
      <Grid container spacing={2}>
        <Grid size={{ xs: 12, md: 6 }}>
          <TextField select name="mode" label="Several live at once" size="small" fullWidth value={mode} onChange={event => setMode(event.target.value as PopupSettings['mode'])} disabled={pending}>
            {modes.map(value => (
              <MenuItem key={value} value={value}>
                {MODE_LABEL[value] ?? value}
              </MenuItem>
            ))}
          </TextField>
        </Grid>
        <Grid size={{ xs: 6, md: 3 }}>
          <TextField name="maxPerOpen" label="Most in a carousel" type="number" size="small" fullWidth defaultValue={settings.maxPerOpen} disabled={pending || mode !== 'carousel'} slotProps={{ htmlInput: { min: 1, max: 5 } }} />
        </Grid>
        <Grid size={{ xs: 6, md: 3 }}>
          <TextField name="autoAdvanceSeconds" label="Next page after (s)" type="number" size="small" fullWidth defaultValue={settings.autoAdvanceSeconds} disabled={pending || mode !== 'carousel'} helperText="0: only by swiping" slotProps={{ htmlInput: { min: 0, max: 30 } }} />
        </Grid>
        <Grid size={{ xs: 12, md: 4 }}>
          <TextField name="minMinutesBetween" label="Least gap between two windows (min)" type="number" size="small" fullWidth defaultValue={settings.minMinutesBetween} disabled={pending} helperText="Per member, whatever each pop-up says" slotProps={{ htmlInput: { min: 0, max: 10080 } }} />
        </Grid>
        <Grid size={{ xs: 12, md: 4 }}>
          <TextField name="resumeAfterMinutes" label="A return counts as an open after (min)" type="number" size="small" fullWidth defaultValue={settings.resumeAfterMinutes} disabled={pending} helperText="Away this long; 0 is fresh launches only" slotProps={{ htmlInput: { min: 0, max: 1440 } }} />
        </Grid>
        <Grid size={{ xs: 12, md: 4 }}>
          <TextField name="newMemberQuietHours" label="None in a new member's first (hours)" type="number" size="small" fullWidth defaultValue={settings.newMemberQuietHours} disabled={pending} helperText="0: from their first open" slotProps={{ htmlInput: { min: 0, max: 720 } }} />
        </Grid>
        <Grid size={{ xs: 12, md: 8 }}>
          <TextField name="note" label="Why (for the log)" size="small" fullWidth disabled={pending} />
        </Grid>
        <Grid size={{ xs: 12, md: 4 }}>
          <Button type="submit" variant="contained" loading={pending} fullWidth>
            Save the rules
          </Button>
        </Grid>
      </Grid>
      <Said state={state} />
    </Stack>
  );
}
