import assert from 'node:assert/strict';
import { test } from 'node:test';

import { SIGN_OUT_REASONS, signOutReason } from './sign-outs.ts';

/**
 * Every code the server can write (`SESSION_END_REASONS` in the backend's
 * identity models) has words here. A code added there without words here
 * would show up on the panel as its raw name.
 */
const SERVER_CODES = [
  'signed_out', 'apple_disconnected', 'apple_revoked', 'password_changed', 'password_reset',
  'signed_out_elsewhere', 'device_removed', 'account_claimed', 'account_deleted', 'token_reuse',
  'device_mismatch', 'expired', 'session_not_found', 'revoked', 'too_many_devices', 'app_data_cleared',
  'keychain_error', 'tokens_missing', 'tokens_unreadable', 'signed_out_offline',
];

test('every sign-out reason the server records has words', () => {
  for (const code of SERVER_CODES) {
    assert.ok(SIGN_OUT_REASONS[code], `no words for ${code}`);
  }
});

test('only the two sign-outs a member asks for read as chosen', () => {
  const chosen = Object.entries(SIGN_OUT_REASONS).filter(([, reason]) => reason.kind === 'chosen').map(([code]) => code);
  assert.deepEqual(chosen.sort(), ['signed_out', 'signed_out_offline']);
});

test('an unknown code still reads as something', () => {
  assert.equal(signOutReason('from_a_later_server').title, 'from a later server');
});
