import type { CampaignBehaviour, PopupRow } from '@/src/lib/types';

/**
 * The pop-up editor's draft (RULES M14) and the body the API takes from it —
 * pure, so the one place the panel's shape meets the API's can be tested
 * without a browser.
 */

export type LinkKind = 'none' | 'screen' | 'product' | 'web';

/** The draft the form edits and the preview draws — one object, so they never disagree. */
export interface Draft {
  name: string;
  enabled: boolean;
  priority: number;
  layout: PopupRow['layout'];
  imageUrl: string | null;
  aspect: string;
  title: string;
  message: string;
  ctaLabel: string;
  dismissLabel: string;
  accent: string;
  emoji: string;
  sponsorOn: boolean;
  sponsorName: string;
  linkKind: LinkKind;
  linkScreen: string;
  linkProduct: string;
  linkWeb: string;
  couponCode: string;
  startsLocal: string;
  endsLocal: string;
  weekdays: number[];
  allDay: boolean;
  hourFrom: number;
  hourTo: number;
  who: PopupRow['audience']['who'];
  joinedDays: string;
  platform: string;
  minVersion: string;
  maxVersion: string;
  tier: string;
  testersOnly: boolean;
  behaviour: CampaignBehaviour & { days?: number };
  frequencyKind: PopupRow['frequency']['kind'];
  frequencyHours: string;
  maxViews: string;
  stopAfterTap: boolean;
  delaySeconds: number;
  closeAfterSeconds: number;
  backdropCloses: boolean;
  allowNeverAgain: boolean;
  maxImpressions: string;
  note: string;
}

export function draftOf(popup: PopupRow | undefined, local: { startsLocal: string; endsLocal: string }): Draft {
  const link = popup?.link ?? '';
  const linkKind: LinkKind = !link ? 'none' : link.startsWith('https://') ? 'web' : link.startsWith('product:') ? 'product' : 'screen';
  return {
    name: popup?.name ?? '',
    enabled: popup?.enabled ?? true,
    priority: popup?.priority ?? 0,
    layout: popup?.layout ?? 'image',
    imageUrl: popup?.imageUrl ?? null,
    aspect: popup?.aspect ?? '4:5',
    title: popup?.title ?? '',
    message: popup?.message ?? '',
    ctaLabel: popup?.ctaLabel ?? 'Shop now',
    dismissLabel: popup?.dismissLabel ?? '',
    accent: popup?.accent ?? 'brand',
    emoji: popup?.emoji ?? '🎁',
    sponsorOn: popup?.sponsor.on ?? false,
    sponsorName: popup?.sponsor.name ?? '',
    linkKind,
    linkScreen: linkKind === 'screen' ? link : 'shop',
    linkProduct: linkKind === 'product' ? link.slice('product:'.length) : '',
    linkWeb: linkKind === 'web' ? link : '',
    couponCode: popup?.couponCode ?? '',
    startsLocal: local.startsLocal,
    endsLocal: local.endsLocal,
    weekdays: popup?.weekdays ?? [],
    allDay: !popup?.hours,
    hourFrom: popup?.hours?.from ?? 9,
    hourTo: popup?.hours?.to ?? 21,
    who: popup?.audience.who ?? 'everyone',
    joinedDays: popup?.audience.joinedDays ? String(popup.audience.joinedDays) : '7',
    platform: popup?.audience.platform ?? '',
    minVersion: popup?.audience.minVersion ?? '',
    maxVersion: popup?.audience.maxVersion ?? '',
    tier: popup?.audience.tier ?? '',
    testersOnly: popup?.audience.testersOnly ?? false,
    behaviour: (popup?.audience.behaviour as Draft['behaviour'] | null) ?? {},
    frequencyKind: popup?.frequency.kind ?? 'daily',
    frequencyHours: popup?.frequency.hours ? String(popup.frequency.hours) : '24',
    maxViews: popup?.frequency.maxViews ? String(popup.frequency.maxViews) : '',
    stopAfterTap: popup?.frequency.stopAfterTap ?? true,
    delaySeconds: popup?.display.delaySeconds ?? 1,
    closeAfterSeconds: popup?.display.closeAfterSeconds ?? 0,
    backdropCloses: popup?.display.backdropCloses ?? true,
    allowNeverAgain: popup?.display.allowNeverAgain ?? false,
    maxImpressions: popup?.maxImpressions ? String(popup.maxImpressions) : '',
    note: '',
  };
}

const wholeOrNull = (value: string): number | null => {
  const n = Number(value);
  return value.trim() !== '' && Number.isFinite(n) && n > 0 ? Math.floor(n) : null;
};

/** The draft as the API takes it. */
/** `toInstant` turns a `datetime-local` value on the panel's clock into an ISO instant. */
export function bodyOf(draft: Draft, toInstant: (local: string) => string | null) {
  const link =
    draft.linkKind === 'screen'
      ? draft.linkScreen
      : draft.linkKind === 'product'
        ? draft.linkProduct.trim()
          ? `product:${draft.linkProduct.trim()}`
          : null
        : draft.linkKind === 'web'
          ? draft.linkWeb.trim() || null
          : null;
  const behaviour = Object.fromEntries(
    Object.entries(draft.behaviour).filter(([key, value]) => key !== 'days' && value !== '' && value !== undefined && value !== null),
  );
  const card = draft.layout === 'card';
  return {
    name: draft.name.trim(),
    enabled: draft.enabled,
    priority: draft.priority,
    layout: draft.layout,
    imageUrl: draft.imageUrl,
    aspect: draft.aspect,
    title: draft.title.trim() || null,
    message: draft.message.trim() || null,
    ctaLabel: draft.ctaLabel.trim() || null,
    dismissLabel: card ? draft.dismissLabel.trim() || null : null,
    accent: draft.accent,
    emoji: card && !draft.imageUrl ? draft.emoji.trim() || null : null,
    sponsor: { on: draft.sponsorOn, name: draft.sponsorOn ? draft.sponsorName.trim() || null : null },
    link,
    couponCode: draft.couponCode || null,
    startsAt: draft.startsLocal ? toInstant(draft.startsLocal) : null,
    endsAt: draft.endsLocal ? toInstant(draft.endsLocal) : null,
    weekdays: draft.weekdays.length === 7 ? [] : [...draft.weekdays].sort(),
    hours: draft.allDay ? null : { from: draft.hourFrom, to: draft.hourTo },
    audience: {
      who: draft.who,
      joinedDays: draft.who === 'everyone' ? null : wholeOrNull(draft.joinedDays) ?? 7,
      platform: draft.platform || null,
      minVersion: draft.minVersion.trim() || null,
      maxVersion: draft.maxVersion.trim() || null,
      tier: draft.tier || null,
      behaviour: Object.keys(behaviour).length > 0 ? { ...behaviour, days: draft.behaviour.days ?? 14 } : null,
      testersOnly: draft.testersOnly,
    },
    frequency: {
      kind: draft.frequencyKind,
      hours: draft.frequencyKind === 'cooldown' ? wholeOrNull(draft.frequencyHours) : null,
      maxViews: wholeOrNull(draft.maxViews),
      stopAfterTap: draft.stopAfterTap,
    },
    display: {
      delaySeconds: draft.delaySeconds,
      closeAfterSeconds: draft.closeAfterSeconds,
      backdropCloses: draft.backdropCloses,
      allowNeverAgain: draft.allowNeverAgain,
    },
    maxImpressions: wholeOrNull(draft.maxImpressions),
    note: draft.note.trim() || undefined,
  };
}

