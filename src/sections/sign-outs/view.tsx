import Grid from '@mui/material/Grid';
import Stack from '@mui/material/Stack';
import Typography from '@mui/material/Typography';

import { RankedBars } from '@/src/components/charts';
import { DataTable, DaysFilter, FilterBar, Mono, OffsetPager, Panel, RowLink, SelectFilter, Stat } from '@/src/components/ui';
import { adminGet } from '@/src/lib/api';
import { number, shortId } from '@/src/lib/format';
import { paths } from '@/src/layout/paths';
import { signOutReason } from '@/src/lib/sign-outs';
import type { FleetSignOuts } from '@/src/lib/types';

import { BuildCell, PhoneCell, WhenCell, WhyCell } from './cells';

export interface FleetSignOutsQuery {
  days: number;
  reason: string;
  kind: 'auto' | 'chosen' | 'all';
  limit: number;
  offset: number;
}

/**
 * Who was signed out, and why, across every member (D-146).
 *
 * "Not their choice" first, because that is the question this page exists
 * for: a member pressing Sign out is not a fault, and a hundred phones
 * turned away for one reason on one morning is.
 */
export async function FleetSignOutsView({ query }: { query: FleetSignOutsQuery }) {
  const result = await adminGet<FleetSignOuts>('/admin/sign-outs', { ...query });

  const all = result.byReason.reduce((sum, entry) => sum + entry.count, 0);
  const unchosen = result.byReason.filter(entry => !entry.chosen);
  const unchosenCount = unchosen.reduce((sum, entry) => sum + entry.count, 0);
  const top = unchosen[0];
  const tone = (reason: string) => {
    const kind = signOutReason(reason).kind;
    return kind === 'lost' ? 'critical' : kind === 'security' ? 'warning' : kind === 'caused' ? 'alt' : 'accent';
  };

  return (
    <Stack spacing={3}>
      <FilterBar>
        <SelectFilter
          label="Show"
          param="kind"
          value={query.kind}
          options={[
            { value: 'auto', label: 'Not their choice' },
            { value: 'chosen', label: 'They signed out' },
            { value: 'all', label: 'Every sign-out' },
          ]}
          width={190}
        />
        <SelectFilter
          label="Reason"
          param="reason"
          value={query.reason}
          options={[
            { value: '', label: 'Any reason' },
            // A reason picked before the window was narrowed past its last
            // row: still the filter in force, so still in the list.
            ...(query.reason && !result.byReason.some(entry => entry.reason === query.reason)
              ? [{ value: query.reason, label: `${signOutReason(query.reason).title} (0)` }]
              : []),
            ...result.byReason.map(entry => ({
              value: entry.reason,
              label: `${signOutReason(entry.reason).title} (${number(entry.count)})`,
            })),
          ]}
          width={260}
        />
        <DaysFilter value={query.days} options={[1, 7, 30, 90]} />
      </FilterBar>

      <Grid container spacing={3}>
        <Grid size={{ xs: 6, md: 3 }}>
          <Stat label="Sign-outs" value={number(all)} icon="solar:logout-2-bold-duotone" hint={`Last ${query.days} day${query.days === 1 ? '' : 's'}, every reason`} />
        </Grid>
        <Grid size={{ xs: 6, md: 3 }}>
          <Stat
            label="Not their choice"
            value={number(unchosenCount)}
            goodDirection="down"
            icon="solar:shield-warning-bold-duotone"
            hint="Everything but pressing Sign out"
          />
        </Grid>
        <Grid size={{ xs: 12, md: 6 }}>
          <Stat
            label="Biggest reason they did not choose"
            value={top ? signOutReason(top.reason).title : '—'}
            icon="solar:chart-square-bold-duotone"
            hint={top ? `${number(top.count)} sign-outs · ${number(top.members)} members` : 'Nobody was signed out against their will'}
          />
        </Grid>
      </Grid>

      <Grid container spacing={3}>
        <Grid size={{ xs: 12, lg: 8 }}>
          <Panel title="Sign-outs" subtitle="Newest first" dense>
            <DataTable
              columns={[
                { label: 'Signed out' },
                { label: 'Member' },
                { label: 'Why' },
                { label: 'Phone' },
                { label: 'Build' },
              ]}
              rows={result.data.map(row => ({
                key: row.id,
                tone: signOutReason(row.reason).kind === 'lost' ? 'danger' : 'default',
                cells: [
                  <WhenCell key="at" row={row} />,
                  row.member ? (
                    <Stack key="who" spacing={0.25}>
                      <RowLink href={paths.dashboard.users.logins(row.member.id)}>{row.member.name || 'No name yet'}</RowLink>
                      <Typography variant="caption" sx={{ color: 'text.secondary' }}>
                        {row.member.email ?? '—'}
                      </Typography>
                      <Mono>{shortId(row.member.id, 8)}</Mono>
                    </Stack>
                  ) : (
                    <Typography key="who" variant="body2" sx={{ color: 'text.disabled' }}>
                      Unknown
                    </Typography>
                  ),
                  <WhyCell key="why" row={row} />,
                  <PhoneCell key="phone" row={row} />,
                  <BuildCell key="build" row={row} />,
                ],
              }))}
              empty={query.kind === 'auto' ? 'Nobody was signed out against their will in this window.' : 'No sign-out matches these filters.'}
            />
            <OffsetPager total={result.total} offset={result.offset} limit={result.limit} />
          </Panel>
        </Grid>

        <Grid size={{ xs: 12, lg: 4 }}>
          <Panel
            title="By reason"
            subtitle={`Sign-outs in the last ${query.days} day${query.days === 1 ? '' : 's'}`}
            note="Red: it happened to them (storage, a lost or expired session, a cleared app). Amber: ended for safety. The rest were done on another phone or account, or chosen by the member."
          >
            <RankedBars
              items={result.byReason.map(entry => ({
                label: signOutReason(entry.reason).title,
                value: entry.count,
                hint: `${number(entry.members)} member${entry.members === 1 ? '' : 's'}`,
                tone: tone(entry.reason),
                href: { pathname: paths.dashboard.signOuts, query: { days: query.days, kind: 'all', reason: entry.reason } },
              }))}
              emptyText="Nobody was signed out in this window."
            />
          </Panel>
        </Grid>
      </Grid>
    </Stack>
  );
}
