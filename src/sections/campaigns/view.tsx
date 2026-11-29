import Alert from '@mui/material/Alert';
import Grid from '@mui/material/Grid';
import Stack from '@mui/material/Stack';
import Typography from '@mui/material/Typography';

import { ColumnChart } from '@/src/components/charts';
import { Label } from '@/src/components/label';
import { DataTable, Kv, LinkButton, Panel, RowLink, Stat } from '@/src/components/ui';
import { adminGet } from '@/src/lib/api';
import { ago, dateTime, number, percent } from '@/src/lib/format';
import { paths } from '@/src/layout/paths';
import type { CampaignDetail, CampaignsData } from '@/src/lib/types';

import { CampaignEditor, CampaignSwitch, TestCampaignForm, type CampaignSeed } from './editor';
import { audienceOf, channelsOf, frequencyOf, scheduleOf } from './labels';

const STATE_COLOR = { scheduled: 'success', finished: 'default', off: 'default' } as const;

/**
 * Every campaign (RULES M13): who it is for, how it reaches them, when, and
 * what it did in the last 30 days. A campaign is a scheduled message that
 * grew an audience by behaviour, channels and a coupon — the old scheduled
 * messages are here too, as push-only campaigns.
 */
export async function CampaignsView() {
  const data = await adminGet<CampaignsData>('/admin/campaigns');
  const live = data.campaigns.filter(campaign => campaign.state === 'scheduled');
  const sent = data.campaigns.reduce((sum, campaign) => sum + campaign.last30Days.sent, 0);

  return (
    <Stack spacing={3}>
      {!data.automationsOn && (
        <Alert severity="warning" variant="outlined">
          Automated messages are stopped on the Automations page, so no campaign goes out until they are switched back on.
        </Alert>
      )}

      <Grid container spacing={3}>
        <Grid size={{ xs: 12, sm: 6, md: 3 }}>
          <Stat label="Running" value={number(live.length)} icon="solar:target-bold-duotone" goodDirection="none" hint={`${number(data.campaigns.length)} written in all`} />
        </Grid>
        <Grid size={{ xs: 12, sm: 6, md: 3 }}>
          <Stat label="Notifications sent" value={number(sent)} icon="solar:plain-bold-duotone" goodDirection="none" hint="by campaigns, last 30 days" />
        </Grid>
        <Grid size={{ xs: 12, sm: 6, md: 3 }}>
          <Stat
            label="Email"
            value={data.emailConfigured ? 'Ready' : 'Not set up'}
            icon="solar:letter-bold-duotone"
            goodDirection="none"
            hint={data.emailConfigured ? 'campaign mail service connected' : 'add MARKETING_SMTP_* on the API'}
          />
        </Grid>
        <Grid size={{ xs: 12, sm: 6, md: 3 }}>
          <Stat label="Most a member gets a day" value={number(data.maxPerDay)} icon="solar:shield-check-bold-duotone" goodDirection="none" hint="notifications, shared with automations" />
        </Grid>
      </Grid>

      <Panel
        title={`${number(data.campaigns.length)} campaign${data.campaigns.length === 1 ? '' : 's'}`}
        action={
          <LinkButton href={paths.dashboard.campaigns.new} variant="contained" size="small">
            New campaign
          </LinkButton>
        }
        dense
      >
        <DataTable
          columns={[{ label: 'Campaign' }, { label: 'Who' }, { label: 'How and when', width: 260 }, { label: 'Last 30 days', align: 'right' }]}
          rows={data.campaigns.map(campaign => ({
            key: campaign.id,
            tone: campaign.state === 'scheduled' ? 'default' : 'danger',
            cells: [
              <Stack key="what" spacing={0.5} sx={{ maxWidth: 420 }}>
                <RowLink href={paths.dashboard.campaigns.detail(campaign.id)} secondary={`${campaign.title} — ${campaign.message}`}>
                  {campaign.name}
                </RowLink>
                <Stack direction="row" sx={{ flexWrap: 'wrap', gap: 0.5 }}>
                  <Label color={STATE_COLOR[campaign.state]} variant="soft">
                    {campaign.state}
                  </Label>
                  <Label color="default" variant="outlined">
                    {campaign.category}
                  </Label>
                  {campaign.couponCode && (
                    <Label color="secondary" variant="soft">
                      {campaign.couponCode}
                    </Label>
                  )}
                </Stack>
              </Stack>,
              <Typography key="who" variant="body2" sx={{ maxWidth: 320 }}>
                {audienceOf(campaign.segment, data.options.areas)}
              </Typography>,
              <Stack key="how" spacing={0.25}>
                <Typography variant="body2">{channelsOf(campaign).join(' · ')}</Typography>
                <Typography variant="caption" sx={{ color: 'text.secondary' }}>
                  {scheduleOf(campaign)} · {frequencyOf(campaign)}
                </Typography>
              </Stack>,
              <Stack key="figures" spacing={0.25} sx={{ textAlign: 'right' }}>
                <Typography variant="body2">{number(campaign.last30Days.sent)} notified</Typography>
                <Typography variant="caption" sx={{ color: 'text.disabled' }}>
                  {campaign.lastRunAt ? `last ran ${ago(campaign.lastRunAt)}` : 'not run yet'}
                </Typography>
              </Stack>,
            ],
          }))}
          empty="No campaign yet. Start one from New campaign, or from a row on the Activity trail's interests."
        />
      </Panel>
    </Stack>
  );
}

