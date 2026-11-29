'use server';

import { revalidatePath } from 'next/cache';
import { redirect, unstable_rethrow } from 'next/navigation';

import { adminGet, adminWrite } from '@/src/lib/api';
import type { PopupExplain, PopupRow, PopupSettings } from '@/src/lib/types';

/**
 * App-open pop-ups (RULES M14): written, switched, ordered, copied, tried on
 * one phone, explained, deleted. Every write goes through the API's own
 * checks — a picture pop-up with no picture, a link the app could not open,
 * a coupon that does not exist — and lands on the audit log with the
 * operator's name.
 */

export type PopupActionState = { ok?: string; error?: string; fields?: Record<string, string> };
export type ExplainState = { error?: string; result?: PopupExplain };

const text = (form: FormData, key: string): string => String(form.get(key) ?? '').trim();

function changed(id?: string): void {
  revalidatePath('/dashboard/popups');
  if (id) revalidatePath(`/dashboard/popups/${id}`);
}

/** The API's field-by-field refusal, as `path → message`, for the editor to mark the box. */
function fieldsOf(details: unknown): Record<string, string> | undefined {
  if (!details || typeof details !== 'object') return undefined;
  const out: Record<string, string> = {};
  for (const [key, value] of Object.entries(details as Record<string, unknown>)) {
    if (typeof value === 'string') out[key] = value;
    else if (Array.isArray(value) && typeof value[0] === 'string') out[key] = value[0];
  }
  return Object.keys(out).length > 0 ? out : undefined;
}

/**
 * Writes a pop-up, new or existing. The editor sends the whole draft as one
 * JSON field — it is the same object its preview draws, so what is saved is
 * exactly what the operator was looking at.
 */
export async function savePopup(_previous: PopupActionState, form: FormData): Promise<PopupActionState> {
  const id = text(form, 'id');
  let body: Record<string, unknown>;
  try {
    body = JSON.parse(text(form, 'payload')) as Record<string, unknown>;
  } catch {
    return { error: 'Reload the page and try again.' };
  }
  const result = id
    ? await adminWrite<PopupRow>('PUT', `/admin/popups/${encodeURIComponent(id)}`, body)
    : await adminWrite<PopupRow>('POST', '/admin/popups', body);
  if (!result.ok) return { error: result.error, fields: fieldsOf(result.details) };
  changed(result.data.id);
  if (!id) redirect(`/dashboard/popups/${encodeURIComponent(result.data.id)}?saved=1`);
  return { ok: `Saved — ${result.data.state === 'live' ? 'live now' : result.data.state}.` };
}

/** On or off, without retyping it. Off leaves the very next app open. */
export async function switchPopup(_previous: PopupActionState, form: FormData): Promise<PopupActionState> {
  const id = text(form, 'id');
  const enabled = text(form, 'enabled') === 'true';
  const result = await adminWrite<PopupRow>('PUT', `/admin/popups/${encodeURIComponent(id)}/switch`, { enabled });
  if (!result.ok) return { error: result.error };
  changed(id);
  return { ok: enabled ? `On — ${result.data.state === 'live' ? 'live now' : result.data.state}.` : 'Off — no member sees it from their next open.' };
}

/** Moves one up or down the order; the order is the order they show in. */
export async function movePopup(_previous: PopupActionState, form: FormData): Promise<PopupActionState> {
  const id = text(form, 'id');
  const direction = text(form, 'direction');
  let order: string[];
  try {
    order = JSON.parse(text(form, 'order')) as string[];
  } catch {
    return { error: 'Reload the page and try again.' };
  }
  const at = order.indexOf(id);
  const to = direction === 'up' ? at - 1 : direction === 'top' ? 0 : at + 1;
  if (at < 0 || to < 0 || to >= order.length) return {};
  const next = [...order];
  next.splice(at, 1);
  next.splice(to, 0, id);
  const result = await adminWrite('PUT', '/admin/popups/order', { ids: next });
  if (!result.ok) return { error: result.error };
  changed();
  return { ok: 'Order saved.' };
}

/** A copy, switched off, with no figures — opened at once to be changed. */
export async function duplicatePopup(_previous: PopupActionState, form: FormData): Promise<PopupActionState> {
  const id = text(form, 'id');
  const result = await adminWrite<PopupRow>('POST', `/admin/popups/${encodeURIComponent(id)}/duplicate`);
  if (!result.ok) return { error: result.error };
  changed();
  redirect(`/dashboard/popups/${encodeURIComponent(result.data.id)}?copied=1`);
}

/** Deletes it and what it counted. Typing "delete" is the confirmation. */
export async function deletePopup(_previous: PopupActionState, form: FormData): Promise<PopupActionState> {
  const id = text(form, 'id');
  if (text(form, 'confirm').toLowerCase() !== 'delete') return { error: 'Type delete to confirm.' };
  const result = await adminWrite<{ deleted: true }>('DELETE', `/admin/popups/${encodeURIComponent(id)}`, {
    note: text(form, 'note') || undefined,
  });
  if (!result.ok) return { error: result.error };
  changed();
  redirect('/dashboard/popups');
}

/** The rules over every pop-up. */
export async function savePopupSettings(_previous: PopupActionState, form: FormData): Promise<PopupActionState> {
  const number = (key: string) => Number(text(form, key) || 0);
  const body: Partial<PopupSettings> & { note?: string } = {
    enabled: form.getAll('enabled').map(String).pop() === 'on',
    mode: text(form, 'mode') as PopupSettings['mode'],
    maxPerOpen: number('maxPerOpen'),
    autoAdvanceSeconds: number('autoAdvanceSeconds'),
    minMinutesBetween: number('minMinutesBetween'),
    resumeAfterMinutes: number('resumeAfterMinutes'),
    newMemberQuietHours: number('newMemberQuietHours'),
    note: text(form, 'note') || undefined,
  };
  const result = await adminWrite<PopupSettings>('PUT', '/admin/popups/settings', body);
  if (!result.ok) return { error: result.error };
  changed();
  return { ok: result.data.enabled ? 'Saved.' : 'Saved — pop-ups are off for everyone.' };
}

/** Puts it on one member's next app open, for an hour, past every rule. */
export async function testPopup(_previous: PopupActionState, form: FormData): Promise<PopupActionState> {
  const id = text(form, 'id');
  const identifier = text(form, 'identifier');
  if (identifier.length < 3) return { error: 'An email, phone or member id (usr_…).' };
  const result = await adminWrite<{ member: { name: string; email: string | null }; until: string }>(
    'POST',
    `/admin/popups/${encodeURIComponent(id)}/test`,
    { identifier },
  );
  if (!result.ok) return { error: result.error };
  const who = result.data.member.name || result.data.member.email || 'They';
  return {
    ok: `${who} will see it on their next app open within the hour — close VOKVE fully on that phone and open it again. It counts nowhere.`,
  };
}

/** Would this member see it now — and if not, which rule stops it. */
export async function explainPopup(_previous: ExplainState, form: FormData): Promise<ExplainState> {
  const id = text(form, 'id');
  const identifier = text(form, 'identifier');
  if (identifier.length < 3) return { error: 'An email, phone or member id (usr_…).' };
  try {
    return { result: await adminGet<PopupExplain>(`/admin/popups/${encodeURIComponent(id)}/explain`, { identifier }) };
  } catch (error) {
    // A signed-out or forbidden panel is sent where it belongs, not told here.
    unstable_rethrow(error);
    return { error: error instanceof Error ? error.message : 'Could not ask.' };
  }
}
