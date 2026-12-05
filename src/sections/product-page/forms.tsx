'use client';

import { useActionState, useState } from 'react';

import Alert from '@mui/material/Alert';
import Box from '@mui/material/Box';
import Button from '@mui/material/Button';
import Checkbox from '@mui/material/Checkbox';
import Chip from '@mui/material/Chip';
import FormControlLabel from '@mui/material/FormControlLabel';
import FormGroup from '@mui/material/FormGroup';
import Grid from '@mui/material/Grid';
import IconButton from '@mui/material/IconButton';
import MenuItem from '@mui/material/MenuItem';
import Stack from '@mui/material/Stack';
import Switch from '@mui/material/Switch';
import TextField from '@mui/material/TextField';
import Tooltip from '@mui/material/Tooltip';
import Typography from '@mui/material/Typography';

import { Iconify } from '@/src/components/iconify/iconify';
import { DialogButton, DialogIconButton } from '@/src/components/ui/dialog-button';
import type { ProductBanner } from '@/src/lib/types';

import { moveRow } from '../app-home/blocks';

import {
  deleteBanner,
  resetProductPageLayout,
  saveBanner,
  saveDeliverySettings,
  saveProductPageFigures,
  saveProductPageLayout,
  saveShopAds,
  setBannerEnabled,
  type ProductPageActionState,
} from './actions';
import {
  AD_PLACEMENTS,
  BANNER_SCREENS,
  PART_TITLE_MAX,
  PRODUCT_FIGURES,
  bannerLinkProblem,
  partOf,
  zonesToText,
  type DeliveryZone,
  type PartRow,
} from './parts';

function Said({ state }: { state: ProductPageActionState }) {
  return (
    <>
      {state.ok && (
        <Alert severity="success" variant="outlined">
          {state.ok}
        </Alert>
      )}
      {state.error && (
        <Alert severity="error" variant="outlined">
          {state.error}
        </Alert>
      )}
    </>
  );
}

/** What always sits at the top of a product page, whatever the layout says. */
const FIXED_TOP = ['Photos (swipe, tap for full screen)', 'Name, stars, price, % off', 'Colour and size'];

function PhonePreview({ rows, shippedTitles }: { rows: PartRow[]; shippedTitles: Record<string, string | null> }) {
  const shown = rows.filter(row => row.enabled || partOf(row.id).fixed);
  return (
    <Box sx={{ position: { lg: 'sticky' }, top: { lg: 88 } }}>
      <Typography variant="overline" sx={{ color: 'text.secondary' }}>
        On the phone, top to bottom
      </Typography>
      <Box
        sx={{
          mt: 1,
          mx: 'auto',
          maxWidth: 300,
          p: 1.5,
          borderRadius: 4,
          border: 6,
          borderColor: 'grey.800',
          bgcolor: 'background.neutral',
        }}
      >
        <Stack spacing={0.75}>
          {FIXED_TOP.map(line => (
            <Box key={line} sx={{ px: 1.25, py: 0.75, borderRadius: 1, border: 1, borderStyle: 'dashed', borderColor: 'divider' }}>
              <Typography variant="caption" sx={{ color: 'text.disabled' }}>
                {line}
              </Typography>
            </Box>
          ))}
          {shown.map(row => {
            const part = partOf(row.id);
            const heading = part.titled ? row.title?.trim() || shippedTitles[row.id] || part.label : null;
            const banner = row.id === 'offers' || row.id === 'promotions' || row.id === 'ads';
            return (
              <Box
                key={row.id}
                sx={{
                  px: 1.25,
                  py: banner ? 1.5 : 1,
                  borderRadius: 1,
                  bgcolor: banner ? 'primary.lighter' : 'background.paper',
                  boxShadow: banner ? 0 : 1,
                }}
              >
                <Typography variant="subtitle2" noWrap>
                  {heading ?? part.label}
                </Typography>
                {heading && heading !== part.label && (
                  <Typography variant="caption" sx={{ color: 'text.secondary' }} noWrap>
                    {part.label}
                  </Typography>
                )}
              </Box>
            );
          })}
          <Box sx={{ px: 1.25, py: 0.75, borderRadius: 1, border: 1, borderStyle: 'dashed', borderColor: 'divider' }}>
            <Typography variant="caption" sx={{ color: 'text.disabled' }}>
              You Pay · Redeem Now (fixed bar)
            </Typography>
          </Box>
        </Stack>
      </Box>
    </Box>
  );
}

/**
 * The product page's parts as a list to arrange: up and down to move one,
 * the switch to take it off, and a heading for the shelves. Nothing is
 * sent until Save, and Save sends the whole list. The details can only be
 * moved.
 */
