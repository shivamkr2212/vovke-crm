import Alert from '@mui/material/Alert';
import Grid from '@mui/material/Grid';
import Stack from '@mui/material/Stack';
import Typography from '@mui/material/Typography';

import { Label } from '@/src/components/label';
import { DataTable, DaysFilter, FilterBar, Mono, Panel, Stat, TextLink, ToggleFilter } from '@/src/components/ui';
import { adminGet } from '@/src/lib/api';
import { ago, dateTime, number, percent } from '@/src/lib/format';
import { paths } from '@/src/layout/paths';
import type { OtaPlatform, OtaReport } from '@/src/lib/types';

const PLATFORM: Record<OtaPlatform, string> = { android: 'Android', ios: 'iPhone' };

/** Words for Hot Updater's failure stages and reasons. */
const STAGE: Record<string, string> = {
  check: 'Checking for an update',
  download: 'Downloading',
  install: 'Installing',
  unknown: 'Somewhere',
};
const REASON: Record<string, string> = {
  network: 'no or bad internet',
  http: 'the server answered with an error',
  invalid_response: 'an answer the app could not read',
  hash_mismatch: 'the file arrived damaged',
  signature: 'the signature did not match',
  patch: 'the patch would not apply',
  extract: 'the files would not unpack',
  storage: 'the phone could not save it',
  unknown: 'a reason the app did not know',
};

const short = (id: string) => id.slice(0, 13);

/**
 * How each over-the-air update went (D-131). Hot Updater's figures per
 * update and per platform, then the members whose phones are not on their
 * platform's newest update. Read-only: an update is sent, switched off or
 * rolled back with the hot-updater command.
 */
