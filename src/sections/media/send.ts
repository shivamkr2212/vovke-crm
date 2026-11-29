import type { MediaAsset } from '@/src/lib/types';

import {
  IMAGE_SPECS,
  MAX_IMAGE_BYTES,
  MAX_RAW_BYTES,
  asJpegName,
  imageTypeOf,
  judgeSize,
  readImageSize,
  sizeLabel,
  type ImageSpec,
} from './names';

/**
 * Getting pictures from the operator's machine to the library (RULES R18).
 *
 * Browser-only helpers: one file up through `/api/media/upload` with its
 * progress, and the files out of whatever was chosen or dropped — loose
 * files, or whole folders with the folders inside them.
 */

export type UploadAnswer =
  | { ok: true; asset: MediaAsset & { replaced?: boolean } }
  | { ok: false; code: string; error: string; existing?: MediaAsset; status: number };

export interface SendTarget {
  kind: string;
  filename: string;
  folder: string;
  contentType: string;
  /** The image whose picture this takes over, keeping its name. */
  replace?: string | null;
  /** How to redraw the file before it goes, where it is the wrong shape or size. */
  fix?: Fix | null;
}

/** White edges round the whole picture, a centre crop, or the right shape made smaller. */
export type Fix = 'fit' | 'crop' | 'shrink';

/** What a fixed picture says in the upload list. */
export const FIX_NOTE: Record<Fix, string> = {
  fit: 'Made square — white edges added',
  crop: 'Made square — edges cropped',
  shrink: 'Made smaller for the app',
};

/** A file's width and height from its header — no decoding, so a folder of photos is checked in a moment. */
export async function sizeOfFile(file: Blob): Promise<{ width: number; height: number } | null> {
  const head = new Uint8Array(await file.slice(0, 512 * 1024).arrayBuffer());
  return readImageSize(head);
}

/**
 * Redraws a picture square, as a JPEG, at the size the app wants.
 *
 * `fit` keeps all of it on white — a product's edges are part of the
 * product. `crop` fills the square from the middle — a food is shown in a
 * circle, and white corners would show as a white ring. `shrink` is a
 * square that is only too large, drawn whole at `target`. Never larger
 * than the picture had to give (no blurry upscaling past the rule's own
 * floor), never smaller than the floor the API checks. The browser applies
 * a phone photo's EXIF rotation as it decodes, so the result is upright.
 */
export async function reshapeImage(file: Blob, spec: ImageSpec, fix: Fix): Promise<Blob> {
  const bitmap = await createImageBitmap(file);
  try {
    const { width, height } = bitmap;
    const clamp = (value: number) => Math.round(Math.min(spec.target, Math.max(spec.minSide, value)));
    const side = fix === 'crop' ? clamp(Math.min(width, height)) : clamp(Math.max(width, height));
    const scale = fix === 'crop' ? Math.max(side / width, side / height) : Math.min(side / width, side / height);
    const canvas = document.createElement('canvas');
    canvas.width = side;
    canvas.height = side;
    const context = canvas.getContext('2d');
    if (!context) throw new Error('No canvas');
    context.fillStyle = '#ffffff';
    context.fillRect(0, 0, side, side);
    context.imageSmoothingEnabled = true;
    context.imageSmoothingQuality = 'high';
    const drawn = { width: width * scale, height: height * scale };
    context.drawImage(bitmap, (side - drawn.width) / 2, (side - drawn.height) / 2, drawn.width, drawn.height);
    return await new Promise<Blob>((resolve, reject) =>
      canvas.toBlob(blob => (blob ? resolve(blob) : reject(new Error('Could not encode'))), 'image/jpeg', 0.9),
    );
  } finally {
    bitmap.close();
  }
}

/** `sendImage`, redrawing the file first where the target says so. */
export async function sendFixed(
  file: Blob,
  target: SendTarget,
  handlers: { onProgress?: (share: number) => void; onSent?: () => void } = {},
): Promise<UploadAnswer> {
  const spec = IMAGE_SPECS[target.kind];
  if (!target.fix || !spec) return sendImage(file, target, handlers);
  let ready: Blob;
  try {
    ready = await reshapeImage(file, spec, target.fix);
  } catch {
    return {
      ok: false,
      status: 422,
      code: 'UNREADABLE',
      error: 'This picture could not be redrawn here. Open it, save it again as a JPEG, and upload that.',
    };
  }
  return sendImage(ready, target, handlers);
}

/** One picture made ready for a kind: as it is, fixed (and said so), or refused with the reason. */
export type Prepared =
  | { ok: true; file: Blob; filename: string; contentType: string; fix: Fix | null }
  | { ok: false; problem: string };

/**
 * One file, checked against its kind's rule and fixed the default way where
 * it can be — for the single-picture uploads (a food's photo, a picture
 * being replaced), where a question would be more trouble than the answer.
 * A folder of photos asks instead (`uploads.tsx`).
 */
