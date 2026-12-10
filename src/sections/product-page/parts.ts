/**
 * The parts of a product page in the app (RULES R21), in the panel's words.
 *
 * The order, the switches and the headings are the server's
 * (`productPage.sections`); what each part *is* lives here. A part the
 * server knows and this list does not is still shown, under its id, so a
 * newer API never hides a part from the page that moves it.
 */
export type ProductPart = {
  id: string;
  label: string;
  /** What a member sees, and when it is left out on its own. */
  shows: string;
  /** Drawn under a heading the operator words. */
  titled: boolean;
  /** Always drawn: the switch is not offered. */
  fixed?: boolean;
};

export const PRODUCT_PARTS: readonly ProductPart[] = [
  {
    id: 'offers',
    label: 'Offer banners',
    shows: 'A sliding row of the live offer banners aimed at this product — coupon codes, deals. Left out when none is live.',
    titled: false,
  },
  {
    id: 'delivery',
    label: 'Delivery details',
    shows: 'The member’s address with Change, “Delivery by” for that PIN (zones below), the delivery charge, who sells it, returns and the warranty.',
    titled: true,
  },
  {
    id: 'details',
    label: 'Product highlights',
    shows: 'The key facts, the description (folded after a few lines), the coin progress bar, Key Features and an “All details” link to the specifications, warranty and maker. Always on — it can only be moved.',
    titled: true,
    fixed: true,
  },
  {
    id: 'priceDetails',
    label: 'Price details',
    shows: 'The till’s own figures for one: MRP, discount, selling price, delivery, the total and “You save … on this order”.',
    titled: true,
  },
  {
    id: 'similar',
    label: 'Similar products',
    shows: 'Same subcategory first, then the same shelf, then the same department — closest in price.',
    titled: true,
  },
  {
    id: 'ads',
    label: 'Sponsored products',
    shows: 'A sliding row of the live ads placed on product pages (never an ad for the product itself). Left out when none is live.',
    titled: false,
  },
  {
    id: 'reviews',
    label: 'Ratings & reviews',
    shows: 'The average, how the stars spread, the best few reviews, and Write a review.',
    titled: true,
  },
  {
    id: 'questions',
    label: 'Questions & answers',
    shows: 'The latest answered questions, the member’s own while it waits, and Ask a question. Answer them on the Questions page.',
    titled: true,
  },
  {
    id: 'promotions',
    label: 'Promotion banners',
    shows: 'A sliding row of the live promotion banners — a collection, a launch, a festival. Left out when none is live.',
    titled: false,
  },
  {
    id: 'moreForYou',
    label: 'More products for you',
    shows: 'What was bought in the same orders as this one, then the department’s best sellers. Never repeats a similar product.',
    titled: true,
  },
  {
    id: 'recommended',
    label: 'Recommended for you',
    shows: 'Picked for this member from their orders, saves and coins (the same picks as Home). Never repeats the two shelves above.',
    titled: true,
  },
  {
    id: 'recentlyViewed',
    label: 'Recently viewed',
    shows: 'The products this member opened lately, newest first. Left out for a member who has opened nothing else.',
    titled: true,
  },
];

export type PartRow = { id: string; enabled: boolean; title: string | null };

/** The most a heading may hold — one line on a small phone. The API refuses more. */
export const PART_TITLE_MAX = 40;

export const partOf = (id: string): ProductPart =>
  PRODUCT_PARTS.find(part => part.id === id) ?? { id, label: id, shows: 'A part this page does not describe yet.', titled: true };

/**
 * What is sent: headings trimmed, an empty one sent as null (the shipped
 * heading), none on a part that carries its own, and the details always on.
 */
export function partRowsToSave(rows: readonly PartRow[]): PartRow[] {
  return rows.map(row => {
    const part = partOf(row.id);
    const title = row.title?.trim() ?? '';
    return { id: row.id, enabled: part.fixed ? true : row.enabled, title: part.titled && title ? title : null };
  });
}

