import type { PopupRow, PopupSettings } from '@/src/lib/types';

/**
 * The words the pop-ups pages put on a row's settings. Pure, so both the
 * server views and the editor use them, and the tests can read them.
 */

export const LAYOUT_LABEL: Record<string, string> = {
  image: 'Picture — the picture is the ad',
  card: 'Card — words on the app’s card, a picture or emoji on top',
  fullscreen: 'Full screen — the picture covers the screen',
};

export const LAYOUT_SHORT: Record<string, string> = { image: 'Picture', card: 'Card', fullscreen: 'Full screen' };

export const ASPECT_LABEL: Record<string, string> = {
  '1:1': 'Square 1:1 (1080×1080)',
  '4:5': 'Portrait 4:5 (1080×1350) — the usual',
  '3:4': 'Portrait 3:4 (1080×1440)',
  '2:3': 'Tall 2:3 (1080×1620)',
  '9:16': 'Story 9:16 (1080×1920)',
  '16:9': 'Wide 16:9 (1920×1080)',
};

export const ACCENT_LABEL: Record<string, string> = { brand: 'Brand red', primary: 'Primary', success: 'Green', gold: 'Gold' };
/** Close to what the app draws, for the preview only — the app owns the real palette. */
export const ACCENT_HEX: Record<string, string> = { brand: '#E53935', primary: '#0F172A', success: '#16A34A', gold: '#D4A017' };

export const FREQUENCY_LABEL: Record<string, string> = {
  every_open: 'Every app open',
  once: 'Once, ever',
  daily: 'Once a day',
  cooldown: 'Once every … hours',
};

export const MODE_LABEL: Record<string, string> = {
  single: 'One — the first by order',
  carousel: 'Carousel — several to swipe through',
  rotate: 'Rotate — one per open, the next one next time',
};

export const STATE_LABEL: Record<PopupRow['state'], string> = {
  live: 'Live',
  scheduled: 'Scheduled',
  ended: 'Ended',
  off: 'Off',
  spent: 'Budget used',
};

export const STATE_COLOR: Record<PopupRow['state'], 'success' | 'info' | 'default' | 'warning'> = {
  live: 'success',
  scheduled: 'info',
  ended: 'default',
  off: 'default',
  spent: 'warning',
};

export const WEEKDAYS = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];

const hh = (hour: number) => `${String(hour % 24).padStart(2, '0')}:00`;

/** Who it is for, in one line. */
export function audienceOf(popup: Pick<PopupRow, 'audience'>, areas: { key: string; label: string }[] = []): string {
  const a = popup.audience;
  const parts: string[] = [];
  if (a.testersOnly) parts.push('Testers and staff only');
  if (a.who === 'new') parts.push(`joined in the last ${a.joinedDays ?? 7} days`);
  if (a.who === 'existing') parts.push(`members for ${a.joinedDays ?? 7}+ days`);
  if (a.platform) parts.push(a.platform === 'ios' ? 'iPhone' : 'Android');
  if (a.minVersion || a.maxVersion) parts.push(`app ${a.minVersion ?? 'any'}–${a.maxVersion ?? 'any'}`);
  if (a.tier) parts.push(`${a.tier} tier`);
  const b = a.behaviour;
  if (b) {
    const area = (key?: string) => areas.find(row => row.key === key)?.label ?? key;
    if (b.topArea) parts.push(`spend most time in ${area(b.topArea)}`);
    if (b.area) parts.push(`use ${area(b.area)}`);
    if (b.screen) parts.push(`opened ${b.screen}`);
    if (b.did) parts.push(`did ${b.did}`);
    if (b.didNot) parts.push(`never ${b.didNot}`);
  }
  if (parts.length === 0) return 'Everyone';
  const line = parts.join(' · ');
  return line.charAt(0).toUpperCase() + line.slice(1);
}

/** When it runs, in one line, on the app's own clock. */
export function scheduleOf(popup: Pick<PopupRow, 'startsAt' | 'endsAt' | 'weekdays' | 'hours'>, format: (iso: string) => string): string {
  const parts: string[] = [];
  if (popup.startsAt && popup.endsAt) parts.push(`${format(popup.startsAt)} → ${format(popup.endsAt)}`);
  else if (popup.startsAt) parts.push(`from ${format(popup.startsAt)}`);
  else if (popup.endsAt) parts.push(`until ${format(popup.endsAt)}`);
  else parts.push('No end date');
  if (popup.weekdays.length > 0 && popup.weekdays.length < 7) parts.push([...popup.weekdays].sort().map(day => WEEKDAYS[day]).join(', '));
  if (popup.hours) parts.push(`${hh(popup.hours.from)}–${hh(popup.hours.to)}`);
  return parts.join(' · ');
}

/** How often one member sees it, in one line. */
export function frequencyOf(popup: Pick<PopupRow, 'frequency'>): string {
  const f = popup.frequency;
  const parts = [f.kind === 'cooldown' ? `Once every ${f.hours ?? 24} hours` : FREQUENCY_LABEL[f.kind] ?? f.kind];
  if (f.maxViews) parts.push(`at most ${f.maxViews}×`);
  if (f.stopAfterTap) parts.push('stops after a tap');
  return parts.join(' · ');
}

/** The rules over all of them, in one line. */
export function settingsLine(settings: PopupSettings): string {
  if (!settings.enabled) return 'Switched off — no member sees any pop-up.';
  const mode =
    settings.mode === 'carousel'
      ? `a carousel of up to ${settings.maxPerOpen}${settings.autoAdvanceSeconds > 0 ? `, moving on every ${settings.autoAdvanceSeconds}s` : ''}`
      : settings.mode === 'rotate'
        ? 'one per open, rotating'
        : 'the first one only';
  const gap = settings.minMinutesBetween > 0 ? `at most one window every ${settings.minMinutesBetween} min` : 'no gap between windows';
  const resume =
    settings.resumeAfterMinutes > 0 ? `on launch and after ${settings.resumeAfterMinutes} min away` : 'on launch only';
  return `On: ${mode} · ${resume} · ${gap}.`;
}

/** Taps per view, as a share. */
export function ctrOf(views: number, taps: number): string {
  if (views <= 0) return '—';
  const share = (taps / views) * 100;
  return `${share >= 10 ? share.toFixed(0) : share.toFixed(1)}%`;
}

/** Width over height for a shape. */
export function ratioOf(aspect: string): number {
  const [w, h] = aspect.split(':').map(Number);
  return w > 0 && h > 0 ? w / h : 4 / 5;
}
