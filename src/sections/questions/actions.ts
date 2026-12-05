'use server';

import { revalidatePath } from 'next/cache';

import { adminWrite } from '@/src/lib/api';
import type { QuestionAnswerResult } from '@/src/lib/types';

export type QuestionActionState = { ok?: string; error?: string };

const text = (form: FormData, key: string): string => String(form.get(key) ?? '').trim();

function changed(itemId: string): void {
  revalidatePath('/dashboard/questions');
  if (itemId) revalidatePath(`/dashboard/catalogue/${encodeURIComponent(itemId)}`);
}

/**
 * Answers a question — which publishes it on the product page — or
 * rewrites an answer already given. The first answer tells the asker.
 */
export async function answerQuestion(_previous: QuestionActionState, form: FormData): Promise<QuestionActionState> {
  const id = text(form, 'id');
  const answer = text(form, 'answer');
  if (answer.length < 2) return { error: 'Write the answer — that is what members read.' };
  const question = text(form, 'question');
  if (question && question.length < 5) return { error: 'The question as published needs at least 5 characters.' };

  const result = await adminWrite<QuestionAnswerResult>('PUT', `/admin/shop/questions/${encodeURIComponent(id)}`, {
    answer,
    answeredBy: text(form, 'answeredBy') || undefined,
    question: question || undefined,
    note: text(form, 'note') || undefined,
  });
  if (!result.ok) return { error: result.error };

  changed(text(form, 'itemId'));
  if (!result.data.first) return { ok: 'Answer changed. The product page shows the new words now.' };
  return {
    ok: result.data.told
      ? 'Answered and published — the member was sent a notification.'
      : 'Answered and published on the product page.',
  };
}

/** Keeps it off the product page — spam, abuse, an order problem for Support. The asker sees it marked. */
export async function rejectQuestion(_previous: QuestionActionState, form: FormData): Promise<QuestionActionState> {
  const id = text(form, 'id');
  const result = await adminWrite<{ id: string }>('POST', `/admin/shop/questions/${encodeURIComponent(id)}/reject`, {
    note: text(form, 'note') || undefined,
  });
  if (!result.ok) return { error: result.error };
  changed(text(form, 'itemId'));
  return { ok: 'Not published. The member sees it marked as not published.' };
}

export async function deleteQuestion(_previous: QuestionActionState, form: FormData): Promise<QuestionActionState> {
  const id = text(form, 'id');
  const result = await adminWrite<{ id: string }>('DELETE', `/admin/shop/questions/${encodeURIComponent(id)}`, {
    note: text(form, 'note') || undefined,
  });
  if (!result.ok) return { error: result.error };
  changed(text(form, 'itemId'));
  return { ok: 'Deleted — gone from the product page and from the member’s list.' };
}

/** A question and answer the team writes itself — “Is it machine washable?” — published at once. */
export async function addProductFaq(_previous: QuestionActionState, form: FormData): Promise<QuestionActionState> {
  const itemId = text(form, 'itemId').toLowerCase();
  if (!itemId) return { error: 'Which product? Type its slug — tee, hoodie.' };
  const question = text(form, 'question');
  const answer = text(form, 'answer');
  if (question.length < 5) return { error: 'The question needs at least 5 characters.' };
  if (answer.length < 2) return { error: 'Write the answer.' };

  const result = await adminWrite<{ id: string }>('POST', `/admin/shop/items/${encodeURIComponent(itemId)}/questions`, {
    question,
    answer,
    answeredBy: text(form, 'answeredBy') || undefined,
    note: text(form, 'note') || undefined,
  });
  if (!result.ok) return { error: result.error };
  changed(itemId);
  return { ok: `Published on ${itemId}.` };
}
