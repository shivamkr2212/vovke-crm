/**
 * What each sign-out reason means, in words (D-146).
 *
 * The server records a code at the moment a phone is turned away — or the
 * phone reports one afterwards — and this is where the code becomes a
 * sentence an operator can repeat to the member. `kind` sorts them by who
 * did it: the member chose it, something the member (or Apple) did on
 * another phone or account caused it, or it happened to them — the ones
 * worth chasing.
 */

export type SignOutKind = 'chosen' | 'caused' | 'security' | 'lost';

export interface SignOutReason {
  title: string;
  meaning: string;
  kind: SignOutKind;
}

export const SIGN_OUT_REASONS: Record<string, SignOutReason> = {
  signed_out: {
    title: 'Signed out',
    meaning: 'The member pressed Sign out on this phone.',
    kind: 'chosen',
  },
  signed_out_offline: {
    title: 'Signed out, offline',
    meaning: 'The member pressed Sign out with no connection; the phone told us later.',
    kind: 'chosen',
  },
  apple_disconnected: {
    title: 'Apple disconnected',
    meaning: 'The phone saw the member stop using Sign in with Apple for VOKVE, and signed out.',
    kind: 'caused',
  },
  apple_revoked: {
    title: 'Apple revoked',
    meaning: 'Apple told the server the member withdrew VOKVE from their Apple ID; every Apple session ended.',
    kind: 'caused',
  },
  password_changed: {
    title: 'Password changed',
    meaning: 'The password was changed on another phone, which signs every other phone out.',
    kind: 'caused',
  },
  password_reset: {
    title: 'Password reset',
    meaning: 'The password was reset with an email or SMS code, which signs every phone out.',
    kind: 'caused',
  },
  signed_out_elsewhere: {
    title: 'Signed out from another phone',
    meaning: 'Somebody pressed "Sign out other devices" on another phone of this account.',
    kind: 'caused',
  },
  device_removed: {
    title: 'Phone removed',
    meaning: 'This phone was removed from Account → Devices on another phone.',
    kind: 'caused',
  },
  account_claimed: {
    title: 'Account claimed',
    meaning: 'The owner of the email proved it and took over an account that had never proved it; other ways in were ended.',
    kind: 'caused',
  },
  account_deleted: {
    title: 'Account deleted',
    meaning: 'The account was deleted.',
    kind: 'caused',
  },
  too_many_devices: {
    title: 'Device limit',
    meaning: 'Too many phones were already signed in to this account, so this one was refused.',
    kind: 'caused',
  },
  token_reuse: {
    title: 'Session token used twice',
    meaning:
      'The same session token was presented twice, which looks like a copied session, so it was ended for safety. One-off cases are usually a refresh answer lost on a bad network.',
    kind: 'security',
  },
  device_mismatch: {
    title: 'Different device id',
    meaning:
      'The session was presented from a device other than the one it belongs to — or by this phone after it lost its device id. Ended for safety.',
    kind: 'security',
  },
  expired: {
    title: 'Session ran out',
    meaning: 'The app was not opened for longer than a session lives (60 days by default).',
    kind: 'lost',
  },
  session_not_found: {
    title: 'Session unknown to the server',
    meaning:
      'The phone was recently active, but the server has no record of its session. Many of these at once means sessions were lost on the server — a database moved or restored.',
    kind: 'lost',
  },
  revoked: {
    title: 'Ended earlier',
    meaning: 'The session had been ended before reasons were recorded.',
    kind: 'lost',
  },
  app_data_cleared: {
    title: 'App data cleared or reinstalled',
    meaning:
      'The member signed in again on a fresh install of the same phone while the old one was never signed out: the app’s storage was cleared, or the app was reinstalled.',
    kind: 'lost',
  },
  keychain_error: {
    title: 'Phone storage failed',
    meaning:
      'The phone’s secure storage (Keychain / Android Keystore) failed to read the saved sign-in, so the app opened signed out. The detail is the phone’s own error.',
    kind: 'lost',
  },
  tokens_missing: {
    title: 'Saved sign-in disappeared',
    meaning: 'The phone believed the member was signed in, but the saved sign-in was gone from its secure storage.',
    kind: 'lost',
  },
  tokens_unreadable: {
    title: 'Saved sign-in unreadable',
    meaning: 'A saved sign-in was there, but not in a shape this build reads, so it was dropped.',
    kind: 'lost',
  },
};

/** The words for a code, with the code itself for one this panel does not know yet. */
export function signOutReason(code: string): SignOutReason {
  return (
    SIGN_OUT_REASONS[code] ?? {
      title: code.replace(/_/g, ' '),
      meaning: 'A reason this panel does not describe yet.',
      kind: 'lost',
    }
  );
}

export const SIGN_OUT_KIND_LABEL: Record<SignOutKind, string> = {
  chosen: 'member chose it',
  caused: 'from another phone or account',
  security: 'ended for safety',
  lost: 'happened to them',
};

export const SIGN_OUT_KIND_COLOR: Record<SignOutKind, 'default' | 'info' | 'warning' | 'error'> = {
  chosen: 'default',
  caused: 'info',
  security: 'warning',
  lost: 'error',
};

/** Where the record came from, in words. */
export function signOutSource(source: string): string {
  return source === 'app' ? 'reported by the phone' : 'seen by the server';
}
