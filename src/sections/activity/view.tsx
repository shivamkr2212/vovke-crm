import Box from '@mui/material/Box';
import Grid from '@mui/material/Grid';
import Stack from '@mui/material/Stack';
import Typography from '@mui/material/Typography';

import { ColumnChart, RankedBars } from '@/src/components/charts';
import { Label } from '@/src/components/label';
import {
  CursorPager,
  DataTable,
  Evidence,
  FilterBar,
  LinkButton,
  Mono,
  OffsetPager,
  Panel,
  RowLink,
  SelectFilter,
  Stat,
  TextLink,
  ToggleFilter,
} from '@/src/components/ui';
import { ADMIN_TIMEZONE, adminGet, adminTry } from '@/src/lib/api';
import { ago, date, dateTime, humanise, number, shortId } from '@/src/lib/format';
import { paths } from '@/src/layout/paths';
import type { AreaFigures, FleetTrailEvent, FleetTrailMemberRow, FleetTrailSummary, Page, Paged, TrailMember } from '@/src/lib/types';

import { TrailWindowFilter } from './window-filter';

export type FleetTrailQuery = {
  days: number;
  from: string;
  to: string;
  screen: string;
  name: string;
  platform: string;
  view: 'members' | 'events';
  sort: 'recent' | 'most';
  limit: number;
  offset: number;
  cursor: string;
};

/** Both lists start over whenever what they list changes. */
const RESETS = ['offset', 'cursor'];

const todayIn = (zone: string) =>
  new Intl.DateTimeFormat('en-CA', { timeZone: zone, year: 'numeric', month: '2-digit', day: '2-digit' }).format(
    new Date(),
  );

/**
 * The trail across every member: pick a screen or an event and a window,
 * and read how many members did it — and which ones.
 *
 * A member's own Trail tab answers "what did this person do"; this is the
 * same rows read the other way round, "who opened Home yesterday". The
 * figures and the chart are the whole filter; the list below is either the
 * members (one row each, how often and when, each a link into their own
 * trail with the same filter) or the events themselves, newest first.
 */
