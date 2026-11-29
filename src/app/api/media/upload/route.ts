import type { NextRequest } from 'next/server';

import { adminWrite } from '@/src/lib/api';
import type { MediaAsset, SignedUpload } from '@/src/lib/types';
import { IMAGE_TYPES, MAX_IMAGE_BYTES } from '@/src/sections/media/names';

/**
 * One picture into the library (RULES R18): the body is the file, the query
 * says where it goes — `kind`, `folder`, `filename`, and `replace` when it
 * takes over an image that already has the name.
 *
 * Through this server rather than from the browser to the bucket, for the
 * one reason that cannot be configured away: the panel's CSP says
 * `connect-src 'self'`, so a page here may not PUT to an S3 address at all.
 * This is a route handler rather than a Server Action because actions are
 * dispatched one at a time per browser, and a folder of photos goes up three
 * at once. It takes a picture of at most 5 MB, on the panel's own server —
 * the API's 4.5 MB body limit (RULES R18) is still never in the way, since
 * the API only signs and confirms and the bytes go from here to the bucket.
 *
 * Answers `{ ok: true, asset }`, or `{ ok: false, code, error, existing? }`
 * where `existing` is the image already holding the name.
 */

type Answer =
  | { ok: true; asset: MediaAsset & { replaced?: boolean } }
  | { ok: false; code: string; error: string; existing?: MediaAsset };

const reply = (status: number, body: Answer) =>
  Response.json(body, { status, headers: { 'cache-control': 'no-store' } });

const KINDS = ['shop', 'food', 'plan', 'promo'];

/** The image already holding the name, from a `MEDIA_NAME_TAKEN` refusal. */
function existingOf(details: unknown): MediaAsset | undefined {
  const existing = (details as { existing?: MediaAsset } | null)?.existing;
  return existing && typeof existing === 'object' && typeof existing.id === 'string' ? existing : undefined;
}

export async function POST(request: NextRequest) {
  const query = request.nextUrl.searchParams;
  const kind = query.get('kind') ?? 'shop';
  const filename = (query.get('filename') ?? '').trim();
  const folder = (query.get('folder') ?? '').trim();
  const replace = (query.get('replace') ?? '').trim();
  const contentType = (request.headers.get('content-type') ?? '').split(';')[0].trim().toLowerCase();

  if (!KINDS.includes(kind)) return reply(422, { ok: false, code: 'BAD_KIND', error: 'Pick what the images are for.' });
  if (!filename) return reply(422, { ok: false, code: 'NO_NAME', error: 'The file has no name.' });
  if (!(IMAGE_TYPES as readonly string[]).includes(contentType)) {
    return reply(415, { ok: false, code: 'NOT_AN_IMAGE', error: 'Not a JPEG, PNG or WebP.' });
  }
  const declared = Number(request.headers.get('content-length') ?? '0');
  if (Number.isFinite(declared) && declared > MAX_IMAGE_BYTES) {
    return reply(413, { ok: false, code: 'TOO_BIG', error: 'Over 5 MB — the most one image may be.' });
  }

  const bytes = new Uint8Array(await request.arrayBuffer());
  if (bytes.byteLength === 0) return reply(422, { ok: false, code: 'EMPTY', error: 'The file is empty.' });
  if (bytes.byteLength > MAX_IMAGE_BYTES) {
    return reply(413, { ok: false, code: 'TOO_BIG', error: 'Over 5 MB — the most one image may be.' });
  }

  const where = { kind, filename, ...(folder ? { folder } : {}), ...(replace ? { replace } : {}) };

  const signed = await adminWrite<SignedUpload>('POST', '/admin/media/sign', { ...where, contentType });
  if (!signed.ok) {
    return reply(signed.code === 'MEDIA_NAME_TAKEN' ? 409 : 400, {
      ok: false,
      code: signed.code,
      error: signed.error,
      existing: existingOf(signed.details),
    });
  }

  const put = await fetch(signed.data.uploadUrl, {
    method: 'PUT',
    // Exactly what was signed. Anything else and S3 refuses it, which is the
    // one refusal that cannot be talked out of.
    headers: { 'content-type': signed.data.contentType },
    body: bytes,
    signal: AbortSignal.timeout(120_000),
  }).catch(() => null);
  if (!put?.ok) {
    return reply(502, {
      ok: false,
      code: 'BUCKET_REFUSED',
      error: put
        ? `The bucket refused it (${put.status}). Check the API's AWS keys can write to the bucket.`
        : 'The bucket could not be reached from the panel’s server.',
    });
  }

  const saved = await adminWrite<MediaAsset & { replaced?: boolean }>('POST', '/admin/media', {
    ...where,
    key: signed.data.key,
  });
  if (!saved.ok) {
    return reply(saved.code === 'MEDIA_NAME_TAKEN' ? 409 : 400, {
      ok: false,
      code: saved.code,
      error: saved.error,
      existing: existingOf(saved.details),
    });
  }
  return reply(200, { ok: true, asset: saved.data });
}
