'use server';

import { revalidatePath } from 'next/cache';

import { adminWrite } from '@/src/lib/api';
import type { AutomationPreview, AutomationRow } from '@/src/lib/types';

/**
 * The automated messages (RULES M11). Scheduled messages are written on
 * the Campaigns page now (`sections/campaigns/actions.ts`).
 *
 * Every write here changes what the server sends on its own, every day, to
 * everybody it applies to — so each one goes through the API's own checks
 * (a `{name}` the message cannot fill, a slot with no live line, a cap out
 * of range) and lands on the audit log with the operator's name.
 */

export type AutomationActionState = { ok?: string; error?: string; preview?: AutomationPreview };

const text = (form: FormData, key: string): string => String(form.get(key) ?? '').trim();
const toggle = (form: FormData, key: string): boolean => form.getAll(key).map(String).pop() === 'on';

function changed(): void {
  revalidatePath('/dashboard/automations');
}

function json<T>(form: FormData, key: string): T | null {
  try {
    return JSON.parse(text(form, key)) as T;
  } catch {
    return null;
  }
}

/** The rules over every automation: the master switch, the daily cap, who counts as active. */
export async function saveAutomationSettings(
  _previous: AutomationActionState,
  form: FormData,
): Promise<AutomationActionState> {
  const result = await adminWrite<{ enabled: boolean; maxPerDay: number; activeWithinDays: number }>(
    'PUT',
    '/admin/automations/settings',
    {
      enabled: toggle(form, 'enabled'),
      maxPerDay: Number(text(form, 'maxPerDay')),
      activeWithinDays: Number(text(form, 'activeWithinDays')),
      note: text(form, 'note') || undefined,
    },
  );
  if (!result.ok) return { error: result.error };
  changed();
  const { enabled, maxPerDay, activeWithinDays } = result.data;
  return {
    ok: enabled
      ? `On. At most ${maxPerDay} a member a day; the daily ones go to members seen in the last ${activeWithinDays} days.`
      : 'Every automation and scheduled message is stopped.',
  };
}

/** One automation: on or off, its hour and days, its knobs and its words. */
export async function saveAutomation(_previous: AutomationActionState, form: FormData): Promise<AutomationActionState> {
  const key = text(form, 'key');
  const templates = json<AutomationRow['templates']>(form, 'templates');
  const params = json<Record<string, unknown>>(form, 'params');
  const weekdays = form.getAll('weekday').map(value => Number(value));
  if (!templates) return { error: 'The lines could not be read — reload the page and try again.' };

  const hour = text(form, 'hour');
  const result = await adminWrite<AutomationRow>('PUT', `/admin/automations/${encodeURIComponent(key)}`, {
    enabled: toggle(form, 'enabled'),
    ...(hour !== '' ? { hour: Number(hour) } : {}),
    ...(weekdays.length > 0 ? { weekdays } : {}),
    ...(params && Object.keys(params).length > 0 ? { params } : {}),
    templates,
    note: text(form, 'note') || undefined,
  });
  if (!result.ok) return { error: result.error };
  changed();
  const saved = result.data;
  const live = saved.templates.filter(template => template.active).length;
  return { ok: `${saved.label}: ${saved.enabled ? 'on' : 'off'}, ${live} live line${live === 1 ? '' : 's'}.` };
}

/** Back to the code's own hour, days and words. */
export async function resetAutomation(_previous: AutomationActionState, form: FormData): Promise<AutomationActionState> {
  const key = text(form, 'key');
  if (text(form, 'confirm') !== 'reset') return { error: 'Type reset to confirm.' };
  const result = await adminWrite<AutomationRow>('DELETE', `/admin/automations/${encodeURIComponent(key)}`);
  if (!result.ok) return { error: result.error };
  changed();
  return { ok: `${result.data.label} is back on the defaults.` };
}

/** What it would say to one member, from their own figures — and, if asked, sends them that. */
export async function tryAutomation(_previous: AutomationActionState, form: FormData): Promise<AutomationActionState> {
  const key = text(form, 'key');
  const userId = text(form, 'userId');
  if (!userId) return { error: 'Which member? Paste their id from Members.' };
  const send = text(form, 'intent') === 'send';
  const result = await adminWrite<AutomationPreview>('POST', `/admin/automations/${encodeURIComponent(key)}/preview`, {
    userId,
    send,
  });
  if (!result.ok) return { error: result.error };
  const preview = result.data;
  if (send) {
    changed();
    return {
      preview,
      ok: preview.sent
        ? `Sent to that member (${preview.sent.push === 'sent' ? 'pushed' : `not pushed: ${preview.sent.push.replace(/_/g, ' ')}`}).`
        : 'Nothing was sent.',
    };
  }
  return { preview };
}
