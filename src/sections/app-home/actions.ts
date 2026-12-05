'use server';

import { revalidatePath } from 'next/cache';

import { adminWrite } from '@/src/lib/api';
import type { AppConfigView } from '@/src/lib/types';

import { HOME_TITLE_MAX, blockOf, rowsOf, rowsToSave } from './blocks';

export type HomeActionState = { ok?: string; error?: string };

const PAGE = '/dashboard/app-home';

/**
 * Saves Home's whole layout at once (RULES P23) — the order, the switches
 * and the headings are one list, and a list half-saved would be an order
 * nobody chose. The API checks it against the blocks a build can draw.
 */
export async function saveHomeLayout(_previous: HomeActionState, form: FormData): Promise<HomeActionState> {
  let parsed: unknown;
  try {
    parsed = JSON.parse(String(form.get('sections') ?? '[]'));
  } catch {
    return { error: 'The layout could not be read. Reload the page and try again.' };
  }
  const rows = rowsToSave(rowsOf(parsed));
  if (rows.length === 0) return { error: 'There are no blocks to save. Reload the page and try again.' };
  const long = rows.find(row => (row.title ?? '').length > HOME_TITLE_MAX);
  if (long) return { error: `The heading for ${blockOf(long.id).label} is longer than ${HOME_TITLE_MAX} characters.` };

  const result = await adminWrite<AppConfigView>('PUT', '/admin/config', {
    set: { 'home.sections': rows },
    note: 'App home: layout',
  });
  if (!result.ok) return { error: result.error };

  revalidatePath(PAGE);
  revalidatePath('/dashboard/config');
  const on = rows.filter(row => row.enabled).length;
  return { ok: `Saved — ${on} of ${rows.length} blocks on. Phones show the new Home the next time it opens; no update needed.` };
}

/** Back to the layout the code ships — `$unset`, so it follows the code from now on. */
export async function resetHomeLayout(): Promise<HomeActionState> {
  const result = await adminWrite<AppConfigView>('PUT', '/admin/config', {
    reset: ['home.sections'],
    note: 'App home: back to the default layout',
  });
  if (!result.ok) return { error: result.error };

  revalidatePath(PAGE);
  revalidatePath('/dashboard/config');
  return { ok: 'Home is back to the default layout.' };
}
