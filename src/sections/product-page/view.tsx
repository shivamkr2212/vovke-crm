import Alert from '@mui/material/Alert';
import Grid from '@mui/material/Grid';
import Stack from '@mui/material/Stack';
import Typography from '@mui/material/Typography';

import { Label } from '@/src/components/label';
import { DataTable, Panel, Stat } from '@/src/components/ui';
import { ADMIN_TIMEZONE, adminGet } from '@/src/lib/api';
import { ago, dateTime, localInputValue, number, percent } from '@/src/lib/format';
import type { AppConfigView, ProductBanner, ProductBanners } from '@/src/lib/types';

import { normaliseRows, rowsOf } from '../app-home/blocks';

import {
  AddAdButton,
  AddBannerButton,
  AdPreview,
  BannerPreview,
  BannerRowActions,
  DeliverySettingsForm,
  ProductPageFiguresForm,
  ProductPageLayoutForm,
  ShopAdsForm,
} from './forms';
import { AD_PLACEMENTS, aimOf, partOf, type DeliveryZone } from './parts';

const STATE_COLOR = { live: 'success', scheduled: 'info', off: 'default', ended: 'warning' } as const;

function BannerTable({ banners }: { banners: ProductBanner[] }) {
  return (
    <DataTable
      empty="None yet."
      columns={[
        { label: 'Banner', width: 240 },
        { label: 'Name and words' },
        { label: 'Shows on' },
        { label: 'When' },
        { label: 'Shown · taps', align: 'right' },
        { label: '', width: 130 },
      ]}
      rows={banners.map(banner => ({
        key: banner.id,
        cells: [
          <BannerPreview key="preview" banner={banner} />,
          <Stack key="name" spacing={0.5}>
            <Stack direction="row" spacing={1} sx={{ alignItems: 'center' }}>
              <Typography variant="subtitle2">{banner.name}</Typography>
              <Label color={STATE_COLOR[banner.state]} variant="soft">
                {banner.state}
              </Label>
            </Stack>
            {banner.title && (
              <Typography variant="body2" sx={{ color: 'text.secondary' }}>
                {banner.title}
              </Typography>
            )}
            <Typography variant="caption" sx={{ color: 'text.disabled' }}>
              {banner.link ? `Tap → ${banner.link}` : 'No tap'}
              {banner.couponCode ? ` · code ${banner.couponCode}` : ''}
              {` · priority ${banner.priority}`}
            </Typography>
          </Stack>,
          <Typography key="aim" variant="body2">
            {aimOf(banner)}
          </Typography>,
          <Typography key="when" variant="caption" sx={{ color: 'text.secondary' }}>
            {banner.startsAt ? `from ${dateTime(banner.startsAt)}` : 'from now'}
            <br />
            {banner.endsAt ? `until ${dateTime(banner.endsAt)}` : 'no end'}
          </Typography>,
          <Stack key="figures" spacing={0.25} sx={{ alignItems: 'flex-end' }}>
            <Typography variant="body2">
              {number(banner.shown)} · {number(banner.taps)}
            </Typography>
            <Typography variant="caption" sx={{ color: 'text.disabled' }}>
              {banner.shown > 0 ? `${percent(banner.tapRate, 1)} tapped` : 'not shown yet'}
            </Typography>
          </Stack>,
          <BannerRowActions
            key="actions"
            banner={banner}
            startsAt={localInputValue(banner.startsAt, ADMIN_TIMEZONE)}
            endsAt={localInputValue(banner.endsAt, ADMIN_TIMEZONE)}
          />,
        ],
      }))}
    />
  );
}

const PLACE_LABEL = Object.fromEntries(AD_PLACEMENTS.map(place => [place.value, place.label]));

