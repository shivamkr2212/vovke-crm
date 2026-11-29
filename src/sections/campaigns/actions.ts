'use server';

import { revalidatePath } from 'next/cache';
import { redirect } from 'next/navigation';

import { adminWrite } from '@/src/lib/api';
import type { AudiencePreview, CampaignRow } from '@/src/lib/types';

/**
 * Campaigns (RULES M13): written, counted, tried on one member, switched,
 * deleted. Every write goes through the API's own checks — a `{name}` the
 * message cannot fill, a coupon that does not exist, a campaign with no way
 * to reach anybody — and lands on the audit log with the operator's name.
 */

export type CampaignActionState = { ok?: string; error?: string };
export type AudienceState = { error?: string; preview?: AudiencePreview };
export type TestState = { ok?: string; error?: string };

const text = (form: FormData, key: string): string => String(form.get(key) ?? '').trim();
const toggle = (form: FormData, key: string): boolean => form.getAll(key).map(String).pop() === 'on';
const num = (form: FormData, key: string): number | undefined => {
  const value = text(form, key);
  return value === '' || Number.isNaN(Number(value)) ? undefined : Number(value);
};

function changed(id?: string): void {
  revalidatePath('/dashboard/campaigns');
  revalidatePath('/dashboard/automations');
  if (id) revalidatePath(`/dashboard/campaigns/${id}`);
}

/** Who: the broadcast's filters plus what they do in the app. */
function segmentOf(form: FormData): Record<string, unknown> {
  const segment: Record<string, unknown> = {};
  for (const key of ['tier', 'platform'] as const) {
    const value = text(form, key);
    if (value) segment[key] = value;
  }
  for (const key of ['seenWithinDays', 'notSeenForDays'] as const) {
    const value = num(form, key);
    if (value) segment[key] = value;
  }
  if (toggle(form, 'pushableOnly')) segment.pushableOnly = true;

  const behaviour: Record<string, unknown> = {};
  for (const key of ['topArea', 'area', 'screen', 'did', 'didNot'] as const) {
    const value = text(form, `b_${key}`);
    if (value) behaviour[key] = value;
  }
  for (const key of ['areaMinMinutes', 'areaMinOpens', 'screenMinOpens'] as const) {
    const value = num(form, `b_${key}`);
    if (value) behaviour[key] = value;
  }
  if (Object.keys(behaviour).length > 0) {
    behaviour.days = num(form, 'b_days') ?? 14;
    segment.behaviour = behaviour;
  }
  return segment;
}

function campaignBody(form: FormData) {
  const kind = text(form, 'kind') as 'once' | 'daily' | 'weekly';
  const frequency = text(form, 'freq_kind') || 'once';
  return {
    name: text(form, 'name'),
    category: text(form, 'category'),
    title: text(form, 'title'),
    message: text(form, 'message'),
    link: text(form, 'link') || null,
    segment: segmentOf(form),
    schedule: {
      kind,
      hour: Number(text(form, 'hour') || 0),
      ...(kind === 'once' ? { date: text(form, 'date') || null } : {}),
      ...(kind === 'weekly' ? { weekdays: form.getAll('weekday').map(value => Number(value)) } : {}),
    },
    startsOn: kind === 'once' ? null : text(form, 'startsOn') || null,
    endsOn: kind === 'once' ? null : text(form, 'endsOn') || null,
    enabled: toggle(form, 'enabled'),
    channels: { push: toggle(form, 'ch_push'), email: toggle(form, 'ch_email'), banner: toggle(form, 'ch_banner') },
    email: {
      subject: text(form, 'email_subject') || null,
      ctaLabel: text(form, 'email_ctaLabel') || null,
      ctaUrl: text(form, 'email_ctaUrl') || null,
    },
    banner: {
      placement: text(form, 'banner_placement') || 'home',
      ctaLabel: text(form, 'banner_ctaLabel') || 'Open',
      accent: text(form, 'banner_accent') || 'brand',
      emoji: text(form, 'banner_emoji') || '🎁',
      days: num(form, 'banner_days') ?? 7,
    },
    couponCode: text(form, 'couponCode') || null,
    frequency: { kind: frequency, ...(frequency === 'cooldown' ? { days: num(form, 'freq_days') ?? null } : {}) },
    note: text(form, 'note') || undefined,
  };
}

