'use client';

import { useActionState } from 'react';

import Alert from '@mui/material/Alert';
import Button from '@mui/material/Button';
import Stack from '@mui/material/Stack';

import { DialogButton } from '@/src/components/ui/dialog-button';
import { Can } from '@/src/components/staff/staff-context';

import { removeFromWaitlist, type FormState } from './actions';

/** Takes one address off the launch waitlist — for somebody who asks, or an address that is plainly not real. */
export function RemoveFromWaitlistButton({ id, email }: { id: string; email: string }) {
  const [state, act, busy] = useActionState<FormState, FormData>(removeFromWaitlist, {});
  return (
    <Can permission="enquiries.delete">
      <DialogButton
        label="Remove"
        icon="solar:trash-bin-trash-bold-duotone"
        color="error"
        variant="text"
        title={`Take ${email} off the waitlist?`}
        subtitle="They will not get the launch email. Nothing is sent to them now."
      >
        <Stack component="form" action={act} spacing={2} sx={{ pt: 1 }}>
          {state.ok && <Alert severity="success" variant="outlined">{state.ok}</Alert>}
          {state.error && <Alert severity="error" variant="outlined">{state.error}</Alert>}
          <input type="hidden" name="id" value={id} />
          <Button type="submit" color="error" variant="contained" loading={busy} disabled={Boolean(state.ok)}>
            Remove for good
          </Button>
        </Stack>
      </DialogButton>
    </Can>
  );
}