/** The sponsored products (D-130): what each shows, for which product, where, and how it is doing. */
function AdTable({ ads }: { ads: ProductBanner[] }) {
  return (
    <DataTable
      empty="No ads yet. Add one to advertise a product between the shop's rows."
      columns={[
        { label: 'Ad', width: 240 },
        { label: 'Name and product' },
        { label: 'Shows in' },
        { label: 'When' },
        { label: 'Shown · taps', align: 'right' },
        { label: '', width: 130 },
      ]}
      rows={ads.map(ad => {
        const hidden = ad.item ? !ad.item.active || !ad.item.inStock : false;
        return {
          key: ad.id,
          cells: [
            <AdPreview key="preview" banner={ad} itemId={ad.itemId ?? ''} item={ad.item ?? null} />,
            <Stack key="name" spacing={0.5}>
              <Stack direction="row" spacing={1} sx={{ alignItems: 'center' }}>
                <Typography variant="subtitle2">{ad.name}</Typography>
                <Label color={STATE_COLOR[ad.state]} variant="soft">
                  {ad.state}
                </Label>
              </Stack>
              <Typography variant="body2" sx={{ color: 'text.secondary' }}>
                {ad.item ? `${ad.item.emoji ? `${ad.item.emoji} ` : ''}${ad.item.title} (${ad.item.id})` : 'No product — a picture or words alone'}
              </Typography>
              {hidden && (
                <Label color="warning" variant="soft" sx={{ alignSelf: 'flex-start' }}>
                  {ad.item && !ad.item.active ? 'product off sale — not shown' : 'product sold out — not shown'}
                </Label>
              )}
              <Typography variant="caption" sx={{ color: 'text.disabled' }}>
                {`Tap → ${ad.link ?? (ad.itemId ? `product:${ad.itemId}` : 'nothing')} · priority ${ad.priority}`}
              </Typography>
            </Stack>,
            <Stack key="where" spacing={0.25}>
              <Typography variant="body2">
                {(ad.placements ?? []).map(place => PLACE_LABEL[place] ?? place).join(' · ') || '—'}
              </Typography>
              <Typography variant="caption" sx={{ color: 'text.secondary' }}>
                {aimOf(ad) === 'Every product' ? 'Aimed at everyone' : aimOf(ad)}
              </Typography>
            </Stack>,
            <Typography key="when" variant="caption" sx={{ color: 'text.secondary' }}>
              {ad.startsAt ? `from ${dateTime(ad.startsAt)}` : 'from now'}
              <br />
              {ad.endsAt ? `until ${dateTime(ad.endsAt)}` : 'no end'}
            </Typography>,
            <Stack key="figures" spacing={0.25} sx={{ alignItems: 'flex-end' }}>
              <Typography variant="body2">
                {number(ad.shown)} · {number(ad.taps)}
              </Typography>
              <Typography variant="caption" sx={{ color: 'text.disabled' }}>
                {ad.shown > 0 ? `${percent(ad.tapRate, 1)} tapped` : 'not shown yet'}
              </Typography>
            </Stack>,
            <BannerRowActions
              key="actions"
              banner={ad}
              startsAt={localInputValue(ad.startsAt, ADMIN_TIMEZONE)}
              endsAt={localInputValue(ad.endsAt, ADMIN_TIMEZONE)}
            />,
          ],
        };
      })}
    />
  );
}

/**
 * The app's product page (RULES R21, R22, D-128): which parts it draws
 * under the photos and the price, in what order and under which headings;
 * the figures they run on; and the offer and promotion banners that slide
 * across it. The phones read all of it each time a product opens, so
 * nothing here needs a release.
 */