export function ProductPageLayoutForm({
  rows: initial,
  shippedTitles,
  isDefault,
}: {
  rows: PartRow[];
  shippedTitles: Record<string, string | null>;
  isDefault: boolean;
}) {
  const [rows, setRows] = useState(initial);
  const [saved, save, saving] = useActionState<ProductPageActionState, FormData>(saveProductPageLayout, {});
  const [reset, putBack, resetting] = useActionState<ProductPageActionState>(resetProductPageLayout, {});
  const busy = saving || resetting;

  const update = (index: number, change: Partial<PartRow>) =>
    setRows(current => current.map((row, at) => (at === index ? { ...row, ...change } : row)));
  const move = (index: number, delta: -1 | 1) => () => setRows(current => moveRow(current, index, delta));
  const changed = JSON.stringify(rows) !== JSON.stringify(initial);
  const on = rows.filter(row => row.enabled).length;

  return (
    <Stack spacing={2}>
      <Said state={saved} />
      <Said state={reset} />

      <Grid container spacing={3}>
        <Grid size={{ xs: 12, lg: 8 }}>
          <Stack spacing={1}>
            {rows.map((row, index) => {
              const part = partOf(row.id);
              const tooLong = (row.title ?? '').trim().length > PART_TITLE_MAX;
              return (
                <Box
                  key={row.id}
                  sx={{ p: 1.5, borderRadius: 1.5, border: 1, borderColor: 'divider', opacity: row.enabled ? 1 : 0.6 }}
                >
                  <Stack direction={{ xs: 'column', md: 'row' }} spacing={2} sx={{ alignItems: { md: 'center' } }}>
                    <Stack direction="row" spacing={0.5} sx={{ alignItems: 'center', flexShrink: 0 }}>
                      <Typography variant="subtitle2" sx={{ width: 24, textAlign: 'right', color: 'text.disabled' }}>
                        {index + 1}
                      </Typography>
                      <Tooltip title="Move up">
                        <span>
                          <IconButton
                            size="small"
                            onClick={move(index, -1)}
                            disabled={busy || index === 0}
                            aria-label={`Move ${part.label} up`}
                          >
                            <Iconify icon="solar:alt-arrow-up-bold" />
                          </IconButton>
                        </span>
                      </Tooltip>
                      <Tooltip title="Move down">
                        <span>
                          <IconButton
                            size="small"
                            onClick={move(index, 1)}
                            disabled={busy || index === rows.length - 1}
                            aria-label={`Move ${part.label} down`}
                          >
                            <Iconify icon="solar:alt-arrow-down-bold" />
                          </IconButton>
                        </span>
                      </Tooltip>
                    </Stack>

                    <Stack spacing={0.25} sx={{ flex: 1, minWidth: 0 }}>
                      <Stack direction="row" spacing={1} sx={{ alignItems: 'center' }}>
                        <Typography variant="subtitle2">{part.label}</Typography>
                        {part.fixed && <Chip size="small" label="Always on" />}
                        {!row.enabled && !part.fixed && <Chip size="small" label="Off" />}
                      </Stack>
                      <Typography variant="caption" sx={{ color: 'text.secondary' }}>
                        {part.shows}
                      </Typography>
                    </Stack>

                    {part.titled && (
                      <TextField
                        size="small"
                        label="Heading in the app"
                        value={row.title ?? ''}
                        placeholder={shippedTitles[row.id] ?? ''}
                        onChange={event => update(index, { title: event.target.value })}
                        disabled={busy}
                        error={tooLong}
                        helperText={
                          tooLong
                            ? `Keep it under ${PART_TITLE_MAX} characters`
                            : row.title?.trim()
                              ? `${row.title.trim().length}/${PART_TITLE_MAX}`
                              : 'Empty = the default heading'
                        }
                        slotProps={{ inputLabel: { shrink: true }, htmlInput: { maxLength: PART_TITLE_MAX + 10 } }}
                        sx={{ width: { xs: '100%', md: 240 }, flexShrink: 0 }}
                      />
                    )}

                    <Switch
                      checked={part.fixed ? true : row.enabled}
                      onChange={event => update(index, { enabled: event.target.checked })}
                      disabled={busy || part.fixed}
                      slotProps={{ input: { 'aria-label': `${part.label} on the product page` } }}
                      sx={{ flexShrink: 0 }}
                    />
                  </Stack>
                </Box>
              );
            })}
          </Stack>
        </Grid>
        <Grid size={{ xs: 12, lg: 4 }}>
          <PhonePreview rows={rows} shippedTitles={shippedTitles} />
        </Grid>
      </Grid>

      <Stack direction="row" spacing={1} sx={{ alignItems: 'center', flexWrap: 'wrap', gap: 1 }}>
        <form action={save}>
          <input type="hidden" name="sections" value={JSON.stringify(rows)} />
          <Button
            type="submit"
            variant="contained"
            loading={saving}
            disabled={busy || !changed}
            startIcon={<Iconify icon="solar:diskette-bold-duotone" />}
          >
            Save layout
          </Button>
        </form>
        <Button color="inherit" disabled={busy || !changed} onClick={() => setRows(initial)}>
          Undo changes
        </Button>
        {!isDefault && (
          <form action={putBack}>
            <Button
              type="submit"
              color="inherit"
              loading={resetting}
              disabled={busy}
              startIcon={<Iconify icon="solar:restart-bold-duotone" />}
            >
              Back to default
            </Button>
          </form>
        )}
        <Typography variant="caption" sx={{ color: 'text.disabled' }}>
          {on} of {rows.length} parts on. A shelf or banner row with nothing in it is left out on its own.
        </Typography>
      </Stack>
    </Stack>
  );
}