/** A new campaign, maybe with its audience already chosen on the Activity trail. */
export async function NewCampaignView({ seed }: { seed: CampaignSeed }) {
  const data = await adminGet<CampaignsData>('/admin/campaigns');
  return (
    <Panel title="New campaign" subtitle="Pick who, write it, choose the channels, then count them before you create it.">
      <CampaignEditor data={{ options: data.options, emailConfigured: data.emailConfigured, timezone: data.timezone }} seed={seed} />
    </Panel>
  );
}

/** One campaign: its results first, then the test send, the switch, and the builder. */
export async function CampaignDetailView({ id, days, saved }: { id: string; days: number; saved: boolean }) {
  const data = await adminGet<CampaignDetail>(`/admin/campaigns/${encodeURIComponent(id)}`, { days });
  const { campaign, results } = data;
  const share = (part: number, whole: number) => (whole > 0 ? percent(part / whole, 0) : '—');

  return (
    <Stack spacing={3}>
      {saved && (
        <Alert severity="success" variant="outlined">
          Created. It goes out at each member&apos;s {String(campaign.schedule.hour).padStart(2, '0')}:00 when it is due — send yourself a test below first.
        </Alert>
      )}

      <Typography variant="body2" sx={{ color: 'text.secondary' }}>
        {audienceOf(campaign.segment, data.options.areas)} · {channelsOf(campaign).join(' · ')} · {scheduleOf(campaign)} · {frequencyOf(campaign)}
      </Typography>

      <Grid container spacing={3}>
        <Grid size={{ xs: 12, sm: 6, md: 3 }}>
          <Stat label="Members reached" value={number(results.reached)} icon="solar:users-group-rounded-bold-duotone" goodDirection="none" hint={`last ${results.days} days, tests left out`} />
        </Grid>
        <Grid size={{ xs: 12, sm: 6, md: 3 }}>
          <Stat
            label="Notifications"
            value={number(results.push.written)}
            icon="solar:bell-bing-bold-duotone"
            goodDirection="none"
            hint={`${number(results.push.pushed)} pushed · ${share(results.push.read, results.push.written)} opened`}
          />
        </Grid>
        <Grid size={{ xs: 12, sm: 6, md: 3 }}>
          <Stat
            label="Emails sent"
            value={number(results.email.sent)}
            icon="solar:letter-bold-duotone"
            goodDirection="none"
            hint={`${number(results.email.noConsent)} not opted in · ${number(results.email.capped + results.email.failed + results.email.notConfigured)} not sent`}
          />
        </Grid>
        <Grid size={{ xs: 12, sm: 6, md: 3 }}>
          <Stat
            label="Banner taps"
            value={number(results.banner.tapped)}
            icon="solar:cursor-bold-duotone"
            goodDirection="none"
            hint={`${number(results.banner.shown)} seen of ${number(results.banner.given)} · ${number(results.banner.dismissed)} closed`}
          />
        </Grid>
      </Grid>

      <Grid container spacing={3}>
        <Grid size={{ xs: 12, md: 7 }}>
          <Panel title="Members reached a day" note="One member counts once a day, whatever channels reached them.">
            <ColumnChart data={results.byDay} series={[{ key: 'members', label: 'Members' }]} valueFormat="number" ariaLabel="Members reached per day" />
          </Panel>
        </Grid>
        <Grid size={{ xs: 12, md: 5 }}>
          <Panel title="What they did next" note="An order placed within 7 days after the campaign first reached them, and the campaign's coupon on an order.">
            <Kv
              items={[
                { label: 'Ordered within 7 days', value: `${number(results.after.orderedWithin7Days)} · ${share(results.after.orderedWithin7Days, results.reached)}` },
                { label: 'Used the coupon', value: campaign.couponCode ? `${number(results.after.usedCoupon)} · ${campaign.couponCode}` : 'no coupon attached' },
                { label: 'Held by the daily cap', value: number(results.push.capped) },
                { label: 'Switched the subject off', value: number(results.push.switchedOff) },
              ]}
            />
          </Panel>
        </Grid>
      </Grid>

      <Panel title="Latest members reached" dense>
        <DataTable
          columns={[{ label: 'Member' }, { label: 'Notification' }, { label: 'Email' }, { label: 'Banner' }, { label: 'When', align: 'right' }]}
          rows={results.recent.map(row => ({
            key: row.id,
            cells: [
              <RowLink key="who" href={paths.dashboard.users.detail(row.member.id)} secondary={row.member.email}>
                {row.member.name || 'No name yet'}
              </RowLink>,
              row.push ? (row.push === 'created' ? (row.pushed ? 'sent · pushed' : 'in feed') : row.push.replace('_', ' ')) : '—',
              row.email ? row.email.replace('_', ' ') : '—',
              row.banner.until
                ? row.banner.dismissedAt
                  ? 'closed'
                  : row.banner.tappedAt
                    ? 'tapped'
                    : row.banner.shownAt
                      ? 'seen'
                      : 'waiting'
                : '—',
              <Typography key="at" variant="body2" sx={{ textAlign: 'right' }}>
                {dateTime(row.at)}
              </Typography>,
            ],
          }))}
          empty="Nobody yet — it reaches members at their own hour when it is due."
        />
      </Panel>

      <Grid container spacing={3}>
        <Grid size={{ xs: 12, md: 8 }}>
          <Panel title="Send a test" note="To one member now, on every channel it uses — past the daily cap and the frequency, and left out of the results. Use your own account to see the push, the email and the banner yourself.">
            <TestCampaignForm id={campaign.id} />
          </Panel>
        </Grid>
        <Grid size={{ xs: 12, md: 4 }}>
          <Panel title={campaign.enabled ? 'On' : 'Off'} note="Off stops it and takes its banners down at once; delete removes it, and what it sent stays.">
            <CampaignSwitch campaign={campaign} />
          </Panel>
        </Grid>
      </Grid>

      <Panel title="Change it">
        <CampaignEditor campaign={campaign} data={{ options: data.options, emailConfigured: data.emailConfigured, timezone: data.timezone }} />
      </Panel>
    </Stack>
  );
}
