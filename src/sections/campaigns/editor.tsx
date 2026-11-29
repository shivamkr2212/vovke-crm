'use client';

import { startTransition, useActionState, useState, type FormEvent } from 'react';

import Alert from '@mui/material/Alert';
import Box from '@mui/material/Box';
import Button from '@mui/material/Button';
import Chip from '@mui/material/Chip';
import Divider from '@mui/material/Divider';
import FormControlLabel from '@mui/material/FormControlLabel';
import Grid from '@mui/material/Grid';
import MenuItem from '@mui/material/MenuItem';
import Stack from '@mui/material/Stack';
import Switch from '@mui/material/Switch';
import TextField from '@mui/material/TextField';
import Typography from '@mui/material/Typography';

import type { CampaignBehaviour, CampaignRow, CampaignsData } from '@/src/lib/types';

import { HourPicker, WeekdayPicker } from '../automations/forms';
import {
  deleteCampaign,
  previewAudience,
  saveCampaign,
  testCampaign,
  toggleCampaign,
  type AudienceState,
  type CampaignActionState,
  type TestState,
} from './actions';
import { ACCENT_LABEL, CATEGORY_LABEL, FREQUENCY_LABEL, PLACEMENT_LABEL } from './labels';

/** What a new campaign starts from — the Activity trail links here with an audience already picked. */
export type CampaignSeed = {
  name?: string;
  category?: CampaignRow['category'];
  behaviour?: CampaignBehaviour;
};

function Said({ state }: { state: { ok?: string; error?: string } }) {
  if (!state.ok && !state.error) return null;
  return (
    <Alert severity={state.error ? 'error' : 'success'} variant="outlined">
      {state.error ?? state.ok}
    </Alert>
  );
}

function Section({ title, hint, children }: { title: string; hint?: string; children: React.ReactNode }) {
  return (
    <Stack spacing={1.5}>
      <Box>
        <Typography variant="subtitle1">{title}</Typography>
        {hint && (
          <Typography variant="caption" sx={{ color: 'text.secondary' }}>
            {hint}
          </Typography>
        )}
      </Box>
      {children}
    </Stack>
  );
}

/** A switch whose "off" still reaches the form (the hidden input before it). */
function OnOff({ name, label, checked, onChange, disabled }: { name: string; label: React.ReactNode; checked: boolean; onChange: (next: boolean) => void; disabled?: boolean }) {
  return (
    <>
      <input type="hidden" name={name} value="off" />
      <FormControlLabel
        control={<Switch name={name} checked={checked} onChange={event => onChange(event.target.checked)} disabled={disabled} />}
        label={label}
      />
    </>
  );
}

/**
 * The campaign builder (RULES M13): who — by who they are and by what they
 * do in the app — what it says, how it reaches them (notification, email,
 * in-app banner), when, and how often one member may get it.
 *
 * "Count them" sends the same form to the audience preview instead of
 * saving it, so the number and the names are read before anything goes out.
 *
 * Submitted by hand rather than through `<form action>`: React resets a form
 * after its action runs, so counting the audience — or a save the API
 * refused — used to empty every box the operator had typed into.
 */