/** The numbers the page runs on, and whether review photos wait for the team (D-130). */
export function ProductPageFiguresForm({
  values,
  photosNeedApproval,
}: {
  values: Record<string, number>;
  photosNeedApproval: boolean;
}) {
  const [state, action, pending] = useActionState<ProductPageActionState, FormData>(saveProductPageFigures, {});
  return (
    <Stack component="form" action={action} spacing={2}>
      <Said state={state} />
      <input type="hidden" name="reviewPhotosNeedApproval" value="off" />
      <Grid container spacing={2}>
        {PRODUCT_FIGURES.map(figure => (
          <Grid key={figure.key} size={{ xs: 12, sm: 6, md: 'grow' }}>
            <TextField
              name={figure.key}
              label={figure.label}
              type="number"
              size="small"
              fullWidth
              required
              defaultValue={values[figure.key] ?? ''}
              disabled={pending}
              helperText={`${figure.help} (${figure.min}–${figure.max})`}
              slotProps={{ htmlInput: { min: figure.min, max: figure.max, step: 1 } }}
            />
          </Grid>
        ))}
      </Grid>
      <FormControlLabel
        control={<Switch name="reviewPhotosNeedApproval" defaultChecked={photosNeedApproval} disabled={pending} />}
        label={
          <Stack spacing={0}>
            <Typography variant="body2">Check review photos before they show</Typography>
            <Typography variant="caption" sx={{ color: 'text.secondary' }}>
              On: a new photo waits on the Reviews page (Photos: waiting) until published. Off: it shows at once.
            </Typography>
          </Stack>
        }
      />
      <Box>
        <Button type="submit" variant="contained" loading={pending} startIcon={<Iconify icon="solar:diskette-bold-duotone" />}>
          Save figures
        </Button>
      </Box>
    </Stack>
  );
}

// ─── Banners ───────────────────────────────────────────────────────────────

const TONES = [
  { value: 'brand', label: 'Orange (brand)', swatch: '#EA580C' },
  { value: 'accent', label: 'Blue', swatch: '#2563EB' },
  { value: 'success', label: 'Green', swatch: '#16A34A' },
  { value: 'dark', label: 'Dark', swatch: '#0F172A' },
] as const;

/** The banner as the app draws it — 2.5 wide to 1 tall — so the words and the picture are checked before saving. */
export function BannerPreview({
  banner,
}: {
  banner: Pick<ProductBanner, 'imageUrl' | 'title' | 'subtitle' | 'ctaLabel' | 'couponCode' | 'tone' | 'link'>;
}) {
  const tone = TONES.find(entry => entry.value === banner.tone) ?? TONES[0];
  const image = banner.imageUrl && /^https?:\/\//.test(banner.imageUrl) ? banner.imageUrl : null;
  return (
    <Box
      sx={{
        position: 'relative',
        width: '100%',
        maxWidth: 360,
        aspectRatio: '2.5 / 1',
        borderRadius: 2,
        overflow: 'hidden',
        bgcolor: tone.swatch,
        backgroundImage: image ? `url("${image}")` : 'linear-gradient(135deg, rgba(255,255,255,0.18), rgba(0,0,0,0.22))',
        backgroundSize: 'cover',
        backgroundPosition: 'center',
        color: '#F8FAFC',
        p: image ? 1 : 1.5,
        display: 'flex',
        flexDirection: 'column',
        justifyContent: image ? 'flex-end' : 'center',
        gap: 0.5,
      }}
    >
      {!image && banner.imageUrl && (
        <Typography variant="caption" sx={{ opacity: 0.8 }}>
          Picture “{banner.imageUrl}” — the server turns the name into the address on save
        </Typography>
      )}
      {!image && (
        <>
          <Typography variant="subtitle1" sx={{ fontWeight: 800, lineHeight: 1.2 }} noWrap>
            {banner.title || 'Title'}
          </Typography>
          {banner.subtitle && (
            <Typography variant="caption" sx={{ opacity: 0.85 }} noWrap>
              {banner.subtitle}
            </Typography>
          )}
        </>
      )}
      <Stack direction="row" spacing={1} sx={{ alignItems: 'center' }}>
        {banner.couponCode && (
          <Box
            sx={{
              px: 1,
              py: 0.25,
              border: '1.5px dashed',
              borderColor: image ? '#0F172A' : 'rgba(248,250,252,0.6)',
              borderRadius: 1,
              bgcolor: image ? 'rgba(255,255,255,0.92)' : 'transparent',
              color: image ? '#0F172A' : 'inherit',
              fontSize: 12,
              fontWeight: 800,
              letterSpacing: 1.4,
            }}
          >
            {banner.couponCode.toUpperCase()}
          </Box>
        )}
        {!image && banner.ctaLabel && banner.link && (
          <Box sx={{ px: 1.25, py: 0.25, borderRadius: 5, bgcolor: '#FFFFFF', color: tone.swatch, fontSize: 12, fontWeight: 700 }}>
            {banner.ctaLabel} →
          </Box>
        )}
      </Stack>
    </Box>
  );
}

