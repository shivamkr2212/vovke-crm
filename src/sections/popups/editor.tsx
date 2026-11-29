'use client';

import { startTransition, useActionState, useMemo, useState, type FormEvent, type ReactNode } from 'react';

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

import { instantFromLocalInput } from '@/src/lib/format';
import type { MediaAsset, PopupOptions, PopupRow } from '@/src/lib/types';

import { savePopup, type PopupActionState } from './actions';
import { bodyOf, draftOf, type Draft, type LinkKind } from './draft';
import { PopupImagePicker } from './image-picker';
import { ACCENT_LABEL, ASPECT_LABEL, FREQUENCY_LABEL, LAYOUT_LABEL, WEEKDAYS } from './labels';
import { PopupPreview } from './preview';

function Section({ step, title, hint, children }: { step: number; title: string; hint?: ReactNode; children: ReactNode }) {
  return (
    <Stack spacing={1.5}>
      <Box>
        <Typography variant="subtitle1">
          {step} · {title}
        </Typography>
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

function Toggle({ label, checked, onChange, disabled }: { label: ReactNode; checked: boolean; onChange: (next: boolean) => void; disabled?: boolean }) {
  return (
    <FormControlLabel control={<Switch checked={checked} onChange={event => onChange(event.target.checked)} disabled={disabled} />} label={label} />
  );
}

const HOURS = Array.from({ length: 24 }, (_, hour) => hour);
const hh = (hour: number) => `${String(hour % 24).padStart(2, '0')}:00`;

/**
 * The pop-up builder (RULES M14): what it looks like, where a tap goes, when
 * it runs, who it is for, and how often one member sees it — with the phone
 * beside it drawing the draft as it is typed.
 *
 * Submitted by hand rather than through `<form action>`: React resets a
 * form after its action runs, and a save the API refused would otherwise
 * empty every box. The whole draft goes as one JSON field.
 */
export function PopupEditor({
  popup,
  options,
  library,
  zone,
  local,
}: {
  popup?: PopupRow;
  options: PopupOptions;
  library: MediaAsset[];
  zone: string;
  /** The saved dates as `datetime-local` values on the panel's clock, worked out on the server. */
  local: { startsLocal: string; endsLocal: string };
}) {
  const [state, action, saving] = useActionState<PopupActionState, FormData>(savePopup, {});
  const [draft, setDraft] = useState<Draft>(() => draftOf(popup, local));
  const set = <K extends keyof Draft>(key: K, value: Draft[K]) => setDraft(current => ({ ...current, [key]: value }));
  const setBehaviour = (key: keyof Draft['behaviour'], value: string | number) =>
    setDraft(current => ({ ...current, behaviour: { ...current.behaviour, [key]: value } }));
  const fields = state.fields ?? {};
  const err = (key: string) => fields[key];

  const preview = useMemo(
    () => ({
      layout: draft.layout,
      imageUrl: draft.imageUrl,
      aspect: draft.aspect,
      title: draft.title || null,
      message: draft.message || null,
      ctaLabel: draft.ctaLabel || null,
      dismissLabel: draft.layout === 'card' ? draft.dismissLabel || null : null,
      accent: draft.accent,
      emoji: draft.emoji || null,
      sponsor: { on: draft.sponsorOn, name: draft.sponsorName || null },
      couponCode: draft.couponCode || null,
      display: { closeAfterSeconds: draft.closeAfterSeconds, allowNeverAgain: draft.allowNeverAgain },
    }),
    [draft],
  );

  const onSubmit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const form = new FormData();
    if (popup) form.set('id', popup.id);
    form.set('payload', JSON.stringify(bodyOf(draft, value => instantFromLocalInput(value, zone))));
    startTransition(() => action(form));
  };

  const card = draft.layout === 'card';
  const variables = options.variables.map(name => `{${name}}`).join(', ');

  return (
    <Grid container spacing={4} component="form" onSubmit={onSubmit}>
      <Grid size={{ xs: 12, lg: 8 }}>
        <Stack spacing={3}>
          <Section step={1} title="Name">
            <Grid container spacing={2}>
              <Grid size={{ xs: 12, md: 8 }}>
                <TextField
                  label="Name (only the team sees it)"
                  size="small"
                  fullWidth
                  required
                  value={draft.name}
                  onChange={event => set('name', event.target.value)}
                  error={Boolean(err('name'))}
                  helperText={err('name') ?? 'e.g. Diwali sale — home pop-up'}
                  slotProps={{ htmlInput: { maxLength: 80 } }}
                />
              </Grid>
              <Grid size={{ xs: 12, md: 4 }}>
                <Toggle label={draft.enabled ? 'On — runs on its dates' : 'Off — a draft'} checked={draft.enabled} onChange={next => set('enabled', next)} />
              </Grid>
            </Grid>
          </Section>

          <Divider />

          <Section step={2} title="What it looks like" hint={`Words can use ${variables}; [text in brackets] is left out when a value inside is empty.`}>
            <Grid container spacing={2}>
              <Grid size={{ xs: 12, md: 7 }}>
                <TextField select label="Layout" size="small" fullWidth value={draft.layout} onChange={event => set('layout', event.target.value as Draft['layout'])}>
                  {options.layouts.map(layout => (
                    <MenuItem key={layout} value={layout}>
                      {LAYOUT_LABEL[layout] ?? layout}
                    </MenuItem>
                  ))}
                </TextField>
              </Grid>
              <Grid size={{ xs: 12, md: 5 }}>
                <TextField
                  select
                  label="Picture shape"
                  size="small"
                  fullWidth
                  value={draft.aspect}
                  onChange={event => set('aspect', event.target.value)}
                  disabled={draft.layout === 'fullscreen'}
                  helperText={draft.layout === 'fullscreen' ? 'Full screen fills the phone; make it 1080×1920.' : undefined}
                >
                  {options.aspects.map(aspect => (
                    <MenuItem key={aspect} value={aspect}>
                      {ASPECT_LABEL[aspect] ?? aspect}
                    </MenuItem>
                  ))}
                </TextField>
              </Grid>
            </Grid>

            <Typography variant="body2" sx={{ fontWeight: 600 }}>
              Picture {card ? '(optional — an emoji header is drawn without one)' : ''}
            </Typography>
            <PopupImagePicker
              value={draft.imageUrl}
              onChange={url => set('imageUrl', url)}
              library={library}
              storageConfigured={options.storageConfigured}
              error={err('imageUrl')}
            />

            <Grid container spacing={2}>
              <Grid size={{ xs: 12, md: 6 }}>
                <TextField
                  label={card ? 'Title' : 'Title (read aloud to screen readers)'}
                  size="small"
                  fullWidth
                  required={card}
                  value={draft.title}
                  onChange={event => set('title', event.target.value)}
                  error={Boolean(err('title'))}
                  helperText={err('title')}
                  slotProps={{ htmlInput: { maxLength: 80 } }}
                />
              </Grid>
              <Grid size={{ xs: 12, md: 6 }}>
                <TextField
                  label="Button words (empty: the picture is the button)"
                  size="small"
                  fullWidth
                  value={draft.ctaLabel}
                  onChange={event => set('ctaLabel', event.target.value)}
                  error={Boolean(err('ctaLabel'))}
                  helperText={err('ctaLabel')}
                  slotProps={{ htmlInput: { maxLength: 28 } }}
                />
              </Grid>
              <Grid size={12}>
                <TextField
                  label={card ? 'Message' : 'Message (read aloud to screen readers)'}
                  size="small"
                  fullWidth
                  multiline
                  minRows={2}
                  value={draft.message}
                  onChange={event => set('message', event.target.value)}
                  error={Boolean(err('message'))}
                  helperText={err('message')}
                  slotProps={{ htmlInput: { maxLength: 300 } }}
                />
              </Grid>
              <Grid size={{ xs: 6, md: 3 }}>
                <TextField select label="Colour" size="small" fullWidth value={draft.accent} onChange={event => set('accent', event.target.value)}>
                  {options.accents.map(accent => (
                    <MenuItem key={accent} value={accent}>
                      {ACCENT_LABEL[accent] ?? accent}
                    </MenuItem>
                  ))}
                </TextField>
              </Grid>
              {card && (
                <>
                  <Grid size={{ xs: 6, md: 3 }}>
                    <TextField
                      label="Emoji (no picture)"
                      size="small"
                      fullWidth
                      value={draft.emoji}
                      onChange={event => set('emoji', event.target.value)}
                      disabled={Boolean(draft.imageUrl)}
                      slotProps={{ htmlInput: { maxLength: 8 } }}
                    />
                  </Grid>
                  <Grid size={{ xs: 12, md: 6 }}>
                    <TextField
                      label="Second button (closes it)"
                      placeholder="Not now"
                      size="small"
                      fullWidth
                      value={draft.dismissLabel}
                      onChange={event => set('dismissLabel', event.target.value)}
                      slotProps={{ htmlInput: { maxLength: 28 } }}
                    />
                  </Grid>
                </>
              )}
              <Grid size={{ xs: 12, md: 6 }}>
                <Toggle label="A paid ad — marked “Sponsored”" checked={draft.sponsorOn} onChange={next => set('sponsorOn', next)} />
              </Grid>
              {draft.sponsorOn && (
                <Grid size={{ xs: 12, md: 6 }}>
                  <TextField
                    label="Advertiser (shown as Sponsored · name)"
                    size="small"
                    fullWidth
                    value={draft.sponsorName}
                    onChange={event => set('sponsorName', event.target.value)}
                    slotProps={{ htmlInput: { maxLength: 40 } }}
                  />
                </Grid>
              )}
            </Grid>
          </Section>

          <Divider />

          <Section step={3} title="Where a tap goes" hint="The picture and the button both go here. A web address opens in the phone's browser.">
            <Grid container spacing={2}>
              <Grid size={{ xs: 12, md: 4 }}>
                <TextField select label="Tap opens" size="small" fullWidth value={draft.linkKind} onChange={event => set('linkKind', event.target.value as LinkKind)}>
                  <MenuItem value="none">Nothing — a tap only closes it</MenuItem>
                  <MenuItem value="screen">A screen in the app</MenuItem>
                  <MenuItem value="product">One product</MenuItem>
                  <MenuItem value="web">A web page</MenuItem>
                </TextField>
              </Grid>
              <Grid size={{ xs: 12, md: 8 }}>
                {draft.linkKind === 'screen' && (
                  <TextField select label="Screen" size="small" fullWidth value={draft.linkScreen} onChange={event => set('linkScreen', event.target.value)} error={Boolean(err('link'))} helperText={err('link')}>
                    {options.links.map(link => (
                      <MenuItem key={link} value={link}>
                        {link}
                      </MenuItem>
                    ))}
                  </TextField>
                )}
                {draft.linkKind === 'product' && (
                  <TextField
                    label="Product id (from the Catalogue)"
                    placeholder="bottle-750"
                    size="small"
                    fullWidth
                    value={draft.linkProduct}
                    onChange={event => set('linkProduct', event.target.value)}
                    error={Boolean(err('link'))}
                    helperText={err('link')}
                  />
                )}
                {draft.linkKind === 'web' && (
                  <TextField
                    label="Web address (https://…)"
                    size="small"
                    fullWidth
                    value={draft.linkWeb}
                    onChange={event => set('linkWeb', event.target.value)}
                    error={Boolean(err('link'))}
                    helperText={err('link') ?? 'Only https. Add your own ?utm_ tags to read the clicks on the advertiser’s side too.'}
                  />
                )}
              </Grid>
              <Grid size={{ xs: 12, md: 6 }}>
                <TextField
                  select
                  label="Coupon (shown, tap to copy)"
                  size="small"
                  fullWidth
                  value={draft.couponCode}
                  onChange={event => set('couponCode', event.target.value)}
                  error={Boolean(err('couponCode'))}
                  helperText={err('couponCode') ?? 'Write {coupon} in the words to put the code there too.'}
                >
                  <MenuItem value="">— none —</MenuItem>
                  {draft.couponCode && !options.coupons.some(coupon => coupon.code === draft.couponCode) && (
                    <MenuItem value={draft.couponCode}>{draft.couponCode} (no longer live)</MenuItem>
                  )}
                  {options.coupons.map(coupon => (
                    <MenuItem key={coupon.code} value={coupon.code}>
                      {coupon.code} — {coupon.title}
                    </MenuItem>
                  ))}
                </TextField>
              </Grid>
            </Grid>
          </Section>

          <Divider />

          <Section step={4} title="When it runs" hint={`Dates on the panel's clock (${zone}); days and hours on each member's own clock.`}>
            <Grid container spacing={2}>
              <Grid size={{ xs: 12, md: 6 }}>
                <TextField
                  label="From (empty: now)"
                  type="datetime-local"
                  size="small"
                  fullWidth
                  value={draft.startsLocal}
                  onChange={event => set('startsLocal', event.target.value)}
                  slotProps={{ inputLabel: { shrink: true } }}
                />
              </Grid>
              <Grid size={{ xs: 12, md: 6 }}>
                <TextField
                  label="Until (empty: no end)"
                  type="datetime-local"
                  size="small"
                  fullWidth
                  value={draft.endsLocal}
                  onChange={event => set('endsLocal', event.target.value)}
                  error={Boolean(err('endsAt'))}
                  helperText={err('endsAt')}
                  slotProps={{ inputLabel: { shrink: true } }}
                />
              </Grid>
              <Grid size={12}>
                <Stack direction="row" sx={{ flexWrap: 'wrap', gap: 0.75, alignItems: 'center' }}>
                  <Typography variant="body2" sx={{ mr: 1 }}>
                    Days
                  </Typography>
                  {WEEKDAYS.map((label, day) => {
                    const on = draft.weekdays.length === 0 || draft.weekdays.includes(day);
                    return (
                      <Chip
                        key={label}
                        label={label}
                        color={on ? 'primary' : 'default'}
                        variant={on ? 'filled' : 'outlined'}
                        onClick={() => {
                          const current = draft.weekdays.length === 0 ? [0, 1, 2, 3, 4, 5, 6] : draft.weekdays;
                          const next = current.includes(day) ? current.filter(d => d !== day) : [...current, day];
                          set('weekdays', next.length === 0 || next.length === 7 ? [] : next);
                        }}
                      />
                    );
                  })}
                  <Typography variant="caption" sx={{ color: 'text.secondary', ml: 1 }}>
                    {draft.weekdays.length === 0 ? 'every day' : `${draft.weekdays.length} of 7`}
                  </Typography>
                </Stack>
              </Grid>
              <Grid size={{ xs: 12, md: 4 }}>
                <Toggle label="All day" checked={draft.allDay} onChange={next => set('allDay', next)} />
              </Grid>
              {!draft.allDay && (
                <>
                  <Grid size={{ xs: 6, md: 4 }}>
                    <TextField select label="From hour" size="small" fullWidth value={draft.hourFrom} onChange={event => set('hourFrom', Number(event.target.value))}>
                      {HOURS.map(hour => (
                        <MenuItem key={hour} value={hour}>
                          {hh(hour)}
                        </MenuItem>
                      ))}
                    </TextField>
                  </Grid>
                  <Grid size={{ xs: 6, md: 4 }}>
                    <TextField select label="Until hour" size="small" fullWidth value={draft.hourTo} onChange={event => set('hourTo', Number(event.target.value))} helperText="May run past midnight (22 → 02)">
                      {[...HOURS.slice(1), 24].map(hour => (
                        <MenuItem key={hour} value={hour}>
                          {hour === 24 ? '24:00' : hh(hour)}
                        </MenuItem>
                      ))}
                    </TextField>
                  </Grid>
                </>
              )}
            </Grid>
          </Section>

          <Divider />

          <Section step={5} title="Who sees it" hint="Every rule you fill in must hold. Empty is everybody.">
            <Grid container spacing={2}>
              <Grid size={{ xs: 12, md: 5 }}>
                <TextField select label="Members" size="small" fullWidth value={draft.who} onChange={event => set('who', event.target.value as Draft['who'])}>
                  <MenuItem value="everyone">Everyone</MenuItem>
                  <MenuItem value="new">New — joined within …</MenuItem>
                  <MenuItem value="existing">Existing — members for at least …</MenuItem>
                </TextField>
              </Grid>
              {draft.who !== 'everyone' && (
                <Grid size={{ xs: 6, md: 3 }}>
                  <TextField label="Days" type="number" size="small" fullWidth value={draft.joinedDays} onChange={event => set('joinedDays', event.target.value)} />
                </Grid>
              )}
              <Grid size={{ xs: 6, md: 4 }}>
                <TextField select label="Phone" size="small" fullWidth value={draft.platform} onChange={event => set('platform', event.target.value)}>
                  <MenuItem value="">Any phone</MenuItem>
                  <MenuItem value="android">Android</MenuItem>
                  <MenuItem value="ios">iPhone</MenuItem>
                </TextField>
              </Grid>
              <Grid size={{ xs: 6, md: 3 }}>
                <TextField label="App from version" placeholder="1.4" size="small" fullWidth value={draft.minVersion} onChange={event => set('minVersion', event.target.value)} error={Boolean(err('audience.minVersion'))} helperText={err('audience.minVersion')} />
              </Grid>
              <Grid size={{ xs: 6, md: 3 }}>
                <TextField label="…up to version" size="small" fullWidth value={draft.maxVersion} onChange={event => set('maxVersion', event.target.value)} error={Boolean(err('audience.maxVersion'))} helperText={err('audience.maxVersion')} />
              </Grid>
              <Grid size={{ xs: 6, md: 3 }}>
                <TextField select label="Trust tier" size="small" fullWidth value={draft.tier} onChange={event => set('tier', event.target.value)}>
                  <MenuItem value="">Any</MenuItem>
                  {['trusted', 'normal', 'watch', 'restricted', 'banned'].map(tier => (
                    <MenuItem key={tier} value={tier}>
                      {tier}
                    </MenuItem>
                  ))}
                </TextField>
              </Grid>
              <Grid size={{ xs: 6, md: 3 }}>
                <Toggle label="Testers only" checked={draft.testersOnly} onChange={next => set('testersOnly', next)} />
              </Grid>
            </Grid>

            <Typography variant="caption" sx={{ color: 'text.secondary' }}>
              And what they do in the app — read from the activity trail, so members with usage analytics off never match a rule here.
            </Typography>
            <Grid container spacing={2}>
              <Grid size={{ xs: 6, md: 2 }}>
                <TextField label="Over (days)" type="number" size="small" fullWidth value={draft.behaviour.days ?? 14} onChange={event => setBehaviour('days', Number(event.target.value) || 14)} slotProps={{ htmlInput: { min: 1, max: 90 } }} />
              </Grid>
              <Grid size={{ xs: 6, md: 4 }}>
                <TextField select label="Spends MOST time in" size="small" fullWidth value={draft.behaviour.topArea ?? ''} onChange={event => setBehaviour('topArea', event.target.value)}>
                  <MenuItem value="">— any —</MenuItem>
                  {options.areas.map(area => (
                    <MenuItem key={area.key} value={area.key}>
                      {area.label}
                    </MenuItem>
                  ))}
                </TextField>
              </Grid>
              <Grid size={{ xs: 12, md: 6 }}>
                <TextField select label="Used this area" size="small" fullWidth value={draft.behaviour.area ?? ''} onChange={event => setBehaviour('area', event.target.value)}>
                  <MenuItem value="">— any —</MenuItem>
                  {options.areas.map(area => (
                    <MenuItem key={area.key} value={area.key}>
                      {area.label}
                    </MenuItem>
                  ))}
                </TextField>
              </Grid>
              <Grid size={{ xs: 12, md: 4 }}>
                <TextField label="Opened this screen (e.g. Cart)" size="small" fullWidth value={draft.behaviour.screen ?? ''} onChange={event => setBehaviour('screen', event.target.value)} />
              </Grid>
              <Grid size={{ xs: 6, md: 4 }}>
                <TextField label="Did (event)" placeholder="add_to_cart" size="small" fullWidth value={draft.behaviour.did ?? ''} onChange={event => setBehaviour('did', event.target.value)} />
              </Grid>
              <Grid size={{ xs: 6, md: 4 }}>
                <TextField label="But never did (event)" placeholder="order_placed" size="small" fullWidth value={draft.behaviour.didNot ?? ''} onChange={event => setBehaviour('didNot', event.target.value)} />
              </Grid>
            </Grid>
          </Section>

          <Divider />

          <Section step={6} title="How often, and how it behaves" hint="The rules over every pop-up — the gap between two windows, the carousel — are on the list page.">
            <Grid container spacing={2}>
              <Grid size={{ xs: 12, md: 5 }}>
                <TextField select label="One member sees it" size="small" fullWidth value={draft.frequencyKind} onChange={event => set('frequencyKind', event.target.value as Draft['frequencyKind'])}>
                  {options.frequencies.map(kind => (
                    <MenuItem key={kind} value={kind}>
                      {FREQUENCY_LABEL[kind] ?? kind}
                    </MenuItem>
                  ))}
                </TextField>
              </Grid>
              {draft.frequencyKind === 'cooldown' && (
                <Grid size={{ xs: 6, md: 3 }}>
                  <TextField label="Hours" type="number" size="small" fullWidth value={draft.frequencyHours} onChange={event => set('frequencyHours', event.target.value)} error={Boolean(err('frequency.hours'))} helperText={err('frequency.hours')} />
                </Grid>
              )}
              <Grid size={{ xs: 6, md: 4 }}>
                <TextField label="At most (times, ever)" type="number" size="small" fullWidth value={draft.maxViews} onChange={event => set('maxViews', event.target.value)} helperText="Empty: no limit" />
              </Grid>
              <Grid size={{ xs: 12, md: 6 }}>
                <Toggle label="Stop once they have tapped it" checked={draft.stopAfterTap} onChange={next => set('stopAfterTap', next)} />
              </Grid>
              <Grid size={{ xs: 12, md: 6 }}>
                <Toggle label="Offer “Don’t show this again”" checked={draft.allowNeverAgain} onChange={next => set('allowNeverAgain', next)} />
              </Grid>
              <Grid size={{ xs: 6, md: 3 }}>
                <TextField select label="Opens after" size="small" fullWidth value={draft.delaySeconds} onChange={event => set('delaySeconds', Number(event.target.value))}>
                  {[0, 1, 2, 3, 5, 8, 10].map(seconds => (
                    <MenuItem key={seconds} value={seconds}>
                      {seconds === 0 ? 'at once' : `${seconds} s on Home`}
                    </MenuItem>
                  ))}
                </TextField>
              </Grid>
              <Grid size={{ xs: 6, md: 3 }}>
                <TextField select label="Close button after" size="small" fullWidth value={draft.closeAfterSeconds} onChange={event => set('closeAfterSeconds', Number(event.target.value))}>
                  {[0, 1, 2, 3, 4, 5].map(seconds => (
                    <MenuItem key={seconds} value={seconds}>
                      {seconds === 0 ? 'at once' : `${seconds} s`}
                    </MenuItem>
                  ))}
                </TextField>
              </Grid>
              <Grid size={{ xs: 12, md: 6 }}>
                <Toggle label="A tap outside closes it" checked={draft.backdropCloses} onChange={next => set('backdropCloses', next)} />
              </Grid>
              <Grid size={{ xs: 12, md: 6 }}>
                <TextField
                  label="Stop after this many views in all (a sold ad's budget)"
                  type="number"
                  size="small"
                  fullWidth
                  value={draft.maxImpressions}
                  onChange={event => set('maxImpressions', event.target.value)}
                  helperText="Empty: no limit. Every member's view counts."
                />
              </Grid>
              <Grid size={{ xs: 12, md: 6 }}>
                <TextField label="Why (for the log)" size="small" fullWidth value={draft.note} onChange={event => set('note', event.target.value)} />
              </Grid>
            </Grid>
          </Section>

          {(state.error || state.ok) && (
            <Alert severity={state.error ? 'error' : 'success'} variant="outlined">
              {state.error ?? state.ok}
            </Alert>
          )}
          <Stack direction="row" spacing={2} sx={{ alignItems: 'center' }}>
            <Button type="submit" variant="contained" loading={saving}>
              {popup ? 'Save pop-up' : 'Create pop-up'}
            </Button>
            <Typography variant="caption" sx={{ color: 'text.secondary' }}>
              {draft.enabled ? 'It goes live on its dates as soon as it is saved.' : 'Saved as a draft — switch it on when it is ready.'}
            </Typography>
          </Stack>
        </Stack>
      </Grid>

      <Grid size={{ xs: 12, lg: 4 }}>
        <Box sx={{ position: { lg: 'sticky' }, top: { lg: 88 } }}>
          <Stack spacing={1.5}>
            <Typography variant="subtitle2" sx={{ textAlign: 'center' }}>
              How it looks
            </Typography>
            <PopupPreview popup={preview} />
            <Typography variant="caption" sx={{ color: 'text.secondary', textAlign: 'center' }}>
              {'{firstName}'} reads as Asha here. Send it to your own phone from its page to see the real thing.
            </Typography>
          </Stack>
        </Box>
      </Grid>
    </Grid>
  );
}
