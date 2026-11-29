import Alert from '@mui/material/Alert';
import Box from '@mui/material/Box';
import Grid from '@mui/material/Grid';
import Stack from '@mui/material/Stack';
import Typography from '@mui/material/Typography';

import { TimeSeries } from '@/src/components/charts';
import { Label } from '@/src/components/label';
import { DataTable, Kv, LinkButton, Panel, RowLink, Stat } from '@/src/components/ui';
import { paths } from '@/src/layout/paths';
import { adminGet } from '@/src/lib/api';
import { ago, date, dateTime, localInputValue, number } from '@/src/lib/format';
import type { MediaAsset, PopupDetail, PopupRow, PopupsData } from '@/src/lib/types';

import { PopupDelete, PopupDuplicate, PopupExplainForm, PopupMove, PopupSettingsForm, PopupSwitch, PopupTestForm } from './controls';
import { PopupEditor } from './editor';
import { LAYOUT_SHORT, STATE_COLOR, STATE_LABEL, audienceOf, ctrOf, frequencyOf, scheduleOf, settingsLine } from './labels';
import { PopupPreview } from './preview';

/** The pop-up pictures in the library, newest first — what the editor's picker offers. */
async function promoLibrary(): Promise<MediaAsset[]> {
  try {
    const page = await adminGet<{ data: MediaAsset[] }>('/admin/media', { kind: 'promo', limit: 120 });
    return page.data;
  } catch {
    // Somebody who may edit pop-ups but not read the library still gets the
    // editor; they paste an address instead.
    return [];
  }
}

function Thumb({ popup }: { popup: PopupRow }) {
  return (
    <Box
      sx={{
        width: 56,
        height: 70,
        borderRadius: 1.5,
        overflow: 'hidden',
        bgcolor: 'grey.200',
        flexShrink: 0,
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        fontSize: 26,
      }}
    >
      {popup.imageUrl ? (
        <Box component="img" src={popup.imageUrl} alt="" sx={{ width: '100%', height: '100%', objectFit: 'cover', display: 'block' }} />
      ) : (
        popup.emoji || '🎁'
      )}
    </Box>
  );
}

/**
 * Every app-open pop-up (RULES M14), in the order they show: what each is,
 * who it is for, when it runs and what it has done — with the rules over
 * all of them, and what a member opening the app now would get.
 */