/**
 * A banner, new or being changed: what it says, its picture, where a tap
 * goes, which product pages it is on, and when.
 */
export function BannerForm({
  banner,
  startsAt = '',
  endsAt = '',
  kind: initialKind = 'offer',
}: {
  banner?: ProductBanner;
  /** `YYYY-MM-DDTHH:mm`, formatted on the server in the panel's zone. */
  startsAt?: string;
  endsAt?: string;
  kind?: 'offer' | 'promotion' | 'ad';
}) {
  const [state, action, pending] = useActionState<ProductPageActionState, FormData>(saveBanner, {});
  // A sponsored product (D-130): a product and the places it shows, no coupon.
  const isAd = (banner?.kind ?? initialKind) === 'ad';
  const [itemId, setItemId] = useState(banner?.itemId ?? '');
  const [draft, setDraft] = useState({
    imageUrl: banner?.imageUrl ?? '',
    title: banner?.title ?? '',
    subtitle: banner?.subtitle ?? '',
    ctaLabel: banner?.ctaLabel ?? '',
    couponCode: banner?.couponCode ?? '',
    tone: banner?.tone ?? 'brand',
    link: banner?.link ?? '',
  });
  const set = (key: keyof typeof draft) => (event: { target: { value: string } }) =>
    setDraft(current => ({ ...current, [key]: event.target.value }));
  const linkProblem = bannerLinkProblem(draft.link);

  return (
    <Stack component="form" action={action} spacing={2} sx={{ pt: 1 }}>
      <Said state={state} />
      {banner && <input type="hidden" name="id" value={banner.id} />}
      <input type="hidden" name="enabled" value="off" />

      {isAd ? (
        <AdPreview
          banner={{ ...draft, imageUrl: draft.imageUrl || null, tone: draft.tone as ProductBanner['tone'] }}
          itemId={itemId}
          item={banner?.item && banner.item.id === itemId.trim().toLowerCase() ? banner.item : null}
        />
      ) : (
        <BannerPreview banner={{ ...draft, imageUrl: draft.imageUrl || null, tone: draft.tone as ProductBanner['tone'] }} />
      )}

      <Grid container spacing={2}>
        {isAd && (
          <>
            <input type="hidden" name="kind" value="ad" />
            <Grid size={12}>
              <TextField
                name="itemId"
                label="Product to advertise"
                size="small"
                fullWidth
                value={itemId}
                onChange={event => setItemId(event.target.value)}
                disabled={pending}
                helperText="The product's ID (slug), e.g. tee. With no picture, the app draws the ad from this product — its photo, name and price as they are now. Not shown while it is off sale or sold out."
              />
            </Grid>
            <Grid size={12}>
              <Typography variant="subtitle2">Where it shows</Typography>
              <FormGroup row>
                {AD_PLACEMENTS.map(place => (
                  <FormControlLabel
                    key={place.value}
                    control={
                      <Checkbox
                        name="placements"
                        value={place.value}
                        defaultChecked={banner ? (banner.placements ?? []).includes(place.value) : true}
                        disabled={pending}
                      />
                    }
                    label={
                      <Stack spacing={0}>
                        <Typography variant="body2">{place.label}</Typography>
                        <Typography variant="caption" sx={{ color: 'text.secondary' }}>
                          {place.help}
                        </Typography>
                      </Stack>
                    }
                    sx={{ mr: 3, alignItems: 'flex-start', '& .MuiCheckbox-root': { pt: 0.25 } }}
                  />
                ))}
              </FormGroup>
            </Grid>
          </>
        )}
        <Grid size={{ xs: 12, sm: isAd ? 12 : 7 }}>
          <TextField
            name="name"
            label="Name (for the team)"
            size="small"
            fullWidth
            required
            defaultValue={banner?.name ?? ''}
            disabled={pending}
            helperText="Diwali sale — shoes"
          />
        </Grid>
        {!isAd && (
          <Grid size={{ xs: 12, sm: 5 }}>
            <TextField
              select
              name="kind"
              label="Row"
              size="small"
              fullWidth
              defaultValue={banner?.kind ?? initialKind}
              disabled={pending}
              helperText="Where it sits on the page"
            >
              <MenuItem value="offer">Offer banners</MenuItem>
              <MenuItem value="promotion">Promotion banners</MenuItem>
            </TextField>
          </Grid>
        )}

        <Grid size={12}>
          <TextField
            name="imageUrl"
            label="Picture (optional)"
            size="small"
            fullWidth
            value={draft.imageUrl}
            onChange={set('imageUrl')}
            disabled={pending}
            helperText={
              isAd
                ? 'Optional — leave empty to draw the ad from the product. Otherwise an image name from Images or an https:// address, 1100 × 500 (2.2 : 1), with the words in it.'
                : 'An image name from Images (e.g. diwali-shoes) or an https:// address. Make it 1200 × 480 (2.5 : 1). With a picture, the picture is the banner — put the words in it.'
            }
          />
        </Grid>
        <Grid size={{ xs: 12, sm: 7 }}>
          <TextField
            name="title"
            label="Title"
            size="small"
            fullWidth
            value={draft.title}
            onChange={set('title')}
            disabled={pending}
            slotProps={{ htmlInput: { maxLength: 60 } }}
            helperText={isAd ? 'Empty = the product’s own name' : 'Drawn on a coloured card when there is no picture'}
          />
        </Grid>
        <Grid size={{ xs: 12, sm: 5 }}>
          <TextField
            select
            name="tone"
            label="Card colour"
            size="small"
            fullWidth
            value={draft.tone}
            onChange={set('tone')}
            disabled={pending}
          >
            {TONES.map(tone => (
              <MenuItem key={tone.value} value={tone.value}>
                <Box component="span" sx={{ display: 'inline-block', width: 12, height: 12, borderRadius: 0.5, bgcolor: tone.swatch, mr: 1 }} />
                {tone.label}
              </MenuItem>
            ))}
          </TextField>
        </Grid>
        <Grid size={12}>
          <TextField
            name="subtitle"
            label="Line under the title"
            size="small"
            fullWidth
            value={draft.subtitle}
            onChange={set('subtitle')}
            disabled={pending}
            slotProps={{ htmlInput: { maxLength: 120 } }}
          />
        </Grid>
        {!isAd && (
          <Grid size={{ xs: 12, sm: 4 }}>
            <TextField
              name="couponCode"
              label="Coupon code"
              size="small"
              fullWidth
              value={draft.couponCode}
              onChange={set('couponCode')}
              disabled={pending}
              slotProps={{ htmlInput: { maxLength: 30 } }}
              helperText="Tap copies it. Make the coupon on Coupons."
            />
          </Grid>
        )}
        <Grid size={{ xs: 12, sm: isAd ? 12 : 8 }}>
          <TextField
            name="link"
            label="Tap opens"
            size="small"
            fullWidth
            value={draft.link}
            onChange={set('link')}
            disabled={pending}
            error={Boolean(linkProblem)}
            helperText={
              linkProblem ??
              (isAd
                ? 'Empty = opens the product. Or a screen, product:…, category:…, department:…, https://…'
                : `Empty = no tap. ${BANNER_SCREENS.join(', ')}; product:tee, category:men-shoes, department:kids; or https://…`)
            }
          />
        </Grid>
        <Grid size={{ xs: 12, sm: 4 }}>
          <TextField
            name="ctaLabel"
            label="Button"
            size="small"
            fullWidth
            value={draft.ctaLabel}
            onChange={set('ctaLabel')}
            disabled={pending}
            slotProps={{ htmlInput: { maxLength: 24 } }}
            helperText={isAd ? 'Empty = “Shop now”' : 'Shop now — needs a link'}
          />
        </Grid>
        <Grid size={{ xs: 6, sm: 4 }}>
          <TextField
            name="priority"
            label="Priority"
            type="number"
            size="small"
            fullWidth
            defaultValue={banner?.priority ?? 0}
            disabled={pending}
            helperText="Bigger shows first"
          />
        </Grid>
        <Grid size={{ xs: 6, sm: 4 }}>
          <FormControlLabel
            control={<Switch name="enabled" defaultChecked={banner?.enabled ?? true} disabled={pending} />}
            label={<Typography variant="body2">On</Typography>}
          />
        </Grid>

        <Grid size={12}>
          <Typography variant="subtitle2">{isAd ? 'Aimed at (optional)' : 'Which product pages'}</Typography>
          <Typography variant="caption" sx={{ color: 'text.secondary' }}>
            {isAd
              ? 'Empty = everywhere it is placed. Otherwise lists and product pages of these departments, shelves or products only; the shop front and searches ignore the aim.'
              : 'Leave all three empty for every product. Otherwise it shows on a product in any of them. Slugs, separated by commas.'}
          </Typography>
        </Grid>
        <Grid size={{ xs: 12, sm: 4 }}>
          <TextField
            name="departments"
            label="Departments"
            size="small"
            fullWidth
            defaultValue={banner?.departments.join(', ') ?? ''}
            disabled={pending}
            helperText="men, women, kids, sports"
          />
        </Grid>
        <Grid size={{ xs: 12, sm: 4 }}>
          <TextField
            name="categories"
            label="Shelves"
            size="small"
            fullWidth
            defaultValue={banner?.categories.join(', ') ?? ''}
            disabled={pending}
            helperText="men-shoes, clothing"
          />
        </Grid>
        <Grid size={{ xs: 12, sm: 4 }}>
          <TextField
            name="items"
            label="Products"
            size="small"
            fullWidth
            defaultValue={banner?.items.join(', ') ?? ''}
            disabled={pending}
            helperText="tee, hoodie"
          />
        </Grid>

        <Grid size={{ xs: 12, sm: 6 }}>
          <TextField
            name="startsAt"
            label="Starts"
            type="datetime-local"
            size="small"
            fullWidth
            defaultValue={startsAt}
            disabled={pending}
            helperText="Empty = now"
            slotProps={{ inputLabel: { shrink: true } }}
          />
        </Grid>
        <Grid size={{ xs: 12, sm: 6 }}>
          <TextField
            name="endsAt"
            label="Ends"
            type="datetime-local"
            size="small"
            fullWidth
            defaultValue={endsAt}
            disabled={pending}
            helperText="Empty = until switched off"
            slotProps={{ inputLabel: { shrink: true } }}
          />
        </Grid>
        <Grid size={12}>
          <TextField name="note" label="Note" size="small" fullWidth disabled={pending} helperText="Audit row" />
        </Grid>
      </Grid>

      <Box>
        <Button
          type="submit"
          variant="contained"
          loading={pending}
          disabled={Boolean(linkProblem)}
          startIcon={<Iconify icon="solar:diskette-bold-duotone" />}
        >
          {isAd ? (banner ? 'Save the ad' : 'Add the ad') : banner ? 'Save the banner' : 'Add the banner'}
        </Button>
      </Box>
    </Stack>
  );
}