/** The page's figures, as the API bounds them. */
export const PRODUCT_FIGURES = [
  {
    key: 'shelfLimit',
    label: 'Products per shelf',
    min: 1,
    max: 20,
    help: 'How many cards each of the four product shelves shows.',
  },
  {
    key: 'bannerSeconds',
    label: 'Seconds per banner',
    min: 0,
    max: 30,
    help: 'How long a banner stays before the row slides on. 0 = only when swiped.',
  },
  {
    key: 'reviewsShown',
    label: 'Reviews shown',
    min: 0,
    max: 10,
    help: 'Best reviews under the stars, before “See all”.',
  },
  {
    key: 'questionsShown',
    label: 'Questions shown',
    min: 0,
    max: 10,
    help: 'Latest answered questions, before “See all”.',
  },
  {
    key: 'recentlyViewedDays',
    label: 'Recently viewed, days',
    min: 1,
    max: 365,
    help: 'How far back “Recently viewed” reaches.',
  },
  {
    key: 'reviewPhotosMax',
    label: 'Photos per review',
    min: 0,
    max: 10,
    help: 'How many photos a member may add to a review. 0 = no photos.',
  },
  {
    key: 'reviewPhotoMaxKb',
    label: 'Largest photo, KB',
    min: 100,
    max: 5120,
    help: 'The app sends about 150–300 KB; this refuses anything bigger.',
  },
  {
    key: 'reviewReportsToHide',
    label: 'Reports to hide a review',
    min: 0,
    max: 50,
    help: 'This many members reporting a review hides it until you look on the Reviews page. 0 = never hide on its own.',
  },
] as const;

export type FigureKey = (typeof PRODUCT_FIGURES)[number]['key'];

/** The figures from a form, or the first one out of range. */
export function readFigures(raw: Record<string, string>): { ok: Record<FigureKey, number> } | { error: string } {
  const out = {} as Record<FigureKey, number>;
  for (const figure of PRODUCT_FIGURES) {
    const value = Number((raw[figure.key] ?? '').trim());
    if (!Number.isInteger(value) || value < figure.min || value > figure.max) {
      return { error: `${figure.label} is a whole number from ${figure.min} to ${figure.max}.` };
    }
    out[figure.key] = value;
  }
  return { ok: out };
}

/** The screens a banner may open, besides a product, a shelf, a department or the web (the API's list). */
export const BANNER_SCREENS = [
  'home',
  'shop',
  'wallet',
  'wishlist',
  'orders',
  'steps',
  'challenges',
  'nutrition',
  'hydration',
  'update',
] as const;

const SLUG = /^[a-z0-9][a-z0-9-]{0,79}$/;

/** Why a link would be refused, or null when the API will take it. Empty is fine: no link. */
export function bannerLinkProblem(link: string): string | null {
  const value = link.trim();
  if (!value) return null;
  if ((BANNER_SCREENS as readonly string[]).includes(value)) return null;
  const [kind, slug] = value.split(':', 2);
  if ((kind === 'product' || kind === 'category' || kind === 'department') && slug !== undefined && SLUG.test(slug)) {
    return null;
  }
  if (/^https:\/\/\S+$/.test(value)) return null;
  return 'A link is a screen (shop, wallet …), product:<id>, category:<slug>, department:<slug>, or an https:// address.';
}

/** Slugs typed one per line or with commas between them, lower-cased, repeats dropped. */
export function slugList(text: string): string[] {
  return [
    ...new Set(
      text
        .split(/[\s,]+/)
        .map(part => part.trim().toLowerCase())
        .filter(Boolean),
    ),
  ];
}

/** Where a banner shows, in a line: "every product", or what it is aimed at. */
export function aimOf(banner: { departments: string[]; categories: string[]; items: string[] }): string {
  const parts = [
    banner.departments.length > 0 ? `departments ${banner.departments.join(', ')}` : '',
    banner.categories.length > 0 ? `shelves ${banner.categories.join(', ')}` : '',
    banner.items.length > 0 ? `${banner.items.length} product${banner.items.length === 1 ? '' : 's'}` : '',
  ].filter(Boolean);
  return parts.length === 0 ? 'Every product' : parts.join(' · ');
}