export async function PopupsView() {
  const data = await adminGet<PopupsData>('/admin/popups');
  const byId = new Map(data.popups.map(popup => [popup.id, popup]));
  const order = data.popups.map(popup => popup.id);
  const live = data.popups.filter(popup => popup.state === 'live');
  const nextOpen = data.lineUp.firstOpen.map(id => byId.get(id)).filter((popup): popup is PopupRow => Boolean(popup));
  const format = (iso: string) => dateTime(iso, data.timezone);

  return (
    <Stack spacing={3}>
      {!data.settings.enabled && (
        <Alert severity="warning" variant="outlined">
          Pop-ups are switched off below — no member sees any of them until they are switched back on.
        </Alert>
      )}

      <Grid container spacing={3}>
        <Grid size={{ xs: 12, sm: 6, md: 3 }}>
          <Stat label="Live now" value={number(live.length)} icon="solar:gallery-wide-bold-duotone" goodDirection="none" hint={`${number(data.popups.length)} written in all`} />
        </Grid>
        <Grid size={{ xs: 12, sm: 6, md: 3 }}>
          <Stat label="Views" value={number(data.last7Days.views)} icon="solar:eye-bold-duotone" goodDirection="none" hint="pop-ups members saw, last 7 days" />
        </Grid>
        <Grid size={{ xs: 12, sm: 6, md: 3 }}>
          <Stat label="Taps" value={number(data.last7Days.taps)} icon="solar:cursor-bold-duotone" goodDirection="none" hint="last 7 days" />
        </Grid>
        <Grid size={{ xs: 12, sm: 6, md: 3 }}>
          <Stat label="Tap rate" value={ctrOf(data.last7Days.views, data.last7Days.taps)} icon="solar:target-bold-duotone" goodDirection="none" hint="taps per view, last 7 days" />
        </Grid>
      </Grid>

      <Grid container spacing={3}>
        <Grid size={{ xs: 12, md: 5 }}>
          <Panel
            title="On the next app open"
            note={`What a member with no history, matching every audience, would see right now on ${data.timezone} time. Each member's own rules — who it is for, how often — then decide for them.`}
          >
            {nextOpen.length === 0 ? (
              <Typography variant="body2" sx={{ color: 'text.secondary' }}>
                {data.settings.enabled ? 'Nothing — no pop-up is live at this hour.' : 'Nothing — pop-ups are switched off.'}
              </Typography>
            ) : (
              <Stack spacing={2} sx={{ alignItems: 'center' }}>
                <PopupPreview popup={nextOpen[0]} pages={nextOpen.length} />
                <Typography variant="caption" sx={{ color: 'text.secondary', textAlign: 'center' }}>
                  {nextOpen.length > 1
                    ? `A carousel of ${nextOpen.length}: ${nextOpen.map(popup => popup.name).join(' → ')}`
                    : nextOpen[0].name}
                </Typography>
              </Stack>
            )}
          </Panel>
        </Grid>
        <Grid size={{ xs: 12, md: 7 }}>
          <Panel title="The rules over all of them" note={settingsLine(data.settings)}>
            <PopupSettingsForm settings={data.settings} modes={data.options.modes} />
          </Panel>
        </Grid>
      </Grid>

      <Panel
        title={`${number(data.popups.length)} pop-up${data.popups.length === 1 ? '' : 's'}, in the order they show`}
        action={
          <LinkButton href={paths.dashboard.popups.new} variant="contained" size="small">
            New pop-up
          </LinkButton>
        }
        dense
      >
        <DataTable
          columns={[
            { label: 'Order', width: 112 },
            { label: 'Pop-up' },
            { label: 'Who and when', width: 300 },
            { label: 'Last 7 days', align: 'right' },
            { label: 'On', align: 'right', width: 72 },
          ]}
          rows={data.popups.map(popup => ({
            key: popup.id,
            tone: popup.state === 'live' || popup.state === 'scheduled' ? 'default' : 'danger',
            cells: [
              <PopupMove key="order" id={popup.id} order={order} />,
              <Stack key="what" direction="row" spacing={1.5} sx={{ alignItems: 'center', maxWidth: 440 }}>
                <Thumb popup={popup} />
                <Stack spacing={0.5} sx={{ minWidth: 0 }}>
                  <RowLink href={paths.dashboard.popups.detail(popup.id)} secondary={[popup.title, popup.ctaLabel].filter(Boolean).join(' · ') || undefined}>
                    {popup.name}
                  </RowLink>
                  <Stack direction="row" sx={{ flexWrap: 'wrap', gap: 0.5 }}>
                    <Label color={STATE_COLOR[popup.state]} variant="soft">
                      {STATE_LABEL[popup.state]}
                    </Label>
                    <Label color="default" variant="outlined">
                      {LAYOUT_SHORT[popup.layout] ?? popup.layout}
                    </Label>
                    {popup.sponsor.on && (
                      <Label color="warning" variant="soft">
                        Sponsored{popup.sponsor.name ? ` · ${popup.sponsor.name}` : ''}
                      </Label>
                    )}
                    {popup.couponCode && (
                      <Label color="secondary" variant="soft">
                        {popup.couponCode}
                      </Label>
                    )}
                    {data.lineUp.firstOpen.includes(popup.id) && (
                      <Label color="info" variant="soft">
                        next open
                      </Label>
                    )}
                  </Stack>
                </Stack>
              </Stack>,
              <Stack key="who" spacing={0.25}>
                <Typography variant="body2">{audienceOf(popup, data.options.areas)}</Typography>
                <Typography variant="caption" sx={{ color: 'text.secondary' }}>
                  {scheduleOf(popup, format)}
                </Typography>
                <Typography variant="caption" sx={{ color: 'text.secondary' }}>
                  {frequencyOf(popup)}
                </Typography>
              </Stack>,
              <Stack key="figures" spacing={0.25} sx={{ textAlign: 'right' }}>
                <Typography variant="body2">
                  {number(popup.last7Days?.views ?? 0)} view{popup.last7Days?.views === 1 ? '' : 's'} · {number(popup.last7Days?.taps ?? 0)} tap
                  {popup.last7Days?.taps === 1 ? '' : 's'}
                </Typography>
                <Typography variant="caption" sx={{ color: 'text.disabled' }}>
                  {ctrOf(popup.last7Days?.views ?? 0, popup.last7Days?.taps ?? 0)} tap rate
                  {popup.maxImpressions ? ` · ${number(popup.counters.views)} / ${number(popup.maxImpressions)} budget` : ''}
                </Typography>
              </Stack>,
              <Box key="on" sx={{ display: 'flex', justifyContent: 'flex-end' }}>
                <PopupSwitch id={popup.id} enabled={popup.enabled} compact />
              </Box>,
            ],
          }))}
          empty="No pop-up yet. Make one from New pop-up — a picture, where a tap goes, and when."
        />
      </Panel>
    </Stack>
  );
}

