'use server';

import { revalidatePath } from 'next/cache';

import { ADMIN_TIMEZONE, adminWrite } from '@/src/lib/api';
import { instantFromLocalInput } from '@/src/lib/format';
import type { AppConfigView, ProductBannerResult, ProductBanners } from '@/src/lib/types';

import { rowsOf } from '../app-home/blocks';

import {
  AD_PLACEMENTS,
  PART_TITLE_MAX,
  PRODUCT_FIGURES,
  bannerLinkProblem,
  partOf,
  partRowsToSave,
  readAdSettings,
  readFigures,
  readZones,
  slugList,
} from './parts';

export type ProductPageActionState = { ok?: string; error?: string };

const PAGE = '/dashboard/product-page';

const text = (form: FormData, key: string): string => String(form.get(key) ?? '').trim();
/** The last value wins: a hidden `off` sits ahead of each switch. */
const toggle = (form: FormData, key: string): boolean => form.getAll(key).map(String).pop() === 'on';
const orNull = (form: FormData, key: string): string | null => text(form, key) || null;

function changed(): void {
  revalidatePath(PAGE);
  revalidatePath('/dashboard/config');
}

// ─── Layout and figures ────────────────────────────────────────────────────

/** Saves the page's whole layout at once — order, switches and headings are one list. */
export async function saveProductPageLayout(
  _previous: ProductPageActionState,
  form: FormData,
): Promise<ProductPageActionState> {
  let parsed: unknown;
  try {
    parsed = JSON.parse(String(form.get('sections') ?? '[]'));
  } catch {
    return { error: 'The layout could not be read. Reload the page and try again.' };
  }
  const rows = partRowsToSave(rowsOf(parsed));
  if (rows.length === 0) return { error: 'There are no parts to save. Reload the page and try again.' };
  const long = rows.find(row => (row.title ?? '').length > PART_TITLE_MAX);
  if (long) return { error: `The heading for ${partOf(long.id).label} is longer than ${PART_TITLE_MAX} characters.` };

  const result = await adminWrite<AppConfigView>('PUT', '/admin/config', {
    set: { 'productPage.sections': rows },
    note: 'Product page: layout',
  });
  if (!result.ok) return { error: result.error };

  changed();
  const on = rows.filter(row => row.enabled).length;
  return { ok: `Saved — ${on} of ${rows.length} parts on. Product pages show it the next time one opens; no update needed.` };
}

/** Back to the layout the code ships — `$unset`, so it follows the code from now on. */
export async function resetProductPageLayout(): Promise<ProductPageActionState> {
  const result = await adminWrite<AppConfigView>('PUT', '/admin/config', {
    reset: ['productPage.sections'],
    note: 'Product page: back to the default layout',
  });
  if (!result.ok) return { error: result.error };
  changed();
  return { ok: 'The product page is back to the default layout.' };
}

/** The figures — shelf size, banner seconds, reviews and questions shown, how far back, and review photos. */
export async function saveProductPageFigures(
  _previous: ProductPageActionState,
  form: FormData,
): Promise<ProductPageActionState> {
  const read = readFigures(Object.fromEntries(PRODUCT_FIGURES.map(figure => [figure.key, text(form, figure.key)])));
  if ('error' in read) return { error: read.error };

  const result = await adminWrite<AppConfigView>('PUT', '/admin/config', {
    set: {
      ...Object.fromEntries(Object.entries(read.ok).map(([key, value]) => [`productPage.${key}`, value])),
      // D-130: whether the team checks a review photo before anybody sees it.
      'productPage.reviewPhotosNeedApproval': toggle(form, 'reviewPhotosNeedApproval'),
    },
    note: 'Product page: figures',
  });
  if (!result.ok) return { error: result.error };
  changed();
  return { ok: 'Saved. Product pages use the new figures the next time one opens.' };
}

// ─── Banners ───────────────────────────────────────────────────────────────

/** The banner fields a form carries, as the API takes them. An ad (D-130) carries its product and places too. */
function bannerFields(form: FormData): { body?: Record<string, unknown>; error?: string } {
  const name = text(form, 'name');
  if (!name) return { error: 'Give it a name the team will recognise — “Diwali sale, shoes”.' };
  const kind = text(form, 'kind');
  if (kind !== 'offer' && kind !== 'promotion' && kind !== 'ad') return { error: 'Is it an offer, a promotion or an ad?' };
  const link = text(form, 'link');
  const problem = bannerLinkProblem(link);
  if (problem) return { error: problem };
  const imageUrl = orNull(form, 'imageUrl');
  const title = orNull(form, 'title');
  const itemId = kind === 'ad' ? text(form, 'itemId').toLowerCase() || null : null;
  if (kind === 'ad') {
    if (!itemId && !imageUrl && !title) return { error: 'An ad needs a product, a picture or a title — something to show.' };
  } else if (!imageUrl && !title) {
    return { error: 'A banner needs a picture or a title — something to show.' };
  }
  const known = AD_PLACEMENTS.map(place => place.value as string);
  const placements = form
    .getAll('placements')
    .map(String)
    .filter(value => known.includes(value));
  if (kind === 'ad' && placements.length === 0) {
    return { error: 'Tick where the ad shows — the shop front, lists, searches or product pages.' };
  }

  const when = (key: string): string | null => {
    const raw = text(form, key);
    return raw ? instantFromLocalInput(raw, ADMIN_TIMEZONE) : null;
  };
  const startsAt = when('startsAt');
  const endsAt = when('endsAt');
  if (startsAt && endsAt && endsAt <= startsAt) return { error: 'It has to end after it starts.' };
  const priority = Number(text(form, 'priority') || '0');
  if (!Number.isInteger(priority)) return { error: 'Priority is a whole number — bigger shows first.' };

  return {
    body: {
      name,
      kind,
      enabled: toggle(form, 'enabled'),
      priority,
      imageUrl,
      title,
      subtitle: orNull(form, 'subtitle'),
      ctaLabel: orNull(form, 'ctaLabel'),
      couponCode: kind === 'ad' ? null : orNull(form, 'couponCode'),
      link: link || null,
      ...(kind === 'ad' ? { itemId, placements } : {}),
      tone: text(form, 'tone') || 'brand',
      departments: slugList(text(form, 'departments')),
      categories: slugList(text(form, 'categories')),
      items: slugList(text(form, 'items')),
      startsAt,
      endsAt,
      note: text(form, 'note') || undefined,
    },
  };
}