/** Writes a campaign, new or existing. A new one opens on its own page, where its results will be. */
export async function saveCampaign(_previous: CampaignActionState, form: FormData): Promise<CampaignActionState> {
  const id = text(form, 'id');
  const body = campaignBody(form);
  if (!body.name || !body.title || !body.message) return { error: 'A name, a title and a message, all three.' };
  const result = id
    ? await adminWrite<CampaignRow>('PUT', `/admin/campaigns/${encodeURIComponent(id)}`, body)
    : await adminWrite<CampaignRow>('POST', '/admin/campaigns', body);
  if (!result.ok) return { error: result.error };
  changed(result.data.id);
  if (!id) redirect(`/dashboard/campaigns/${encodeURIComponent(result.data.id)}?saved=1`);
  return { ok: `${result.data.name}: ${result.data.state}.` };
}

/** Counts the audience the form describes, before anything is saved. */
export async function previewAudience(_previous: AudienceState, form: FormData): Promise<AudienceState> {
  const result = await adminWrite<AudiencePreview>('POST', '/admin/campaigns/audience', {
    segment: segmentOf(form),
    category: text(form, 'category') || 'offer',
  });
  if (!result.ok) return { error: result.error };
  return { preview: result.data };
}

/** The saved campaign, now, to one member on every channel it uses. */
export async function testCampaign(_previous: TestState, form: FormData): Promise<TestState> {
  const id = text(form, 'id');
  const userId = text(form, 'userId');
  if (!userId) return { error: 'Paste the member id (it starts usr_).' };
  const result = await adminWrite<{ reached: boolean; push: string | null; pushed: boolean; email: string | null; banner: boolean }>(
    'POST',
    `/admin/campaigns/${encodeURIComponent(id)}/test`,
    { userId },
  );
  if (!result.ok) return { error: result.error };
  const reach = result.data;
  const parts = [
    reach.push ? `notification: ${reach.push === 'created' ? (reach.pushed ? 'sent and pushed' : 'in their feed, no push') : reach.push.replace('_', ' ')}` : '',
    reach.email ? `email: ${reach.email.replace('_', ' ')}` : '',
    reach.banner ? 'banner: showing now on their next visit' : '',
  ].filter(Boolean);
  return reach.reached ? { ok: `Sent — ${parts.join(' · ')}.` } : { error: `Nothing reached them — ${parts.join(' · ')}.` };
}

/** On or off, without retyping it: the campaign goes back exactly as it is. */
export async function toggleCampaign(_previous: CampaignActionState, form: FormData): Promise<CampaignActionState> {
  let campaign: CampaignRow;
  try {
    campaign = JSON.parse(text(form, 'campaign')) as CampaignRow;
  } catch {
    return { error: 'Reload the page and try again.' };
  }
  const result = await adminWrite<CampaignRow>('PUT', `/admin/campaigns/${encodeURIComponent(campaign.id)}`, {
    name: campaign.name,
    category: campaign.category,
    title: campaign.title,
    message: campaign.message,
    link: campaign.link,
    segment: campaign.segment,
    schedule: {
      kind: campaign.schedule.kind,
      hour: campaign.schedule.hour,
      ...(campaign.schedule.kind === 'once' ? { date: campaign.schedule.date } : {}),
      ...(campaign.schedule.kind === 'weekly' ? { weekdays: campaign.schedule.weekdays } : {}),
    },
    startsOn: campaign.startsOn,
    endsOn: campaign.endsOn,
    enabled: !campaign.enabled,
    channels: campaign.channels,
    email: campaign.email,
    banner: campaign.banner,
    couponCode: campaign.couponCode,
    frequency: campaign.frequency.kind === 'cooldown' ? campaign.frequency : { kind: campaign.frequency.kind },
  });
  if (!result.ok) return { error: result.error };
  changed(campaign.id);
  return { ok: result.data.enabled ? 'On.' : 'Off — nothing more goes out, and its banners are gone.' };
}

/** Deletes the campaign. What it already sent stays where it is. */
export async function deleteCampaign(_previous: CampaignActionState, form: FormData): Promise<CampaignActionState> {
  const id = text(form, 'id');
  if (text(form, 'confirm') !== 'delete') return { error: 'Type delete to confirm.' };
  const result = await adminWrite<{ deleted: true }>('DELETE', `/admin/campaigns/${encodeURIComponent(id)}`, {
    note: text(form, 'note') || undefined,
  });
  if (!result.ok) return { error: result.error };
  changed();
  redirect('/dashboard/campaigns');
}
