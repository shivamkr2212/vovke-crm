import { DataTable, OffsetPager, Panel } from '@/src/components/ui';
import { adminGet, memberZone } from '@/src/lib/api';
import { number } from '@/src/lib/format';
import { signOutReason } from '@/src/lib/sign-outs';
import type { Paged, SignOutRow } from '@/src/lib/types';
import { BuildCell, PhoneCell, SessionCell, WhenCell, WhyCell } from '@/src/sections/sign-outs/cells';

/**
 * Why this member's phones were signed out, newest first (D-146).
 *
 * Above the sign-ins rather than folded into them: a sign-in period is the
 * record the step rules are judged against and only closes on a sign-out the
 * server heard, while this is every way a phone stopped being signed in —
 * including the ones only the phone saw.
 */
export async function MemberSignOuts({ userId, offset }: { userId: string; offset: number }) {
  const [zone, signOuts] = await Promise.all([
    memberZone(userId),
    adminGet<Paged<SignOutRow>>(`/admin/users/${encodeURIComponent(userId)}/sign-outs`, { limit: 20, offset }),
  ]);
  const unchosen = signOuts.data.filter(row => signOutReason(row.reason).kind !== 'chosen').length;

  return (
    <Panel
      title="Sign-outs — and why"
      subtitle={
        signOuts.total === 0
          ? 'None recorded'
          : `${number(signOuts.total)} recorded · ${number(unchosen)} of these ${number(signOuts.data.length)} were not the member’s choice`
      }
      note="Recorded since the sign-out log went live (D-146): nothing from before it. The server writes one when it turns a phone away; the phone reports the ones only it saw (its secure storage failing, a sign-out with no connection) the next time it is signed in."
      dense
    >
      <DataTable
        columns={[
          { label: 'Signed out' },
          { label: 'Why' },
          { label: 'Phone' },
          { label: 'Build' },
          { label: 'Session from' },
        ]}
        rows={signOuts.data.map(row => ({
          key: row.id,
          tone: signOutReason(row.reason).kind === 'lost' ? 'danger' : 'default',
          cells: [
            <WhenCell key="at" row={row} zone={zone} />,
            <WhyCell key="why" row={row} zone={zone} />,
            <PhoneCell key="phone" row={row} />,
            <BuildCell key="build" row={row} />,
            <SessionCell key="session" row={row} zone={zone} />,
          ],
        }))}
        empty="No sign-out recorded for this account yet."
      />
      <OffsetPager total={signOuts.total} offset={signOuts.offset} limit={signOuts.limit} param="signOutsOffset" />
    </Panel>
  );
}