export async function saveBanner(_previous: ProductPageActionState, form: FormData): Promise<ProductPageActionState> {
  const id = text(form, 'id');
  const fields = bannerFields(form);
  if (fields.error || !fields.body) return { error: fields.error ?? 'The banner could not be read.' };

  const result = id
    ? await adminWrite<ProductBannerResult>('PUT', `/admin/shop/banners/${encodeURIComponent(id)}`, fields.body)
    : await adminWrite<ProductBannerResult>('POST', '/admin/shop/banners', fields.body);
  if (!result.ok) return { error: result.error };

  revalidatePath(PAGE);
  const { banner } = result.data;
  const state =
    banner.state === 'live'
      ? banner.kind === 'ad'
        ? banner.item && (!banner.item.active || !banner.item.inStock)
          ? 'live, but not shown while its product is off sale or sold out'
          : 'live in the places it is set for now'
        : 'live on the product pages it is aimed at now'
      : banner.state === 'scheduled'
        ? 'scheduled — it goes live at its start'
        : banner.state === 'ended'
          ? 'past its end, so not showing'
          : 'switched off';
  return { ok: `${id ? 'Saved' : 'Added'} “${banner.name}” — ${state}.` };
}

/** On or off from the row, without opening the form. */
export async function setBannerEnabled(
  _previous: ProductPageActionState,
  form: FormData,
): Promise<ProductPageActionState> {
  const id = text(form, 'id');
  const enabled = text(form, 'enabled') === 'true';
  const result = await adminWrite<ProductBannerResult>('PUT', `/admin/shop/banners/${encodeURIComponent(id)}`, {
    enabled,
  });
  if (!result.ok) return { error: result.error };
  revalidatePath(PAGE);
  return { ok: enabled ? 'Switched on.' : 'Switched off.' };
}

export async function deleteBanner(_previous: ProductPageActionState, form: FormData): Promise<ProductPageActionState> {
  const id = text(form, 'id');
  const result = await adminWrite<ProductBanners>('DELETE', `/admin/shop/banners/${encodeURIComponent(id)}`, {
    note: text(form, 'note') || undefined,
  });
  if (!result.ok) return { error: result.error };
  revalidatePath(PAGE);
  return { ok: 'Deleted. Its picture stays on the Images page.' };
}

// ─── Sponsored products and delivery (D-130) ───────────────────────────────

/** ⚙ `shopAds`: on or off, the tag, how often in a list, how many, how long each. */
export async function saveShopAds(_previous: ProductPageActionState, form: FormData): Promise<ProductPageActionState> {
  const read = readAdSettings({
    label: text(form, 'label'),
    gridEvery: text(form, 'gridEvery'),
    perList: text(form, 'perList'),
    seconds: text(form, 'seconds'),
  });
  if ('error' in read) return { error: read.error };
  const enabled = toggle(form, 'enabled');
  const result = await adminWrite<AppConfigView>('PUT', '/admin/config', {
    set: {
      'shopAds.enabled': enabled,
      'shopAds.label': read.ok.label,
      'shopAds.gridEvery': read.ok.gridEvery,
      'shopAds.perList': read.ok.perList,
      'shopAds.seconds': read.ok.seconds,
    },
    note: 'Sponsored products: settings',
  });
  if (!result.ok) return { error: result.error };
  changed();
  return {
    ok: enabled
      ? `Saved. Ads show tagged “${read.ok.label}”, one after every ${read.ok.gridEvery} products, at most ${read.ok.perList} in a place.`
      : 'Saved — every ad is off until switched on again. Each ad keeps its own settings.',
  };
}

/**
 * The seller, the two lines under it and under "No return", and the
 * delivery zones a PIN code is matched against (⚙ `commerce.*`).
 */
export async function saveDeliverySettings(
  _previous: ProductPageActionState,
  form: FormData,
): Promise<ProductPageActionState> {
  const zones = readZones(String(form.get('deliveryZones') ?? ''));
  if ('error' in zones) return { error: zones.error };
  const sellerName = text(form, 'sellerName');
  if (sellerName.length > 80) return { error: 'The seller’s name is at most 80 characters.' };
  const sellerNote = text(form, 'sellerNote');
  const noReturnNote = text(form, 'noReturnNote');
  if (sellerNote.length > 120 || noReturnNote.length > 160) {
    return { error: 'Keep the seller line under 120 characters and the no-return line under 160.' };
  }
  const result = await adminWrite<AppConfigView>('PUT', '/admin/config', {
    set: {
      'commerce.sellerName': sellerName || null,
      'commerce.sellerNote': sellerNote || null,
      'commerce.noReturnNote': noReturnNote || null,
      'commerce.deliveryZones': zones.ok,
    },
    note: 'Product page: delivery, seller and returns',
  });
  if (!result.ok) return { error: result.error };
  changed();
  return {
    ok: `Saved. ${zones.ok.length === 0 ? 'Every PIN code uses the shop-wide delivery days.' : `${zones.ok.length} delivery zone(s); any other PIN code uses the shop-wide days.`}`,
  };
}