export function CampaignEditor({
  campaign,
  data,
  seed,
}: {
  campaign?: CampaignRow;
  data: Pick<CampaignsData, 'options' | 'emailConfigured' | 'timezone'>;
  seed?: CampaignSeed;
}) {
  const [saved, saveAction, saving] = useActionState<CampaignActionState, FormData>(saveCampaign, {});
  const [audience, audienceAction, counting] = useActionState<AudienceState, FormData>(previewAudience, {});
  const pending = saving || counting;
  const { options } = data;

  const onSubmit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const submitter = (event.nativeEvent as SubmitEvent).submitter as HTMLButtonElement | null;
    const form = new FormData(event.currentTarget);
    startTransition(() => (submitter?.dataset.intent === 'count' ? audienceAction(form) : saveAction(form)));
  };

  const segment = campaign?.segment ?? {};
  const behaviour = ((segment.behaviour as CampaignBehaviour | undefined) ?? seed?.behaviour ?? {}) as CampaignBehaviour;
  const [kind, setKind] = useState<'once' | 'daily' | 'weekly'>(campaign?.schedule.kind ?? 'daily');
  const [push, setPush] = useState(campaign?.channels.push ?? true);
  const [email, setEmail] = useState(campaign?.channels.email ?? false);
  const [banner, setBanner] = useState(campaign?.channels.banner ?? false);
  const [frequency, setFrequency] = useState(campaign?.frequency.kind ?? 'once');
  const [enabled, setEnabled] = useState(campaign?.enabled ?? true);

  return (
    <Stack component="form" onSubmit={onSubmit} spacing={3}>
      {campaign && <input type="hidden" name="id" value={campaign.id} />}

      <Section title="1 · Name and kind">
        <Grid container spacing={2}>
          <Grid size={{ xs: 12, md: 5 }}>
            <TextField name="name" label="Name (only the team sees it)" size="small" fullWidth required defaultValue={campaign?.name ?? seed?.name ?? ''} disabled={pending} />
          </Grid>
          <Grid size={{ xs: 12, md: 7 }}>
            <TextField select name="category" label="Kind — decides which switch can silence it" size="small" fullWidth defaultValue={campaign?.category ?? seed?.category ?? 'offer'} disabled={pending}>
              {Object.entries(CATEGORY_LABEL).map(([value, label]) => (
                <MenuItem key={value} value={value}>
                  {label}
                </MenuItem>
              ))}
            </TextField>
          </Grid>
        </Grid>
      </Section>

      <Divider />

      <Section
        title="2 · Who — by what they do in the app"
        hint="Every rule you fill in must hold. Read from the activity trail, so members with usage analytics off are never in a behaviour audience."
      >
        <Grid container spacing={2}>
          <Grid size={{ xs: 6, md: 2 }}>
            <TextField name="b_days" label="Over the last (days)" type="number" size="small" fullWidth defaultValue={behaviour.days ?? 14} disabled={pending} slotProps={{ htmlInput: { min: 1, max: 90 } }} />
          </Grid>
          <Grid size={{ xs: 6, md: 4 }}>
            <TextField select name="b_topArea" label="Spends MOST time in" size="small" fullWidth defaultValue={behaviour.topArea ?? ''} disabled={pending}>
              <MenuItem value="">— any —</MenuItem>
              {options.areas.map(area => (
                <MenuItem key={area.key} value={area.key}>
                  {area.label}
                </MenuItem>
              ))}
            </TextField>
          </Grid>
          <Grid size={{ xs: 12, md: 6 }}>
            <Typography variant="caption" sx={{ color: 'text.secondary' }}>
              An area is a group of the app&apos;s screens — Shop is the shop, product pages, cart, checkout and orders; Nutrition is meals, food library and diet plans. Time is measured per screen view, each capped at 30 minutes.
            </Typography>
          </Grid>
          <Grid size={{ xs: 12, md: 4 }}>
            <TextField select name="b_area" label="Used this area" size="small" fullWidth defaultValue={behaviour.area ?? ''} disabled={pending}>
              <MenuItem value="">— any —</MenuItem>
              {options.areas.map(area => (
                <MenuItem key={area.key} value={area.key}>
                  {area.label}
                </MenuItem>
              ))}
            </TextField>
          </Grid>
          <Grid size={{ xs: 6, md: 4 }}>
            <TextField name="b_areaMinMinutes" label="…for at least (minutes)" type="number" size="small" fullWidth defaultValue={behaviour.areaMinMinutes ?? ''} disabled={pending} />
          </Grid>
          <Grid size={{ xs: 6, md: 4 }}>
            <TextField name="b_areaMinOpens" label="…opened at least (times)" type="number" size="small" fullWidth defaultValue={behaviour.areaMinOpens ?? ''} disabled={pending} />
          </Grid>
          <Grid size={{ xs: 8, md: 4 }}>
            <TextField name="b_screen" label="Opened this screen (e.g. Cart)" size="small" fullWidth defaultValue={behaviour.screen ?? ''} disabled={pending} />
          </Grid>
          <Grid size={{ xs: 4, md: 2 }}>
            <TextField name="b_screenMinOpens" label="…times" type="number" size="small" fullWidth defaultValue={behaviour.screenMinOpens ?? ''} disabled={pending} />
          </Grid>
          <Grid size={{ xs: 6, md: 3 }}>
            <TextField name="b_did" label="Did (event)" placeholder="add_to_cart" size="small" fullWidth defaultValue={behaviour.did ?? ''} disabled={pending} />
          </Grid>
          <Grid size={{ xs: 6, md: 3 }}>
            <TextField name="b_didNot" label="But never did (event)" placeholder="order_placed" size="small" fullWidth defaultValue={behaviour.didNot ?? ''} disabled={pending} />
          </Grid>
        </Grid>

        <Typography variant="caption" sx={{ color: 'text.secondary' }}>
          And who they are — empty is everybody
        </Typography>
        <Grid container spacing={2}>
          <Grid size={{ xs: 6, md: 3 }}>
            <TextField select name="tier" label="Trust tier" size="small" fullWidth defaultValue={String(segment.tier ?? '')} disabled={pending}>
              <MenuItem value="">Any</MenuItem>
              {['trusted', 'normal', 'watch', 'restricted', 'banned'].map(tier => (
                <MenuItem key={tier} value={tier}>
                  {tier}
                </MenuItem>
              ))}
            </TextField>
          </Grid>
          <Grid size={{ xs: 6, md: 3 }}>
            <TextField select name="platform" label="Platform" size="small" fullWidth defaultValue={String(segment.platform ?? '')} disabled={pending}>
              <MenuItem value="">Any phone</MenuItem>
              <MenuItem value="android">Android</MenuItem>
              <MenuItem value="ios">iOS</MenuItem>
            </TextField>
          </Grid>
          <Grid size={{ xs: 6, md: 3 }}>
            <TextField name="seenWithinDays" label="Seen within days" type="number" size="small" fullWidth defaultValue={segment.seenWithinDays ?? ''} disabled={pending} />
          </Grid>
          <Grid size={{ xs: 6, md: 3 }}>
            <TextField name="notSeenForDays" label="Quiet for days" type="number" size="small" fullWidth defaultValue={segment.notSeenForDays ?? ''} disabled={pending} />
          </Grid>
        </Grid>
        <FormControlLabel control={<Switch name="pushableOnly" defaultChecked={Boolean(segment.pushableOnly)} disabled={pending} />} label="Only members whose phone can show a push" />

        <Stack direction="row" spacing={2} sx={{ alignItems: 'center' }}>
          {/* No validation: an audience is counted before anything is written. */}
          <Button type="submit" data-intent="count" formNoValidate variant="outlined" loading={counting} disabled={saving}>
            Count them
          </Button>
          {audience.error && (
            <Typography variant="body2" sx={{ color: 'error.main' }}>
              {audience.error}
            </Typography>
          )}
        </Stack>
        {audience.preview && (
          <Alert severity={audience.preview.matched > 0 ? 'info' : 'warning'} variant="outlined">
            <Stack spacing={1}>
              <Typography variant="subtitle2">
                {audience.preview.matched.toLocaleString('en-IN')} member{audience.preview.matched === 1 ? '' : 's'}
                {audience.preview.overflow ? ` (more than ${audience.preview.ceiling.toLocaleString('en-IN')} — one run reaches the first ${audience.preview.ceiling.toLocaleString('en-IN')})` : ''}
              </Typography>
              <Typography variant="body2">
                Could get: {audience.preview.reach.push.toLocaleString('en-IN')} a push · {audience.preview.reach.email.toLocaleString('en-IN')} an email · {audience.preview.reach.banner.toLocaleString('en-IN')} a banner (opened the app in 30 days)
              </Typography>
              {audience.preview.sample.length > 0 && (
                <Stack direction="row" sx={{ flexWrap: 'wrap', gap: 0.75 }}>
                  {audience.preview.sample.map(member => (
                    <Chip key={member.id} size="small" label={member.name || member.email || member.id} />
                  ))}
                </Stack>
              )}
            </Stack>
          </Alert>
        )}
      </Section>

      <Divider />

      <Section
        title="3 · What it says"
        hint={`Words can use ${options.variables.map(name => `{${name}}`).join(', ')}; [text in brackets] is left out when a value inside is empty.`}
      >
        <Grid container spacing={2}>
          <Grid size={{ xs: 12, md: 5 }}>
            <TextField name="title" label="Title" size="small" fullWidth required defaultValue={campaign?.title ?? ''} disabled={pending} slotProps={{ htmlInput: { maxLength: 120 } }} />
          </Grid>
          <Grid size={{ xs: 12, md: 7 }}>
            <TextField name="message" label="Message" size="small" fullWidth required multiline minRows={2} defaultValue={campaign?.message ?? ''} disabled={pending} slotProps={{ htmlInput: { maxLength: 500 } }} />
          </Grid>
          <Grid size={{ xs: 12, md: 6 }}>
            <TextField select name="couponCode" label="Coupon (for a discount)" size="small" fullWidth defaultValue={campaign?.couponCode ?? ''} disabled={pending} helperText="Its own limits still decide — once per member by default. Write {coupon} where the code should appear.">
              <MenuItem value="">— none —</MenuItem>
              {campaign?.couponCode && !options.coupons.some(coupon => coupon.code === campaign.couponCode) && (
                <MenuItem value={campaign.couponCode}>{campaign.couponCode} (no longer live)</MenuItem>
              )}
              {options.coupons.map(coupon => (
                <MenuItem key={coupon.code} value={coupon.code}>
                  {coupon.code} — {coupon.title}
                </MenuItem>
              ))}
            </TextField>
          </Grid>
          <Grid size={{ xs: 12, md: 6 }}>
            <TextField select name="link" label="Tap opens" size="small" fullWidth defaultValue={campaign?.link ?? ''} disabled={pending} helperText="The notification's tap and the banner's button. Empty: the banner opens its own screen.">
              <MenuItem value="">— default —</MenuItem>
              {options.links.map(link => (
                <MenuItem key={link} value={link}>
                  {link}
                </MenuItem>
              ))}
            </TextField>
          </Grid>
        </Grid>
      </Section>

      <Divider />

      <Section title="4 · How it reaches them" hint="Pick one or more.">
        <Stack spacing={2}>
          <OnOff name="ch_push" checked={push} onChange={setPush} disabled={pending} label="Notification — in their feed, and a push where their switch allows" />

          <OnOff name="ch_email" checked={email} onChange={setEmail} disabled={pending} label="Email" />
          {email && (
            <Stack spacing={2} sx={{ pl: { md: 6 } }}>
              {!data.emailConfigured && (
                <Alert severity="warning" variant="outlined">
                  No campaign email service is set up yet (MARKETING_SMTP_* on the API), so emails are skipped and counted as “not configured”. Notifications and banners still go.
                </Alert>
              )}
              <Typography variant="caption" sx={{ color: 'text.secondary' }}>
                Only to members with a verified email who turned on Email Notifications in the app. Every email carries an unsubscribe link.
              </Typography>
              <Grid container spacing={2}>
                <Grid size={{ xs: 12, md: 4 }}>
                  <TextField name="email_subject" label="Subject (empty = the title)" size="small" fullWidth defaultValue={campaign?.email.subject ?? ''} disabled={pending} />
                </Grid>
                <Grid size={{ xs: 12, md: 3 }}>
                  <TextField name="email_ctaLabel" label="Button words" size="small" fullWidth defaultValue={campaign?.email.ctaLabel ?? ''} disabled={pending} />
                </Grid>
                <Grid size={{ xs: 12, md: 5 }}>
                  <TextField name="email_ctaUrl" label="Button opens (https://…)" size="small" fullWidth defaultValue={campaign?.email.ctaUrl ?? ''} disabled={pending} />
                </Grid>
              </Grid>
            </Stack>
          )}

          <OnOff name="ch_banner" checked={banner} onChange={setBanner} disabled={pending} label="In-app banner — a card at the top of a screen, closable" />
          {banner && (
            <Grid container spacing={2} sx={{ pl: { md: 6 } }}>
              <Grid size={{ xs: 6, md: 3 }}>
                <TextField select name="banner_placement" label="On" size="small" fullWidth defaultValue={campaign?.banner.placement ?? 'home'} disabled={pending}>
                  {options.placements.map(placement => (
                    <MenuItem key={placement} value={placement}>
                      {PLACEMENT_LABEL[placement] ?? placement}
                    </MenuItem>
                  ))}
                </TextField>
              </Grid>
              <Grid size={{ xs: 6, md: 3 }}>
                <TextField name="banner_ctaLabel" label="Button words" size="small" fullWidth defaultValue={campaign?.banner.ctaLabel ?? 'Open'} disabled={pending} slotProps={{ htmlInput: { maxLength: 30 } }} />
              </Grid>
              <Grid size={{ xs: 6, md: 2 }}>
                <TextField select name="banner_accent" label="Colour" size="small" fullWidth defaultValue={campaign?.banner.accent ?? 'brand'} disabled={pending}>
                  {options.accents.map(accent => (
                    <MenuItem key={accent} value={accent}>
                      {ACCENT_LABEL[accent] ?? accent}
                    </MenuItem>
                  ))}
                </TextField>
              </Grid>
              <Grid size={{ xs: 3, md: 2 }}>
                <TextField name="banner_emoji" label="Emoji" size="small" fullWidth defaultValue={campaign?.banner.emoji ?? '🎁'} disabled={pending} />
              </Grid>
              <Grid size={{ xs: 3, md: 2 }}>
                <TextField name="banner_days" label="Shows (days)" type="number" size="small" fullWidth defaultValue={campaign?.banner.days ?? 7} disabled={pending} slotProps={{ htmlInput: { min: 1, max: 30 } }} />
              </Grid>
              <Grid size={12}>
                <Typography variant="caption" sx={{ color: 'text.secondary' }}>
                  Needs the app build with banners (an OTA update is enough). Switching the campaign off takes every banner down at once.
                </Typography>
              </Grid>
            </Grid>
          )}
        </Stack>
      </Section>

      <Divider />

      <Section title="5 · When, and how often" hint={`At each member's own hour; members with no zone on file are on ${data.timezone}.`}>
        <Grid container spacing={2}>
          <Grid size={{ xs: 12, md: 4 }}>
            <TextField select name="kind" label="Runs" size="small" fullWidth value={kind} onChange={event => setKind(event.target.value as 'once' | 'daily' | 'weekly')} disabled={pending}>
              <MenuItem value="daily">Every day — new members join as they qualify</MenuItem>
              <MenuItem value="weekly">On chosen weekdays</MenuItem>
              <MenuItem value="once">Once, on a date</MenuItem>
            </TextField>
          </Grid>
          <Grid size={{ xs: 12, md: 4 }}>
            <HourPicker value={campaign?.schedule.hour ?? 10} disabled={pending} />
          </Grid>
          {kind === 'once' && (
            <Grid size={{ xs: 12, md: 4 }}>
              <TextField name="date" label="Date (the member's own)" type="date" size="small" fullWidth defaultValue={campaign?.schedule.date ?? ''} disabled={pending} slotProps={{ inputLabel: { shrink: true } }} />
            </Grid>
          )}
          {kind === 'weekly' && (
            <Grid size={12}>
              <WeekdayPicker value={campaign?.schedule.weekdays ?? [0]} disabled={pending} />
            </Grid>
          )}
          {kind !== 'once' && (
            <>
              <Grid size={{ xs: 6, md: 4 }}>
                <TextField name="startsOn" label="From (optional)" type="date" size="small" fullWidth defaultValue={campaign?.startsOn ?? ''} disabled={pending} slotProps={{ inputLabel: { shrink: true } }} />
              </Grid>
              <Grid size={{ xs: 6, md: 4 }}>
                <TextField name="endsOn" label="Until (optional)" type="date" size="small" fullWidth defaultValue={campaign?.endsOn ?? ''} disabled={pending} slotProps={{ inputLabel: { shrink: true } }} />
              </Grid>
            </>
          )}
          <Grid size={{ xs: 12, md: 5 }}>
            <TextField select name="freq_kind" label="One member gets it" size="small" fullWidth value={frequency} onChange={event => setFrequency(event.target.value as CampaignRow['frequency']['kind'])} disabled={pending}>
              {options.frequencies.map(value => (
                <MenuItem key={value} value={value}>
                  {FREQUENCY_LABEL[value] ?? value}
                </MenuItem>
              ))}
            </TextField>
          </Grid>
          {frequency === 'cooldown' && (
            <Grid size={{ xs: 6, md: 3 }}>
              <TextField name="freq_days" label="After (days)" type="number" size="small" fullWidth defaultValue={campaign?.frequency.days ?? 14} disabled={pending} />
            </Grid>
          )}
          <Grid size={12}>
            <TextField name="note" label="Why (for the log)" size="small" fullWidth disabled={pending} />
          </Grid>
        </Grid>
      </Section>

      <Said state={saved} />
      <Stack direction="row" spacing={2} sx={{ alignItems: 'center', flexWrap: 'wrap', gap: 1 }}>
        <OnOff name="enabled" checked={enabled} onChange={setEnabled} disabled={pending} label="On" />
        <Button type="submit" data-intent="save" variant="contained" loading={saving} disabled={counting}>
          {campaign ? 'Save campaign' : 'Create campaign'}
        </Button>
      </Stack>
    </Stack>
  );
}

