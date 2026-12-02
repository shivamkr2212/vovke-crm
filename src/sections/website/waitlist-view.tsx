import Button from '@mui/material/Button';
import Chip from '@mui/material/Chip';
import Grid from '@mui/material/Grid';
import Stack from '@mui/material/Stack';
import Typography from '@mui/material/Typography';

import { Iconify } from '@/src/components/iconify/iconify';
import { DataTable, FilterBar, OffsetPager, Panel, SearchFilter, SelectFilter, Stat, TextLink } from '@/src/components/ui';
import { adminGet } from '@/src/lib/api';
import { ago } from '@/src/lib/format';
import { paths } from '@/src/layout/paths';

import type { WaitlistList, WaitlistPlatform } from './types';
import { RemoveFromWaitlistButton } from './waitlist-forms';

export const WAITLIST_FILTERS = ['any', 'android', 'ios', 'unknown'] as const;
export type WaitlistFilter = (typeof WAITLIST_FILTERS)[number];

const PLATFORM_LABELS: Record<WaitlistPlatform, string> = { android: 'Android', ios: 'iPhone' };

/**
 * Who left their email on the website to hear the day the app is out
 * (RULES P22) — from /coming-soon and the home page's form. Nothing is sent
 * to them from here; on launch day, download the list and send one email.
 */
export async function WaitlistView({
  query,
}: {
  query: { platform: WaitlistFilter; q: string; limit: number; offset: number };
}) {
  const list = await adminGet<WaitlistList>('/admin/site/waitlist', query);
  const download = `${paths.dashboard.website.waitlistExport}?${new URLSearchParams({ platform: query.platform, q: query.q })}`;

  return (
    <Stack spacing={3}>
      <Grid container spacing={3}>
        <Grid size={{ xs: 6, md: 3 }}>
          <Stat label="On the list" value={String(list.everyone)} icon="solar:bell-bing-bold-duotone" goodDirection="up" hint={`${list.lastWeek} in the last 7 days`} />
        </Grid>
        <Grid size={{ xs: 6, md: 3 }}>
          <Stat label="Android" value={String(list.platforms.android)} icon="solar:smartphone-bold-duotone" goodDirection="none" />
        </Grid>
        <Grid size={{ xs: 6, md: 3 }}>
          <Stat label="iPhone" value={String(list.platforms.ios)} icon="solar:smartphone-bold-duotone" goodDirection="none" />
        </Grid>
        <Grid size={{ xs: 6, md: 3 }}>
          <Stat label="Did not say" value={String(list.platforms.unknown)} icon="solar:question-circle-bold-duotone" goodDirection="none" />
        </Grid>
      </Grid>

      <Panel
        title="People waiting"
        subtitle="Newest first. The form, its words and the launch day are on Website › Pages › Coming soon."
        action={
          // A plain link, not client navigation: the address answers a file, not a page.
          <Button href={download} size="small" variant="outlined" color="inherit" startIcon={<Iconify icon="solar:download-minimalistic-bold" />}>
            Download as a sheet
          </Button>
        }
      >
        <FilterBar>
          <SearchFilter value={query.q} placeholder="Email or name" />
          <SelectFilter
            label="Phone"
            param="platform"
            value={query.platform}
            options={[
              { value: 'any', label: 'Any' },
              { value: 'android', label: 'Android' },
              { value: 'ios', label: 'iPhone' },
              { value: 'unknown', label: 'Did not say' },
            ]}
          />
        </FilterBar>
        <DataTable
          columns={[{ label: 'Email' }, { label: 'Phone' }, { label: 'Joined from' }, { label: 'Joined' }, { label: '', align: 'right' }]}
          empty={query.q || query.platform !== 'any' ? 'Nobody matches.' : 'Nobody has joined yet. The form is on vokve.com/coming-soon and the home page.'}
          rows={list.data.map(entry => ({
            key: entry.id,
            cells: [
              <Stack key="who" spacing={0.25}>
                <Typography variant="subtitle2">{entry.email}</Typography>
                <Typography variant="caption" sx={{ color: 'text.secondary' }}>
                  {entry.name ?? '—'}
                  {entry.userId ? (
                    <>
                      {' · '}
                      <TextLink href={paths.dashboard.users.detail(entry.userId)} variant="caption">
                        member
                      </TextLink>
                    </>
                  ) : null}
                </Typography>
              </Stack>,
              entry.platform ? (
                <Chip key="phone" size="small" variant="outlined" label={PLATFORM_LABELS[entry.platform]} />
              ) : (
                <Typography key="phone" variant="body2" sx={{ color: 'text.secondary' }}>
                  —
                </Typography>
              ),
              <Typography key="from" variant="body2" sx={{ fontFamily: 'monospace' }}>
                {entry.page ?? '—'}
              </Typography>,
              <Typography key="at" variant="body2" sx={{ color: 'text.secondary', whiteSpace: 'nowrap' }}>
                {entry.createdAt ? ago(entry.createdAt) : '—'}
              </Typography>,
              <RemoveFromWaitlistButton key="remove" id={entry.id} email={entry.email} />,
            ],
          }))}
        />
        <OffsetPager total={list.total} offset={list.offset} limit={list.limit} />
      </Panel>
    </Stack>
  );
}
