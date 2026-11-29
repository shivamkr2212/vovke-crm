import type { AppArea, CampaignBehaviour, CampaignRow } from '@/src/lib/types';

import { WEEKDAYS, hourLabel } from '../automations/labels';

/**
 * Words the campaign list, the builder and the results all use. Outside any
 * `'use client'` file, so the server-rendered pages can call them too.
 */

export const CATEGORY_LABEL: Record<CampaignRow['category'], string> = {
  offer: 'Offer — the Offers & Promotions switch can silence it',
  information: 'Suggestion / information — the Tips & Motivation switch can silence it',
  motivation: 'Motivation — the Tips & Motivation switch can silence it',
  update: 'Update — the Announcements switch can silence it',
};

export const PLACEMENT_LABEL: Record<string, string> = {
  home: 'Home',
  shop: 'Shop',
  nutrition: 'Nutrition',
};

export const ACCENT_LABEL: Record<string, string> = {
  brand: 'Brand orange',
  primary: 'Primary blue',
  success: 'Green',
  gold: 'Gold',
};

export const FREQUENCY_LABEL: Record<string, string> = {
  once: 'Once per member, ever',
  cooldown: 'Again only after some days',
  every_run: 'Every time it is due',
};

/** "Mon–Fri", "every day", "Mon, Thu". */
export function daysOf(weekdays: number[]): string {
  if (weekdays.length === 7) return 'every day';
  if (weekdays.join(',') === '0,1,2,3,4') return 'Mon–Fri';
  if (weekdays.join(',') === '5,6') return 'weekends';
  return weekdays.map(day => WEEKDAYS[day]).join(', ');
}

export function scheduleOf(campaign: CampaignRow): string {
  const at = hourLabel(campaign.schedule.hour);
  if (campaign.schedule.kind === 'once') return `Once, ${campaign.schedule.date ?? '—'} at ${at}`;
  const window = [campaign.startsOn ? `from ${campaign.startsOn}` : '', campaign.endsOn ? `until ${campaign.endsOn}` : '']
    .filter(Boolean)
    .join(' ');
  const days = campaign.schedule.kind === 'daily' ? 'Every day' : daysOf(campaign.schedule.weekdays);
  return `${days} at ${at}${window ? `, ${window}` : ''}`;
}

export function frequencyOf(campaign: CampaignRow): string {
  if (campaign.frequency.kind === 'once') return 'once per member';
  if (campaign.frequency.kind === 'cooldown') return `again after ${campaign.frequency.days ?? '?'} days`;
  return 'every time it is due';
}

const areaName = (key: string | undefined, areas: AppArea[]) => areas.find(area => area.key === key)?.label ?? key ?? '';

/** The audience in a sentence: who they are, then what they do. */
export function audienceOf(segment: Record<string, unknown>, areas: AppArea[]): string {
  const behaviour = (segment.behaviour ?? {}) as CampaignBehaviour;
  const days = behaviour.days ?? 14;
  const parts = [
    behaviour.topArea ? `spend most time in ${areaName(behaviour.topArea, areas)}` : '',
    behaviour.area
      ? `used ${areaName(behaviour.area, areas)}${behaviour.areaMinMinutes ? ` ${behaviour.areaMinMinutes}+ min` : ''}${
          behaviour.areaMinOpens ? ` ${behaviour.areaMinOpens}+ times` : ''
        }`
      : '',
    behaviour.screen ? `opened ${behaviour.screen} ${behaviour.screenMinOpens ?? 1}+ times` : '',
    behaviour.did ? `did ${behaviour.did}` : '',
    behaviour.didNot ? `never ${behaviour.didNot}` : '',
  ].filter(Boolean);
  const who = [
    segment.tier ? `trust ${segment.tier}` : '',
    segment.platform ? (segment.platform === 'ios' ? 'iOS' : 'Android') : '',
    segment.seenWithinDays ? `seen in ${segment.seenWithinDays} days` : '',
    segment.notSeenForDays ? `quiet ${segment.notSeenForDays}+ days` : '',
    segment.pushableOnly ? 'pushable only' : '',
  ].filter(Boolean);
  const doing = parts.length > 0 ? `${parts.join(', ')} (last ${days} days)` : '';
  const all = [doing, ...who].filter(Boolean);
  return all.length > 0 ? all.join(' · ') : 'Everybody';
}

export function channelsOf(campaign: CampaignRow): string[] {
  return [
    campaign.channels.push ? 'Notification' : '',
    campaign.channels.email ? 'Email' : '',
    campaign.channels.banner ? `Banner on ${PLACEMENT_LABEL[campaign.banner.placement] ?? campaign.banner.placement}` : '',
  ].filter(Boolean);
}