/** A new pop-up. */
export async function NewPopupView() {
  const [data, library] = await Promise.all([adminGet<PopupsData>('/admin/popups'), promoLibrary()]);
  return (
    <Panel title="New pop-up" subtitle="Pick the picture, the words and the tap; then when, who and how often.">
      <PopupEditor options={data.options} library={library} zone={data.timezone} local={{ startsLocal: '', endsLocal: '' }} />
    </Panel>
  );
}

/** One pop-up: what it did, a test on a phone, why a member does or does not see it, the switch, and the editor. */
export async function PopupDetailView({ id, days, saved, copied }: { id: string; days: number; saved: boolean; copied: boolean }) {
  const [data, library] = await Promise.all([adminGet<PopupDetail>(`/admin/popups/${encodeURIComponent(id)}`, { days }), promoLibrary()]);
  const { popup, results } = data;
  const format = (iso: string) => dateTime(iso, data.timezone);

  return (
    <Stack spacing={3}>
      {saved && (
        <Alert severity="success" variant="outlined">
          Created. {popup.enabled ? 'It shows on members’ next app opens inside its dates.' : 'It is off — switch it on when it is ready.'} Show it on your own phone below first.
        </Alert>
      )}
      {copied && (
        <Alert severity="info" variant="outlined">
          A copy, switched off and with no figures. Change what you need, then switch it on.
        </Alert>
      )}

      <Stack direction="row" spacing={1} sx={{ alignItems: 'center', flexWrap: 'wrap', gap: 1 }}>
        <Typography variant="h5">{popup.name}</Typography>
        <Label color={STATE_COLOR[popup.state]} variant="soft">
          {STATE_LABEL[popup.state]}
        </Label>
        <Typography variant="body2" sx={{ color: 'text.secondary' }}>
          {audienceOf(popup, data.options.areas)} · {scheduleOf(popup, format)} · {frequencyOf(popup)}
        </Typography>
      </Stack>

      <Grid container spacing={3}>
        <Grid size={{ xs: 12, sm: 6, md: 3 }}>
          <Stat label="Views" value={number(results.window.views)} icon="solar:eye-bold-duotone" goodDirection="none" hint={`last ${results.days} days · ${number(popup.counters.views)} in all`} />
        </Grid>
        <Grid size={{ xs: 12, sm: 6, md: 3 }}>
          <Stat label="Members reached" value={number(popup.counters.members)} icon="solar:users-group-rounded-bold-duotone" goodDirection="none" hint={`${number(results.window.members)} new in the last ${results.days} days`} />
        </Grid>
        <Grid size={{ xs: 12, sm: 6, md: 3 }}>
          <Stat label="Taps" value={number(results.window.taps)} icon="solar:cursor-bold-duotone" goodDirection="none" hint={`${ctrOf(results.window.views, results.window.taps)} of views`} />
        </Grid>
        <Grid size={{ xs: 12, sm: 6, md: 3 }}>
          <Stat
            label="Closed"
            value={number(results.window.closes)}
            icon="solar:close-circle-bold-duotone"
            goodDirection="none"
            hint={`${number(results.window.never)} said don’t show again`}
          />
        </Grid>
      </Grid>

      <Grid container spacing={3}>
        <Grid size={{ xs: 12, md: 8 }}>
          <Panel title="Views and taps a day" note={`On ${data.timezone} days. A view is the pop-up on a member's screen, counted once however often the app reports it.`}>
            <TimeSeries
              data={results.byDay}
              series={[
                { key: 'views', label: 'Views' },
                { key: 'taps', label: 'Taps' },
              ]}
              valueFormat="number"
              ariaLabel="Pop-up views and taps per day"
            />
          </Panel>
        </Grid>
        <Grid size={{ xs: 12, md: 4 }}>
          <Panel title="What a tap led to" note="Members who tapped it in this window and placed an order within 7 days of their first tap, and its coupon on any order since it started.">
            <Kv
              items={[
                { label: 'Tapped', value: number(results.after.tapped) },
                { label: 'Ordered within 7 days', value: number(results.after.orderedWithin7Days) },
                { label: 'Used the coupon', value: popup.couponCode ? `${number(results.after.usedCoupon)} · ${popup.couponCode}` : 'no coupon attached' },
                {
                  label: 'Impression budget',
                  value: popup.maxImpressions ? `${number(popup.counters.views)} of ${number(popup.maxImpressions)}` : 'no limit',
                },
                { label: 'Last changed', value: popup.updatedAt ? `${ago(popup.updatedAt)}${popup.updatedBy ? ` by ${popup.updatedBy}` : ''}` : '—' },
              ]}
            />
          </Panel>
        </Grid>
      </Grid>

      <Grid container spacing={3}>
        <Grid size={{ xs: 12, md: 6 }}>
          <Panel title="Show it on a phone" note="On that member's next app open within the hour — switched off, scheduled or aimed at somebody else, it still shows — and left out of the figures. Use your own account.">
            <PopupTestForm id={popup.id} />
          </Panel>
        </Grid>
        <Grid size={{ xs: 12, md: 6 }}>
          <Panel title="Would they see it?" note="Every rule for one member, now, on their clock and their latest phone.">
            <PopupExplainForm id={popup.id} />
          </Panel>
        </Grid>
      </Grid>

      <Panel title="Latest members who saw it" dense>
        <DataTable
          columns={[{ label: 'Member' }, { label: 'Seen', align: 'right' }, { label: 'Tapped', align: 'right' }, { label: 'Last seen', align: 'right' }]}
          rows={results.recent.map(row => ({
            key: row.member.id,
            cells: [
              <RowLink key="who" href={paths.dashboard.users.detail(row.member.id)} secondary={row.member.email}>
                {row.member.name || 'No name yet'}
              </RowLink>,
              <Typography key="views" variant="body2" sx={{ textAlign: 'right' }}>
                {number(row.views)}×{row.neverAt ? ' · turned down' : ''}
              </Typography>,
              <Typography key="taps" variant="body2" sx={{ textAlign: 'right' }}>
                {row.taps > 0 ? `${number(row.taps)}×` : '—'}
              </Typography>,
              <Typography key="at" variant="body2" sx={{ textAlign: 'right' }}>
                {row.lastShownAt ? dateTime(row.lastShownAt, data.timezone) : '—'}
              </Typography>,
            ],
          }))}
          empty={`Nobody yet${popup.state === 'live' ? ' — it shows on their next app open.' : '.'}`}
        />
      </Panel>

      <Grid container spacing={3}>
        <Grid size={{ xs: 12, md: 4 }}>
          <Panel title={popup.enabled ? 'On' : 'Off'} note="Off leaves members' very next app open. Its figures stay.">
            <PopupSwitch id={popup.id} enabled={popup.enabled} />
          </Panel>
        </Grid>
        <Grid size={{ xs: 12, md: 4 }}>
          <Panel title="Copy" note="Next month's version: same picture and rules, switched off, no figures.">
            <PopupDuplicate id={popup.id} />
          </Panel>
        </Grid>
        <Grid size={{ xs: 12, md: 4 }}>
          <Panel title="Delete" note={`Removes it and its figures for good. Created ${popup.createdAt ? date(popup.createdAt, data.timezone) : '—'}.`}>
            <PopupDelete id={popup.id} />
          </Panel>
        </Grid>
      </Grid>

      <Panel title="Change it">
        <PopupEditor
          popup={popup}
          options={data.options}
          library={library}
          zone={data.timezone}
          local={{ startsLocal: localInputValue(popup.startsAt, data.timezone), endsLocal: localInputValue(popup.endsAt, data.timezone) }}
        />
      </Panel>
    </Stack>
  );
}
