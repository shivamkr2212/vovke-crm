import type { ScriptParam } from '@/src/lib/types';

/**
 * A script's settings, between the form and the API.
 *
 * The form holds every field as what its input holds: a boolean for a
 * switch, a string for everything else, since a number box that is being
 * typed into is a string until it is finished. These turn that into the body
 * the API takes, and back.
 */

export type ParamDraft = Record<string, string | boolean>;

/** What each field starts at: the job's saved value, else the script's default, else empty. */
export function draftOf(params: ScriptParam[], saved: Record<string, unknown> = {}): ParamDraft {
  const draft: ParamDraft = {};
  for (const param of params) {
    const value = param.key in saved ? saved[param.key] : param.default;
    if (param.type === 'boolean') draft[param.key] = value === true;
    else draft[param.key] = value === undefined || value === null ? '' : String(value);
  }
  return draft;
}

/**
 * The body, or what is wrong with it.
 *
 * An empty field is left out rather than sent as empty, so the API fills in
 * the script's default, which is the same thing it does for a key that was
 * never sent.
 */
export function bodyOf(
  params: ScriptParam[],
  draft: ParamDraft,
): { ok: true; params: Record<string, unknown> } | { ok: false; error: string } {
  const body: Record<string, unknown> = {};
  for (const param of params) {
    const raw = draft[param.key];
    if (param.type === 'boolean') {
      body[param.key] = raw === true;
      continue;
    }
    const text = typeof raw === 'string' ? raw.trim() : '';
    if (text === '') {
      if (param.required) return { ok: false, error: `${param.label} is needed.` };
      continue;
    }
    if (param.type === 'number') {
      const value = Number(text);
      if (!Number.isFinite(value)) return { ok: false, error: `${param.label} has to be a number.` };
      if (param.min !== undefined && value < param.min) return { ok: false, error: `${param.label} can't be below ${param.min}.` };
      if (param.max !== undefined && value > param.max) return { ok: false, error: `${param.label} can't be above ${param.max}.` };
      body[param.key] = value;
    } else if (param.type === 'enum') {
      if (param.options && !param.options.some(option => option.value === text)) {
        return { ok: false, error: `${param.label} has to be one of the choices.` };
      }
      body[param.key] = text;
    } else {
      const limit = param.maxLength ?? 200;
      if (text.length > limit) return { ok: false, error: `${param.label} is longer than ${limit} characters.` };
      body[param.key] = text;
    }
  }
  return { ok: true, params: body };
}