export function AddBannerButton({ kind }: { kind: 'offer' | 'promotion' }) {
  return (
    <DialogButton
      label={kind === 'offer' ? 'Add an offer banner' : 'Add a promotion banner'}
      icon="mingcute:add-line"
      variant={kind === 'offer' ? 'contained' : 'outlined'}
      color={kind === 'offer' ? 'primary' : 'inherit'}
      title={kind === 'offer' ? 'New offer banner' : 'New promotion banner'}
      subtitle="Shows on the product pages it is aimed at, in a row that slides on its own."
      maxWidth="md"
    >
      <BannerForm kind={kind} />
    </DialogButton>
  );
}

function BannerOnOff({ banner }: { banner: ProductBanner }) {
  const [state, action, pending] = useActionState<ProductPageActionState, FormData>(setBannerEnabled, {});
  return (
    <form action={action}>
      <input type="hidden" name="id" value={banner.id} />
      <input type="hidden" name="enabled" value={banner.enabled ? 'false' : 'true'} />
      <Tooltip title={state.error ?? (banner.enabled ? 'Switch off' : 'Switch on')}>
        <span>
          <IconButton type="submit" size="small" disabled={pending} color={state.error ? 'error' : 'default'}>
            <Iconify icon={banner.enabled ? 'solar:eye-closed-bold-duotone' : 'solar:eye-bold-duotone'} />
          </IconButton>
        </span>
      </Tooltip>
    </form>
  );
}