export async function prepareImage(file: File, kind: string): Promise<Prepared> {
  const type = imageTypeOf(file);
  if (!type) return { ok: false, problem: 'Not a JPEG, PNG or WebP.' };
  const spec = IMAGE_SPECS[kind];
  const tooBig = (most: number) => ({ ok: false as const, problem: `${sizeLabel(file.size)} — the most is ${sizeLabel(most)}.` });
  if (!spec) return file.size > MAX_IMAGE_BYTES ? tooBig(MAX_IMAGE_BYTES) : { ok: true, file, filename: file.name, contentType: type, fix: null };
  if (file.size > MAX_RAW_BYTES) return tooBig(MAX_RAW_BYTES);

  const size = await sizeOfFile(file);
  if (!size) {
    return file.size > MAX_IMAGE_BYTES ? tooBig(MAX_IMAGE_BYTES) : { ok: true, file, filename: file.name, contentType: type, fix: null };
  }
  const verdict = judgeSize(spec, size, file.size);
  if (verdict.kind === 'small') return { ok: false, problem: verdict.problem };
  if (verdict.kind === 'ok') return { ok: true, file, filename: file.name, contentType: type, fix: null };
  const fix: Fix = verdict.kind === 'shrink' ? 'shrink' : spec.fix;
  return { ok: true, file, filename: asJpegName(file.name), contentType: 'image/jpeg', fix };
}


/**
 * Sends one file. `onProgress` is the share sent so far, 0 to 1; once the
 * last byte is out the server still has the bucket and the API to talk to,
 * which is `onSent`.
 *
 * XMLHttpRequest rather than fetch for one reason: fetch cannot report how
 * much of an upload has gone, and a five-megabyte photo on a shop's Wi-Fi is
 * long enough to look stuck without a bar.
 */
export function sendImage(
  file: Blob,
  target: SendTarget,
  handlers: { onProgress?: (share: number) => void; onSent?: () => void } = {},
): Promise<UploadAnswer> {
  return new Promise(resolve => {
    const params = new URLSearchParams({ kind: target.kind, filename: target.filename });
    if (target.folder) params.set('folder', target.folder);
    if (target.replace) params.set('replace', target.replace);

    const xhr = new XMLHttpRequest();
    xhr.open('POST', `/api/media/upload?${params.toString()}`);
    xhr.setRequestHeader('content-type', target.contentType);
    xhr.responseType = 'text';
    xhr.upload.onprogress = event => {
      if (event.lengthComputable && event.total > 0) handlers.onProgress?.(event.loaded / event.total);
    };
    xhr.upload.onload = () => handlers.onSent?.();
    xhr.onload = () => {
      let body: Record<string, unknown> | null = null;
      try {
        body = JSON.parse(xhr.responseText) as Record<string, unknown>;
      } catch {
        body = null;
      }
      if (xhr.status >= 200 && xhr.status < 300 && body?.ok === true) {
        resolve({ ok: true, asset: body.asset as MediaAsset });
        return;
      }
      resolve({
        ok: false,
        status: xhr.status,
        code: typeof body?.code === 'string' ? body.code : `HTTP_${xhr.status}`,
        error:
          typeof body?.error === 'string'
            ? body.error
            : xhr.status === 429
              ? 'Too many uploads at once — it will try again.'
              : `The panel answered ${xhr.status}.`,
        existing: (body?.existing as MediaAsset | undefined) ?? undefined,
      });
    };
    xhr.onerror = () => resolve({ ok: false, status: 0, code: 'NETWORK', error: 'The connection dropped.' });
    xhr.ontimeout = () => resolve({ ok: false, status: 0, code: 'NETWORK', error: 'It took too long.' });
    xhr.timeout = 180_000;
    xhr.send(file);
  });
}

/** A file and where it sat in what was chosen: `Shoes/Running/nike.jpg`, or just `nike.jpg`. */
export interface ChosenFile {
  file: File;
  path: string;
}

/** What a file picker gave — a folder picker fills in each file's `webkitRelativePath`. */
export function chosenFromInput(files: FileList | null): ChosenFile[] {
  return Array.from(files ?? []).map(file => ({ file, path: file.webkitRelativePath || file.name }));
}

function readAll(reader: FileSystemDirectoryReader): Promise<FileSystemEntry[]> {
  // `readEntries` hands back a hundred at a time and an empty list at the end.
  return new Promise((resolve, reject) => {
    const all: FileSystemEntry[] = [];
    const next = () =>
      reader.readEntries(batch => {
        if (batch.length === 0) resolve(all);
        else {
          all.push(...batch);
          next();
        }
      }, reject);
    next();
  });
}

async function walk(entry: FileSystemEntry, into: ChosenFile[]): Promise<void> {
  if (entry.isFile) {
    const file = await new Promise<File>((resolve, reject) => (entry as FileSystemFileEntry).file(resolve, reject));
    into.push({ file, path: entry.fullPath.replace(/^\/+/, '') || file.name });
    return;
  }
  if (entry.isDirectory) {
    const children = await readAll((entry as FileSystemDirectoryEntry).createReader());
    for (const child of children) {
      await walk(child, into);
    }
  }
}

/**
 * What was dropped, folders opened all the way down.
 *
 * The entries have to be taken out of the event before anything is
 * awaited — the browser empties a drop's `DataTransfer` as soon as the
 * handler returns — so this reads them synchronously and walks them after.
 */
export function chosenFromDrop(data: DataTransfer | null): Promise<ChosenFile[]> {
  if (!data) return Promise.resolve([]);
  const entries = Array.from(data.items ?? [])
    .filter(item => item.kind === 'file')
    .map(item => item.webkitGetAsEntry?.() ?? null);
  if (entries.length === 0 || entries.some(entry => entry === null)) {
    return Promise.resolve(Array.from(data.files ?? []).map(file => ({ file, path: file.name })));
  }
  return (async () => {
    const found: ChosenFile[] = [];
    for (const entry of entries) {
      await walk(entry!, found);
    }
    return found;
  })();
}
