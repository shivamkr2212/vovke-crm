import Stack from '@mui/material/Stack';
import Typography from '@mui/material/Typography';

import { Label } from '@/src/components/label';
import { Mono } from '@/src/components/ui';
import { ago, dateTime } from '@/src/lib/format';
import { SIGN_OUT_KIND_COLOR, SIGN_OUT_KIND_LABEL, signOutReason, signOutSource } from '@/src/lib/sign-outs';
import type { SignOutRow } from '@/src/lib/types';

/**
 * The cells every sign-out list draws the same way (D-146), so a reason
 * reads identically on a member's tab and on the fleet page.
 */

export function WhenCell({ row, zone }: { row: SignOutRow; zone?: string }) {
  return (
    <Stack spacing={0.25}>
      <Typography variant="body2">{dateTime(row.at, zone)}</Typography>
      <Typography variant="caption" sx={{ color: 'text.disabled' }}>
        {ago(row.at)}
      </Typography>
    </Stack>
  );
}

export function WhyCell({ row, zone }: { row: SignOutRow; zone?: string }) {
  const reason = signOutReason(row.reason);
  return (
    <Stack spacing={0.5} sx={{ maxWidth: 420 }}>
      <Stack direction="row" spacing={0.75} sx={{ alignItems: 'center', flexWrap: 'wrap', gap: 0.5 }}>
        <Typography variant="subtitle2">{reason.title}</Typography>
        <Label color={SIGN_OUT_KIND_COLOR[reason.kind]} variant="soft">
          {SIGN_OUT_KIND_LABEL[reason.kind]}
        </Label>
      </Stack>
      <Typography variant="caption" sx={{ color: 'text.secondary' }}>
        {reason.meaning}
      </Typography>
      {row.endedAt && row.endedAt !== row.at && (
        <Typography variant="caption" sx={{ color: 'text.secondary' }}>
          {row.reason === 'app_data_cleared' ? 'Old install last seen' : 'Ended by the server'} {dateTime(row.endedAt, zone)}
        </Typography>
      )}
      {row.detail && <Mono>{row.detail}</Mono>}
      <Typography variant="caption" sx={{ color: 'text.disabled' }}>
        {signOutSource(row.source)}
      </Typography>
    </Stack>
  );
}

export function PhoneCell({ row }: { row: SignOutRow }) {
  return (
    <Stack spacing={0.25}>
      <Typography variant="body2">{row.model ?? '—'}</Typography>
      <Typography variant="caption" sx={{ color: 'text.disabled' }}>
        {row.platform === 'ios' ? 'iOS' : row.platform === 'android' ? 'Android' : ''} {row.osVersion ?? ''}
      </Typography>
      {row.deviceId && <Mono>{row.deviceId}</Mono>}
    </Stack>
  );
}

export function BuildCell({ row }: { row: SignOutRow }) {
  return (
    <Stack spacing={0.25}>
      <Typography variant="body2">{row.appVersion ?? '—'}</Typography>
      {row.otaUpdate && (
        <Typography variant="caption" sx={{ color: 'text.disabled' }}>
          OTA {row.otaUpdate.slice(0, 8)}
        </Typography>
      )}
    </Stack>
  );
}

export function SessionCell({ row, zone }: { row: SignOutRow; zone?: string }) {
  if (!row.sessionSince && !row.method) return <Typography variant="body2">—</Typography>;
  return (
    <Stack spacing={0.25}>
      {row.sessionSince && <Typography variant="body2">{dateTime(row.sessionSince, zone)}</Typography>}
      {row.method && (
        <Typography variant="caption" sx={{ color: 'text.disabled' }}>
          via {row.method}
        </Typography>
      )}
    </Stack>
  );
}