function BannerDeleteForm({ banner }: { banner: ProductBanner }) {
  const [state, action, pending] = useActionState<ProductPageActionState, FormData>(deleteBanner, {});
  return (
    <Stack component="form" action={action} spacing={2} sx={{ pt: 1 }}>
      <Said state={state} />
      <input type="hidden" name="id" value={banner.id} />
      <Typography variant="body2" sx={{ color: 'text.secondary' }}>
        “{banner.name}” comes off every product page at once. It was shown {banner.shown} time(s) and tapped {banner.taps}.
        To keep it for later, switch it off instead.
      </Typography>
      <TextField name="note" label="Why (optional)" size="small" fullWidth disabled={pending || Boolean(state.ok)} />
      <Box>
        <Button type="submit" color="error" variant="contained" loading={pending} disabled={Boolean(state.ok)}>
          Delete the banner
        </Button>
      </Box>
    </Stack>
  );
}

export function BannerRowActions({ banner, startsAt, endsAt }: { banner: ProductBanner; startsAt: string; endsAt: string }) {
  return (
    <Stack direction="row" spacing={0.5} sx={{ alignItems: 'center' }}>
      <DialogIconButton icon="solar:pen-bold-duotone" tooltip="Edit" title={`Edit “${banner.name}”`} maxWidth="md">
        <BannerForm banner={banner} startsAt={startsAt} endsAt={endsAt} />
      </DialogIconButton>
      <BannerOnOff banner={banner} />
      <DialogIconButton icon="solar:trash-bin-trash-bold-duotone" tooltip="Delete" color="error" title="Delete this banner?">
        <BannerDeleteForm banner={banner} />
      </DialogIconButton>
    </Stack>
  );
}