export async function FleetTrailView({ query }: { query: FleetTrailQuery }) {
  const filter = {
    days: query.days,
    from: query.from || undefined,
    to: query.to || undefined,
    screen: query.screen || undefined,
    name: query.name || undefined,
    platform: query.platform || undefined,
  };

  const [summary, members, events, areas] = await Promise.all([
    adminGet<FleetTrailSummary>('/admin/activity/summary', filter),
    query.view === 'members'
      ? adminGet<Paged<FleetTrailMemberRow>>('/admin/activity/members', {
          ...filter,
          sort: query.sort,
          limit: query.limit,
          offset: query.offset,
        })
      : null,
    query.view === 'events'
      ? adminGet<Page<FleetTrailEvent>>('/admin/activity', { ...filter, limit: query.limit, cursor: query.cursor || undefined })
      : null,
    // Where members spend their time, over the same number of days. Its own
    // read, so a failure here leaves the rest of the page standing.
    adminTry<AreaFigures>('/admin/activity/areas', { days: query.from ? 14 : query.days }),
  ]);

  const { window } = summary;
  const today = todayIn(ADMIN_TIMEZONE);

  // The pickers list what the window holds; a pick it does not hold (a link
  // from another window) is kept as an option so the box still shows it.
  const screenOptions = summary.screens.map(row => ({
    value: row.screen,
    label: `${row.screen} · ${number(row.members)} member${row.members === 1 ? '' : 's'}`,
  }));
  if (query.screen && !screenOptions.some(option => option.value === query.screen)) {
    screenOptions.unshift({ value: query.screen, label: query.screen });
  }
  const eventOptions = summary.actions.map(row => ({
    value: row.name,
    label: `${humanise(row.name)} · ${number(row.members)} member${row.members === 1 ? '' : 's'}`,
  }));
  if (query.name && !eventOptions.some(option => option.value === query.name)) {
    eventOptions.unshift({ value: query.name, label: humanise(query.name) });
  }

  const what = describe(query);
  const opensPerMember = summary.members > 0 ? summary.screenViews / summary.members : 0;

  /** A campaign for the members this filter found: the screen they opened, the event they did. */
  const campaignFor = () => {
    const seed: Record<string, string> = { days: String(Math.min(window.days, 90)) };
    if (query.screen) seed.screen = query.screen;
    if (query.name && query.name !== 'screen_view') seed.did = query.name;
    return { pathname: paths.dashboard.campaigns.new, query: seed };
  };

  /** The member's own Trail tab, carrying the same screen and event. */
  const memberTrail = (member: TrailMember) => {
    const params = new URLSearchParams();
    if (query.screen) params.set('screen', query.screen);
    if (query.name) params.set('name', query.name);
    const search = params.toString();
    return `${paths.dashboard.users.activity(member.id)}${search ? `?${search}` : ''}`;
  };

  return (
    <Stack spacing={3}>
      <FilterBar>
        <TrailWindowFilter from={window.from} to={window.to} today={today} />
        <SelectFilter
          label="Screen"
          param="screen"
          value={query.screen}
          options={[{ value: '', label: 'Any screen' }, ...screenOptions]}
          width={230}
          resets={RESETS}
        />
        <SelectFilter
          label="Event"
          param="name"
          value={query.name}
          options={[{ value: '', label: 'Any event' }, ...eventOptions]}
          width={230}
          resets={RESETS}
        />
        <SelectFilter
          label="Platform"
          param="platform"
          value={query.platform}
          options={[
            { value: '', label: 'Any phone' },
            { value: 'android', label: 'Android' },
            { value: 'ios', label: 'iOS' },
          ]}
          width={130}
          resets={RESETS}
        />
      </FilterBar>

      <Typography variant="body2" sx={{ color: 'text.secondary' }}>
        {what} · {window.from === window.to ? date(window.from) : `${date(window.from)} – ${date(window.to)}`} ·{' '}
        {number(window.days)} day{window.days === 1 ? '' : 's'} in {window.timezone}
      </Typography>

      <Grid container spacing={3}>
        <Grid size={{ xs: 12, sm: 6, md: 3 }}>
          <Stat
            label="Members"
            value={number(summary.members)}
            icon="solar:users-group-rounded-bold-duotone"
            hint="Distinct accounts the filter matched"
          />
        </Grid>
        <Grid size={{ xs: 12, sm: 6, md: 3 }}>
          <Stat
            label="Screen opens"
            value={number(summary.screenViews)}
            icon="solar:eye-bold-duotone"
            hint={summary.members > 0 ? `${opensPerMember.toFixed(1)} per member` : 'Screen views among the matches'}
          />
        </Grid>
        <Grid size={{ xs: 12, sm: 6, md: 3 }}>
          <Stat
            label="Events"
            value={number(summary.events)}
            icon="solar:document-text-bold-duotone"
            hint="Every matching row, opens included"
          />
        </Grid>
        <Grid size={{ xs: 12, sm: 6, md: 3 }}>
          <Stat
            label="Visits"
            value={number(summary.sessions)}
            icon="solar:play-circle-bold-duotone"
            hint="App launches with a matching event"
          />
        </Grid>
      </Grid>

      <Panel
        title="Members a day"
        subtitle={`${what}, by the day it happened in ${window.timezone}`}
        note="One member counts once a day however many times they did it."
      >
        <ColumnChart
          data={summary.byDay}
          series={[{ key: 'members', label: 'Members' }]}
          valueFormat="number"
          ariaLabel="Members matching the filter per day"
        />
      </Panel>

      {'data' in areas ? (
        <Panel
          title="Where members spend their time"
          subtitle={`${number(areas.data.members)} members in the last ${areas.data.days} days, by the area of the app they spent the most time in`}
          note="An area groups the app's screens (Shop is the shop, product pages, cart, checkout and orders). Time is per screen view, each capped at 30 minutes. Pick one to write a campaign for exactly those members — a discount for the shoppers, a suggestion for the nutrition readers."
        >
          <Grid container spacing={3}>
            <Grid size={{ xs: 12, md: 7 }}>
              <RankedBars
                items={areas.data.areas
                  .filter(area => area.topOf > 0 || area.members > 0)
                  .map(area => ({
                    label: area.label,
                    value: area.topOf,
                    hint: `${number(area.members)} used it · ${number(area.minutes)} min`,
                    href: { pathname: paths.dashboard.campaigns.new, query: { topArea: area.key, days: String(areas.data.days) } },
                  }))}
                emptyText="No screen view in this window yet."
              />
            </Grid>
            <Grid size={{ xs: 12, md: 5 }}>
              <Stack spacing={1}>
                <Typography variant="subtitle2">Write a campaign for…</Typography>
                {areas.data.areas
                  .filter(area => area.topOf > 0)
                  .slice(0, 6)
                  .map(area => (
                    <TextLink
                      key={area.key}
                      href={{ pathname: paths.dashboard.campaigns.new, query: { topArea: area.key, days: String(areas.data.days) } }}
                    >
                      {number(area.topOf)} member{area.topOf === 1 ? '' : 's'} who spend most time in {area.label} →
                    </TextLink>
                  ))}
              </Stack>
            </Grid>
          </Grid>
        </Panel>
      ) : null}

      <Panel
        title={
          query.view === 'members'
            ? `${number(members?.total ?? 0)} member${members?.total === 1 ? '' : 's'}`
            : 'Every matching event'
        }
        subtitle={
          query.view === 'members'
            ? query.sort === 'most'
              ? 'Whoever did it most often first'
              : 'Most recently first'
            : 'Newest first'
        }
        action={
          <FilterBar>
            {(query.screen || (query.name && query.name !== 'screen_view')) && (
              <TextLink href={campaignFor()} variant="caption">
                Campaign for these →
              </TextLink>
            )}
            <ToggleFilter
              param="view"
              value={query.view}
              options={[
                { value: 'members', label: 'Members' },
                { value: 'events', label: 'Events' },
              ]}
              resets={RESETS}
              ariaLabel="List"
            />
            {query.view === 'members' && (
              <SelectFilter
                label="Order"
                param="sort"
                value={query.sort}
                options={[
                  { value: 'recent', label: 'Most recent' },
                  { value: 'most', label: 'Most often' },
                ]}
                width={150}
              />
            )}
            <SelectFilter
              label="Show"
              param="limit"
              value={String(query.limit)}
              options={[25, 50, 100].map(option => ({ value: String(option), label: `${option} rows` }))}
              width={120}
              resets={RESETS}
            />
          </FilterBar>
        }
        dense
      >
        {members && (
          <>
            <DataTable
              columns={[
                { label: 'Member' },
                { label: 'Times', align: 'right' },
                { label: 'Opens', align: 'right' },
                { label: 'Visits', align: 'right' },
                { label: 'First in window' },
                { label: 'Last in window' },
                { label: '', align: 'right', width: 110 },
              ]}
              rows={members.data.map(row => ({
                key: row.member.id,
                tone: row.member.deleted ? 'danger' : 'default',
                cells: [
                  <MemberCell key="who" member={row.member} />,
                  number(row.events),
                  number(row.screenViews),
                  number(row.visits),
                  <When key="first" at={row.firstAt} />,
                  <When key="last" at={row.lastAt} />,
                  <LinkButton key="trail" href={memberTrail(row.member)} size="small" variant="outlined">
                    Trail
                  </LinkButton>,
                ],
              }))}
              empty={
                query.screen || query.name || query.platform
                  ? 'Nobody did that in this window.'
                  : 'The trail is empty for this window.'
              }
            />
            <OffsetPager
              total={members.total}
              offset={members.offset}
              limit={members.limit}
              labels={['Previous', 'Next']}
            />
          </>
        )}

        {events && (
          <>
            <DataTable
              columns={[
                { label: 'When' },
                { label: 'Member' },
                { label: 'Event' },
                { label: 'Screen' },
                { label: 'Build' },
                { label: 'Props' },
              ]}
              rows={events.data.map(row => ({
                key: row.id,
                cells: [
                  <Stack key="at" spacing={0.25}>
                    <Typography variant="body2">{dateTime(row.at)}</Typography>
                    <Typography variant="caption" sx={{ color: 'text.disabled' }}>
                      {ago(row.at)}
                      {row.receivedAt !== row.at ? ` · received ${ago(row.receivedAt)}` : ''}
                    </Typography>
                  </Stack>,
                  <MemberCell key="who" member={row.member} />,
                  <Stack key="name" spacing={0.25}>
                    <Typography variant="subtitle2">{humanise(row.name)}</Typography>
                    <Mono>{row.name}</Mono>
                  </Stack>,
                  row.screen ?? '—',
                  <Stack key="build" spacing={0.25}>
                    <Typography variant="body2">{row.appVersion ?? '—'}</Typography>
                    <Typography variant="caption" sx={{ color: 'text.disabled' }}>
                      {row.platform ?? '—'} · {row.sessionId ? `visit ${row.sessionId.slice(0, 8)}` : 'no session id'}
                    </Typography>
                  </Stack>,
                  row.props && Object.keys(row.props).length > 0 ? (
                    <Box key="props" sx={{ maxWidth: 320 }}>
                      <Evidence data={row.props} label="" />
                    </Box>
                  ) : (
                    '—'
                  ),
                ],
              }))}
              empty={
                query.screen || query.name || query.platform
                  ? 'Nothing in the trail matches that filter in this window.'
                  : 'The trail is empty for this window.'
              }
            />
            <CursorPager next={events.nextCursor} cursor={query.cursor} />
          </>
        )}
      </Panel>

      <Box>
        <Typography variant="caption" sx={{ color: 'text.disabled' }}>
          A screen filter matches everything that happened on that screen — opening it and anything done there — so
          “Opens” is the screen views among the matches; pick the Screen view event as well to count opens alone. The
          trail is only written for members who leave usage analytics on, so these counts can be lower than the
          dashboard’s Active figures, which come from every install’s heartbeat. Times are the phone’s clock: an event
          sent late from offline lands on the day it happened.
        </Typography>
      </Box>
    </Stack>
  );
}