// ─── Sponsored products (D-130) ────────────────────────────────────────────

/** Where an ad may show, in the panel's words. */
export const AD_PLACEMENTS = [
  { value: 'shop', label: 'Shop front', help: 'A sliding row under Featured' },
  { value: 'browse', label: 'Lists', help: 'Across the grid every few products on a shelf, a department, deals' },
  { value: 'search', label: 'Search results', help: 'Across the results, the ones whose product matches first' },
  { value: 'product', label: 'Product pages', help: 'The Sponsored row on other products’ pages' },
] as const;

export type AdPlacementValue = (typeof AD_PLACEMENTS)[number]['value'];

/** The ad settings (⚙ `shopAds`), as the API bounds them. */
export function readAdSettings(raw: {
  label: string;
  gridEvery: string;
  perList: string;
  seconds: string;
}): { ok: { label: string; gridEvery: number; perList: number; seconds: number } } | { error: string } {
  const label = raw.label.trim();
  if (label.length < 1 || label.length > 20) return { error: 'The tag is 1 to 20 characters — “Sponsored”, “Ad”.' };
  const whole = (value: string) => Number(value.trim());
  const gridEvery = whole(raw.gridEvery);
  if (!Number.isInteger(gridEvery) || gridEvery < 2 || gridEvery > 40 || gridEvery % 2 !== 0) {
    return { error: 'Products between two ads is an even number from 2 to 40, so an ad never splits a row of two.' };
  }
  const perList = whole(raw.perList);
  if (!Number.isInteger(perList) || perList < 1 || perList > 10) return { error: 'Ads per place is a whole number from 1 to 10.' };
  const seconds = whole(raw.seconds);
  if (!Number.isInteger(seconds) || seconds < 0 || seconds > 30) return { error: 'Seconds per ad is a whole number from 0 to 30.' };
  return { ok: { label, gridEvery, perList, seconds } };
}

// ─── Delivery zones (D-130) ────────────────────────────────────────────────

export type DeliveryZone = { name: string; pinPrefixes: string[]; daysMin: number; daysMax: number };

/** One zone a line: `Metro cities | 11, 40, 56 | 1-3`. */
export function zonesToText(zones: readonly DeliveryZone[]): string {
  return zones.map(zone => `${zone.name} | ${zone.pinPrefixes.join(', ')} | ${zone.daysMin}-${zone.daysMax}`).join('\n');
}

/**
 * The zones typed one a line — a name, the PIN codes' first digits, and the
 * days — or the first line that does not read.
 */
export function readZones(text: string): { ok: DeliveryZone[] } | { error: string } {
  const zones: DeliveryZone[] = [];
  const lines = text
    .split('\n')
    .map(line => line.trim())
    .filter(Boolean);
  for (const [index, line] of lines.entries()) {
    const where = `Zone line ${index + 1}`;
    const parts = line.split('|').map(part => part.trim());
    if (parts.length !== 3) return { error: `${where}: write it as  Name | PIN starts | days, e.g.  Metro | 11, 40 | 1-3` };
    const [name, pins, days] = parts;
    if (name.length < 1 || name.length > 60) return { error: `${where}: the name is 1 to 60 characters.` };
    const pinPrefixes = [...new Set(pins.split(/[\s,]+/).filter(Boolean))];
    if (pinPrefixes.length === 0 || pinPrefixes.some(pin => !/^\d{1,6}$/.test(pin))) {
      return { error: `${where}: PIN starts are 1 to 6 digits, separated by commas.` };
    }
    const range = /^(\d{1,2})\s*(?:-|–|to)\s*(\d{1,2})$/.exec(days) ?? /^(\d{1,2})$/.exec(days);
    if (!range) return { error: `${where}: days are a range like 1-3, or one number.` };
    const daysMin = Number(range[1]);
    const daysMax = Number(range[2] ?? range[1]);
    if (daysMin > daysMax || daysMax > 60) return { error: `${where}: the days run from the fewer to the more, at most 60.` };
    zones.push({ name, pinPrefixes, daysMin, daysMax });
  }
  return { ok: zones };
}