// ─── Sponsored products (D-130) ────────────────────────────────────────────

/**
 * An ad as the app draws it, 2.2 wide to 1 tall: the picture where there
 * is one; otherwise the product's photo beside its name and a button.
 */
export function AdPreview({
  banner,
  itemId,
  item,
}: {
  banner: Pick<ProductBanner, 'imageUrl' | 'title' | 'subtitle' | 'ctaLabel' | 'tone' | 'link'>;
  itemId: string;
  item: ProductBanner['item'] | null;
}) {
  const image = banner.imageUrl && /^https?:\/\//.test(banner.imageUrl) ? banner.imageUrl : null;
  const photo = item?.image && /^https?:\/\//.test(item.image) ? item.image : null;
  const slug = itemId.trim();
  if (image || (!slug && banner.title)) {
    return (
      <Box sx={{ position: 'relative', maxWidth: 360 }}>
        <BannerPreview banner={{ ...banner, couponCode: null }} />
        <AdTag />
      </Box>
    );
  }
  return (
    <Box
      sx={{
        display: 'flex',
        width: '100%',
        maxWidth: 360,
        aspectRatio: '2.2 / 1',
        borderRadius: 2,
        overflow: 'hidden',
        border: 1,
        borderColor: 'warning.light',
        bgcolor: 'background.paper',
      }}
    >
      <Box
        sx={{
          height: 1,
          aspectRatio: '1 / 1',
          bgcolor: 'background.neutral',
          backgroundImage: photo ? `url("${photo}")` : undefined,
          backgroundSize: 'cover',
          backgroundPosition: 'center',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          fontSize: 32,
        }}
      >
        {!photo && (item?.emoji ?? '🛍️')}
      </Box>
      <Stack spacing={0.5} sx={{ p: 1.25, minWidth: 0, flex: 1, justifyContent: 'space-between' }}>
        <Stack spacing={0.25}>
          <Typography variant="caption" sx={{ color: 'text.secondary', fontSize: 10 }}>
            Sponsored
          </Typography>
          <Typography variant="subtitle2" noWrap>
            {banner.title || item?.title || (slug ? `Product “${slug}”` : 'Pick a product')}
          </Typography>
          {banner.subtitle && (
            <Typography variant="caption" sx={{ color: 'text.secondary' }} noWrap>
              {banner.subtitle}
            </Typography>
          )}
        </Stack>
        <Stack direction="row" sx={{ justifyContent: 'space-between', alignItems: 'center' }}>
          <Typography variant="caption" sx={{ color: 'text.disabled' }}>
            price as it is now
          </Typography>
          <Box sx={{ px: 1.25, py: 0.25, borderRadius: 5, bgcolor: '#EA580C', color: '#FFFFFF', fontSize: 12, fontWeight: 700 }}>
            {banner.ctaLabel || 'Shop now'} →
          </Box>
        </Stack>
      </Stack>
    </Box>
  );
}

function AdTag() {
  return (
    <Box
      sx={{
        position: 'absolute',
        top: 8,
        left: 8,
        px: 0.75,
        borderRadius: 0.75,
        bgcolor: 'rgba(255,255,255,0.9)',
        color: '#0F172A',
        fontSize: 10,
      }}
    >
      Sponsored
    </Box>
  );
}

export function AddAdButton() {
  return (
    <DialogButton
      label="Add an ad"
      icon="mingcute:add-line"
      variant="contained"
      color="primary"
      title="New sponsored product"
      subtitle="Advertise a product between the shop's rows, in lists and searches, and on other product pages."
      maxWidth="md"
    >
      <BannerForm kind="ad" />
    </DialogButton>
  );
}