/** The filter in words, for the line above the figures and the chart's subtitle. */
function describe(query: FleetTrailQuery): string {
  const parts: string[] = [];
  if (query.name && query.screen) parts.push(`${humanise(query.name)} on ${query.screen}`);
  else if (query.screen) parts.push(`Anything on ${query.screen}`);
  else if (query.name) parts.push(humanise(query.name));
  else parts.push('Every event');
  if (query.platform) parts.push(query.platform === 'ios' ? 'iOS' : 'Android');
  return parts.join(' · ');
}

function MemberCell({ member }: { member: TrailMember }) {
  return (
    <Stack spacing={0.25}>
      <RowLink href={paths.dashboard.users.detail(member.id)}>{member.name || 'No name yet'}</RowLink>
      <Typography variant="caption" sx={{ color: 'text.secondary' }}>
        {member.email ?? member.phone ?? '—'}
      </Typography>
      <Stack direction="row" spacing={0.75} sx={{ alignItems: 'center' }}>
        <Mono>{shortId(member.id, 8)}</Mono>
        {member.deleted && (
          <Label color="error" variant="soft">
            deleted
          </Label>
        )}
      </Stack>
    </Stack>
  );
}

function When({ at }: { at: string | null }) {
  return (
    <Stack spacing={0.25}>
      <Typography variant="body2">{ago(at)}</Typography>
      <Typography variant="caption" sx={{ color: 'text.disabled' }}>
        {dateTime(at)}
      </Typography>
    </Stack>
  );
}