export async function OtaView({ query }: { query: { days: number; show: 'behind' | 'all' } }) {
  const report = await adminGet<OtaReport>('/admin/ota', query);
  const { platforms, releases, members } = report;

  return (
    <Stack spacing={3}>
      <Stack
        direction={{ xs: 'column', md: 'row' }}
        spacing={2}
        sx={{ justifyContent: 'space-between', alignItems: { md: 'center' } }}
      >
        <Typography variant="body2" sx={{ color: 'text.secondary' }}>
          Phones that checked in over the last {query.days} days, on the {report.channel} channel. Read{' '}
          {dateTime(report.measuredAt)}.
        </Typography>
        <FilterBar>
          <DaysFilter value={query.days} options={[1, 7, 14, 30]} />
        </FilterBar>
      </Stack>

      {!report.configured && (
        <Alert severity="info">
          This API has no Firebase credential, so Hot Updater cannot be read. Set the FIREBASE_* variables on the
          server; the members below still come from this server.
        </Alert>
      )}
      {report.problem && (
        <Alert severity="warning">
          Hot Updater could not be read just now: {report.problem}. The members below still come from this server.
        </Alert>
      )}

      <Grid container spacing={3}>
        {platforms.map(platform => {
          const share = platform.installs > 0 ? platform.onLatest / platform.installs : null;
          return (
            <Grid key={platform.platform} size={{ xs: 12, md: 6 }}>
              <Panel
                title={`${PLATFORM[platform.platform]} — newest update`}
                subtitle={
                  platform.latest
                    ? `${platform.latest.message ?? 'No message'} · sent ${dateTime(platform.latest.createdAt)}`
                    : 'No update has been sent for this platform.'
                }
              >
                <Grid container spacing={2}>
                  <Grid size={{ xs: 6, sm: 3 }}>
                    <Stat
                      label="On it"
                      value={number(platform.onLatest)}
                      hint={share === null ? 'no phone checked in' : `${percent(share, 0)} of ${number(platform.installs)} phones`}
                    />
                  </Grid>
                  <Grid size={{ xs: 6, sm: 3 }}>
                    <Stat label="Older update" value={number(platform.onOlder)} goodDirection="down" />
                  </Grid>
                  <Grid size={{ xs: 6, sm: 3 }}>
                    <Stat label="Store build" value={number(platform.onBuiltIn)} goodDirection="down" hint="no update applied" />
                  </Grid>
                  <Grid size={{ xs: 6, sm: 3 }}>
                    <Stat
                      label="Failed updates"
                      value={number(platform.failures?.failedUpdates ?? 0)}
                      goodDirection="down"
                      hint={`${number(platform.failures?.failedInstallations ?? 0)} phones`}
                    />
                  </Grid>
                </Grid>
                {platform.failures && platform.failures.breakdown.length > 0 && (
                  <Stack spacing={0.5} sx={{ mt: 2 }}>
                    <Typography variant="subtitle2">Why updates failed</Typography>
                    {platform.failures.breakdown.map(row => (
                      <Typography key={`${row.stage}:${row.reason}`} variant="body2" sx={{ color: 'text.secondary' }}>
                        {STAGE[row.stage] ?? row.stage}: {REASON[row.reason] ?? row.reason} — {number(row.events)}
                      </Typography>
                    ))}
                  </Stack>
                )}
              </Panel>
            </Grid>
          );
        })}
      </Grid>

      <Panel
        title="Every update"
        subtitle={`${number(releases.length)} sent, newest first`}
        note="Downloaded, running and crashed are what phones reported to Hot Updater since the update's first report. A phone starts running an update the next time the app is opened, so Running trails Downloaded for a while. Crashed means the app crashed on the update and the phone went back to the one before — the figure that says to switch an update off."
        dense
      >
        <DataTable
          columns={[
            { label: 'Update' },
            { label: 'Sent' },
            { label: 'Downloaded', align: 'right' },
            { label: 'Applied', align: 'right' },
            { label: `Running (${query.days}d)`, align: 'right' },
            { label: 'Crashed', align: 'right' },
            { label: 'State' },
          ]}
          rows={releases.map(release => ({
            key: release.id,
            tone: release.failedLaunches > 0 ? 'danger' : 'default',
            cells: [
              <Stack key="what" spacing={0.5} sx={{ alignItems: 'flex-start', minWidth: 220 }}>
                {/* A string child is sentence-cased by Label, which would make it "IPhone". */}
                <Label variant="soft" color={release.platform === 'android' ? 'success' : 'info'}>
                  <span>{PLATFORM[release.platform]}</span>
                </Label>
                <Typography variant="subtitle2">{release.message ?? 'No message'}</Typography>
                <Mono>
                  {short(release.id)}
                  {release.commit ? ` · commit ${release.commit.slice(0, 7)}` : ''}
                </Mono>
              </Stack>,
              dateTime(release.createdAt),
              number(release.downloads),
              number(release.applies),
              number(release.running),
              release.failedLaunches > 0 ? (
                <Label key="crashed" color="error" variant="soft">
                  {number(release.failedLaunches)}
                </Label>
              ) : (
                '—'
              ),
              <Stack key="state" direction="row" spacing={0.5} sx={{ flexWrap: 'wrap' }}>
                {release.latest && (
                  <Label color="primary" variant="soft">
                    newest
                  </Label>
                )}
                {!release.enabled && (
                  <Label color="default" variant="soft">
                    switched off
                  </Label>
                )}
                {release.forced && (
                  <Label color="warning" variant="soft">
                    forced
                  </Label>
                )}
                {release.rolloutPercent < 100 && (
                  <Label color="warning" variant="soft">
                    {release.rolloutPercent}% of phones
                  </Label>
                )}
              </Stack>,
            ],
          }))}
          empty={report.configured ? 'No update has been sent yet.' : 'Hot Updater could not be read.'}
        />
      </Panel>

      <Panel
        title={query.show === 'behind' ? 'Members still behind' : 'Every member’s phone'}
        subtitle={`${number(members.behind)} of ${number(members.total)} phones seen in ${query.days} days are not on their platform's newest update`}
        note="From this server: every request says which update the app runs. A phone on the store build has not applied any update yet. Opening the app twice usually brings it up to date; a phone that stays behind for days may be offline, or have had the app swiped away while the update waited."
        action={
          <ToggleFilter
            param="show"
            value={query.show}
            ariaLabel="Which phones"
            options={[
              { value: 'behind', label: 'Behind' },
              { value: 'all', label: 'All' },
            ]}
          />
        }
        dense
      >
        <DataTable
          columns={[
            { label: 'Member' },
            { label: 'Phone' },
            { label: 'Running' },
            { label: 'Last seen' },
          ]}
          rows={members.rows.map(row => ({
            key: row.deviceId,
            cells: [
              <Stack key="who" spacing={0.25}>
                <TextLink href={paths.dashboard.users.installs(row.userId)}>{row.name || row.email || row.userId}</TextLink>
                {row.name && row.email && (
                  <Typography variant="caption" sx={{ color: 'text.secondary' }}>
                    {row.email}
                  </Typography>
                )}
              </Stack>,
              <Stack key="phone" spacing={0.25}>
                <Typography variant="body2">{row.model ?? PLATFORM[row.platform]}</Typography>
                <Typography variant="caption" sx={{ color: 'text.secondary' }}>
                  {PLATFORM[row.platform]}
                  {row.appVersion ? ` · app ${row.appVersion}` : ''}
                </Typography>
              </Stack>,
              <Stack key="running" spacing={0.25} sx={{ alignItems: 'flex-start' }}>
                {row.onLatest ? (
                  <Label color="success" variant="soft">
                    newest
                  </Label>
                ) : (
                  <Label color="warning" variant="soft">
                    {row.bundleId ? 'older update' : 'store build'}
                  </Label>
                )}
                {row.release ? (
                  <Typography variant="caption" sx={{ color: 'text.secondary' }}>
                    {row.release.message ?? 'No message'} · {dateTime(row.release.createdAt)}
                  </Typography>
                ) : row.bundleId ? (
                  <Mono>{short(row.bundleId)}</Mono>
                ) : null}
              </Stack>,
              ago(row.lastSeenAt),
            ],
          }))}
          empty={
            query.show === 'behind'
              ? 'Every phone seen in this window is on its newest update.'
              : 'No phone has called the server in this window.'
          }
        />
      </Panel>
    </Stack>
  );
}