/** ⚙ `shopAds`: every ad on or off, the tag, and how often and how many. */
export function ShopAdsForm({
  values,
}: {
  values: { enabled: boolean; label: string; gridEvery: number; perList: number; seconds: number };
}) {
  const [state, action, pending] = useActionState<ProductPageActionState, FormData>(saveShopAds, {});
  return (
    <Stack component="form" action={action} spacing={2}>
      <Said state={state} />
      <input type="hidden" name="enabled" value="off" />
      <FormControlLabel
        control={<Switch name="enabled" defaultChecked={values.enabled} disabled={pending} />}
        label={<Typography variant="body2">Show sponsored products in the app</Typography>}
      />
      <Grid container spacing={2}>
        <Grid size={{ xs: 12, sm: 6, md: 3 }}>
          <TextField
            name="label"
            label="Tag on every ad"
            size="small"
            fullWidth
            required
            defaultValue={values.label}
            disabled={pending}
            slotProps={{ htmlInput: { maxLength: 20 } }}
            helperText="Sponsored, Ad — so nobody mistakes it for a result"
          />
        </Grid>
        <Grid size={{ xs: 12, sm: 6, md: 3 }}>
          <TextField
            name="gridEvery"
            label="Products between ads"
            type="number"
            size="small"
            fullWidth
            required
            defaultValue={values.gridEvery}
            disabled={pending}
            helperText="In lists and searches. Even, 2–40"
            slotProps={{ htmlInput: { min: 2, max: 40, step: 2 } }}
          />
        </Grid>
        <Grid size={{ xs: 12, sm: 6, md: 3 }}>
          <TextField
            name="perList"
            label="Ads per place"
            type="number"
            size="small"
            fullWidth
            required
            defaultValue={values.perList}
            disabled={pending}
            helperText="The most in one row, list or search. 1–10"
            slotProps={{ htmlInput: { min: 1, max: 10, step: 1 } }}
          />
        </Grid>
        <Grid size={{ xs: 12, sm: 6, md: 3 }}>
          <TextField
            name="seconds"
            label="Seconds per ad"
            type="number"
            size="small"
            fullWidth
            required
            defaultValue={values.seconds}
            disabled={pending}
            helperText="Before a row slides on. 0 = only when swiped"
            slotProps={{ htmlInput: { min: 0, max: 30, step: 1 } }}
          />
        </Grid>
      </Grid>
      <Box>
        <Button type="submit" variant="contained" loading={pending} startIcon={<Iconify icon="solar:diskette-bold-duotone" />}>
          Save ad settings
        </Button>
      </Box>
    </Stack>
  );
}

/**
 * "Delivery details" on a product page: who sells it, the line under that
 * and under "No return", and the zones a PIN code is matched against. The
 * shop-wide days and return window stay on the Config page.
 */
export function DeliverySettingsForm({
  values,
}: {
  values: {
    sellerName: string;
    company: string;
    sellerNote: string;
    noReturnNote: string;
    zones: DeliveryZone[];
    daysMin: number;
    daysMax: number;
    returnWindowDays: number;
  };
}) {
  const [state, action, pending] = useActionState<ProductPageActionState, FormData>(saveDeliverySettings, {});
  return (
    <Stack component="form" action={action} spacing={2}>
      <Said state={state} />
      <Grid container spacing={2}>
        <Grid size={{ xs: 12, md: 4 }}>
          <TextField
            name="sellerName"
            label="Sold by"
            size="small"
            fullWidth
            defaultValue={values.sellerName}
            placeholder={values.company}
            disabled={pending}
            slotProps={{ htmlInput: { maxLength: 80 }, inputLabel: { shrink: true } }}
            helperText={`Empty = the company name (${values.company}). A product can name its own seller.`}
          />
        </Grid>
        <Grid size={{ xs: 12, md: 4 }}>
          <TextField
            name="sellerNote"
            label="Line under the seller"
            size="small"
            fullWidth
            defaultValue={values.sellerNote}
            disabled={pending}
            slotProps={{ htmlInput: { maxLength: 120 } }}
            helperText="Packed and shipped by VOKVE. Empty = none"
          />
        </Grid>
        <Grid size={{ xs: 12, md: 4 }}>
          <TextField
            name="noReturnNote"
            label="Line under “No return”"
            size="small"
            fullWidth
            defaultValue={values.noReturnNote}
            disabled={pending}
            slotProps={{ htmlInput: { maxLength: 160 } }}
            helperText="For a product with 0 return days"
          />
        </Grid>
        <Grid size={12}>
          <TextField
            name="deliveryZones"
            label="Delivery zones"
            size="small"
            fullWidth
            multiline
            minRows={3}
            defaultValue={zonesToText(values.zones)}
            placeholder={'Metro cities | 11, 40, 56, 60, 70 | 1-3\nNorth East | 78, 79 | 5-8'}
            disabled={pending}
            slotProps={{ inputLabel: { shrink: true } }}
            helperText={`One a line: name | the PIN codes’ first digits | days. The longest match wins (110001 beats 11). Any other PIN: ${values.daysMin}–${values.daysMax} days (Config → commerce). A product’s own extra days are added on top.`}
          />
        </Grid>
      </Grid>
      <Typography variant="caption" sx={{ color: 'text.secondary' }}>
        Returns: {values.returnWindowDays} days after delivery for every product that does not set its own; 0 on a product
        means “No return”. The warranty and the maker’s details are set on each product.
      </Typography>
      <Box>
        <Button type="submit" variant="contained" loading={pending} startIcon={<Iconify icon="solar:diskette-bold-duotone" />}>
          Save delivery details
        </Button>
      </Box>
    </Stack>
  );
}