/** Send the saved campaign to one member now — your own account, to see it on your phone. */
export function TestCampaignForm({ id }: { id: string }) {
  const [state, action, pending] = useActionState<TestState, FormData>(testCampaign, {});
  return (
    <Stack component="form" action={action} spacing={1.5}>
      <input type="hidden" name="id" value={id} />
      <Stack direction={{ xs: 'column', sm: 'row' }} spacing={1.5}>
        <TextField name="userId" label="Member id (usr_…)" size="small" fullWidth disabled={pending} />
        <Button type="submit" variant="outlined" loading={pending} sx={{ flexShrink: 0 }}>
          Send test
        </Button>
      </Stack>
      <Said state={state} />
    </Stack>
  );
}

export function CampaignSwitch({ campaign }: { campaign: CampaignRow }) {
  const [toggleState, toggleAction, togglePending] = useActionState<CampaignActionState, FormData>(toggleCampaign, {});
  const [deleteState, deleteAction, deletePending] = useActionState<CampaignActionState, FormData>(deleteCampaign, {});
  return (
    <Stack spacing={1.5}>
      <Said state={toggleState} />
      <Said state={deleteState} />
      <Stack component="form" action={toggleAction}>
        <input type="hidden" name="campaign" value={JSON.stringify(campaign)} />
        <Button type="submit" variant="outlined" color={campaign.enabled ? 'warning' : 'success'} loading={togglePending}>
          {campaign.enabled ? 'Turn off' : 'Turn on'}
        </Button>
      </Stack>
      <Stack component="form" action={deleteAction} direction="row" spacing={1} sx={{ alignItems: 'center' }}>
        <input type="hidden" name="id" value={campaign.id} />
        <TextField name="confirm" label="Type delete" size="small" disabled={deletePending} sx={{ flex: 1 }} />
        <Button type="submit" color="error" variant="outlined" loading={deletePending}>
          Delete
        </Button>
      </Stack>
    </Stack>
  );
}