export async function ProductPageView() {
  const [config, banners] = await Promise.all([
    adminGet<AppConfigView>('/admin/config'),
    adminGet<ProductBanners>('/admin/shop/banners').catch(() => null),
  ]);
  const section = config.sections.find(entry => entry.section === 'productPage');
  const defaults = (section?.defaults ?? {}) as Record<string, unknown>;
  const effective = (section?.effective ?? {}) as Record<string, unknown>;
  const shipped = rowsOf(defaults.sections);
  const rows = normaliseRows(rowsOf(effective.sections), shipped);
  const shippedTitles = Object.fromEntries(shipped.map(row => [row.id, row.title]));
  const layoutIsDefault = !(section?.overrides ?? []).some(row => row.path.startsWith('productPage.sections'));
  const figures = Object.fromEntries(
    [
      'shelfLimit',
      'bannerSeconds',
      'reviewsShown',
      'questionsShown',
      'recentlyViewedDays',
      'reviewPhotosMax',
      'reviewPhotoMaxKb',
      'reviewReportsToHide',
    ].map(key => [key, Number(effective[key] ?? defaults[key] ?? 0)]),
  );
  const photosNeedApproval = (effective.reviewPhotosNeedApproval ?? defaults.reviewPhotosNeedApproval ?? true) !== false;

  // D-130: the sponsored products' settings, and the delivery card's words and zones.
  const read = (name: string): Record<string, unknown> => {
    const entry = config.sections.find(row => row.section === name);
    return { ...((entry?.defaults ?? {}) as Record<string, unknown>), ...((entry?.effective ?? {}) as Record<string, unknown>) };
  };
  const adsConfig = read('shopAds');
  const commerce = read('commerce');
  const support = read('support');
  const adSettings = {
    enabled: adsConfig.enabled !== false,
    label: String(adsConfig.label ?? 'Sponsored'),
    gridEvery: Number(adsConfig.gridEvery ?? 6),
    perList: Number(adsConfig.perList ?? 3),
    seconds: Number(adsConfig.seconds ?? 5),
  };
  const delivery = {
    sellerName: String(commerce.sellerName ?? ''),
    company: String(support.company ?? 'VOKVE'),
    sellerNote: String(commerce.sellerNote ?? ''),
    noReturnNote: String(commerce.noReturnNote ?? ''),
    zones: (Array.isArray(commerce.deliveryZones) ? commerce.deliveryZones : []) as DeliveryZone[],
    daysMin: Number(commerce.deliveryDaysMin ?? 0),
    daysMax: Number(commerce.deliveryDaysMax ?? 0),
    returnWindowDays: Number(commerce.returnWindowDays ?? 0),
  };

  const on = rows.filter(row => row.enabled);
  const offers = banners?.data.filter(banner => banner.kind === 'offer') ?? [];
  const promotions = banners?.data.filter(banner => banner.kind === 'promotion') ?? [];
  const ads = banners?.data.filter(banner => banner.kind === 'ad') ?? [];

  return (
    <Stack spacing={3}>
      {(!section || !banners) && (
        <Alert severity="error" variant="outlined">
          The API does not know about the product page yet — it needs the backend from 2026-12-05 or later (D-128).
        </Alert>
      )}

      <Grid container spacing={3}>
        <Grid size={{ xs: 12, sm: 6, md: 3 }}>
          <Stat
            label="Parts on the page"
            value={`${on.length} of ${rows.length}`}
            icon="solar:smartphone-2-bold-duotone"
            goodDirection="none"
            hint={on.length === rows.length ? 'Every part is on' : `${rows.length - on.length} switched off`}
          />
        </Grid>
        <Grid size={{ xs: 12, sm: 6, md: 3 }}>
          <Stat
            label="Live banners"
            value={number(banners?.totals.live ?? 0)}
            icon="solar:gallery-wide-bold-duotone"
            goodDirection="none"
            hint={`${number(banners?.totals.offers ?? 0)} offer · ${number(banners?.totals.promotions ?? 0)} promotion · ${number(banners?.totals.ads ?? 0)} ad`}
          />
        </Grid>
        <Grid size={{ xs: 12, sm: 6, md: 3 }}>
          <Stat
            label="Banner taps"
            value={number(banners?.totals.taps ?? 0)}
            icon="solar:cursor-bold-duotone"
            goodDirection="up"
            hint={
              banners && banners.totals.shown > 0
                ? `${percent(banners.totals.taps / banners.totals.shown, 1)} of ${number(banners.totals.shown)} pages shown`
                : 'nothing shown yet'
            }
          />
        </Grid>
        <Grid size={{ xs: 12, sm: 6, md: 3 }}>
          <Stat
            label="Last changed"
            value={(section?.overrides.length ?? 0) === 0 ? 'Default' : ago(section?.updatedAt)}
            icon="solar:restart-bold-duotone"
            goodDirection="none"
            hint={section?.updatedBy ? `by ${section.updatedBy}` : 'The layout the app ships with'}
          />
        </Grid>
      </Grid>

      <Panel
        title="Offer banners"
        subtitle="Deals and coupon codes, in a sliding row near the top of the page"
        action={<AddBannerButton kind="offer" />}
        dense
      >
        <BannerTable banners={offers} />
      </Panel>

      <Panel
        title="Promotion banners"
        subtitle="A collection, a launch, a festival — a second sliding row lower down"
        action={<AddBannerButton kind="promotion" />}
        dense
      >
        <BannerTable banners={promotions} />
      </Panel>

      <Panel
        title="Sponsored products"
        subtitle={
          adSettings.enabled
            ? `Ads tagged “${adSettings.label}” — on the shop front, across lists and searches every ${adSettings.gridEvery} products, and on other products’ pages`
            : 'Switched off below — no ad shows anywhere until it is on again'
        }
        action={<AddAdButton />}
        dense
      >
        <AdTable ads={ads} />
      </Panel>

      <Panel title="Ad settings" subtitle="For every sponsored product at once">
        <ShopAdsForm key={JSON.stringify(adSettings)} values={adSettings} />
      </Panel>

      <Panel
        title="Delivery details"
        subtitle="The card under the price: the member’s address, “Delivery by” for their PIN code, who sells it, returns and warranty"
      >
        <DeliverySettingsForm key={JSON.stringify(delivery)} values={delivery} />
      </Panel>

      <Panel
        title="The page, part by part"
        subtitle={`Under the photos, the name, the price and the size picker. ${partOf('details').label} can be moved but not switched off.`}
      >
        <ProductPageLayoutForm
          key={JSON.stringify(rows)}
          rows={rows}
          shippedTitles={shippedTitles}
          isDefault={layoutIsDefault}
        />
      </Panel>

      <Panel title="Figures" subtitle="How much each part shows, and the photos a review may carry">
        <ProductPageFiguresForm
          key={JSON.stringify({ figures, photosNeedApproval })}
          values={figures}
          photosNeedApproval={photosNeedApproval}
        />
      </Panel>
    </Stack>
  );
}
