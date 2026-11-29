/**
 * The image library's naming rules, as the panel draws them (RULES R18).
 *
 * The API decides — `nameKeyOf` and `folderPathOf` in vokve-backend's
 * `modules/admin/media.service.ts` are the rules, and these are copies so
 * the panel can say "these two files have the same name" or "this goes in
 * products/shoes" before a single byte is sent. Change one, change both.
 *
 * No imports on purpose: `node --test` runs this file as it is.
 */

export const IMAGE_TYPES = ['image/jpeg', 'image/png', 'image/webp'] as const;
export type ImageType = (typeof IMAGE_TYPES)[number];

/** The most one library image may weigh — the API's `MAX_IMAGE_BYTES`. */
export const MAX_IMAGE_BYTES = 5 * 1024 * 1024;

/** How deep folders go — the API's `MAX_FOLDER_DEPTH`. */
export const MAX_FOLDER_DEPTH = 6;

/** What an image is for — the API's `MEDIA_KINDS`. It only narrows pickers; folders are how images are kept. */
export const MEDIA_KINDS = [
  { value: 'shop', label: 'Shop product' },
  { value: 'food', label: 'Food' },
  { value: 'plan', label: 'Diet plan' },
  { value: 'promo', label: 'Pop-up / ad' },
] as const;

const IMAGE_EXTENSION = /\.(jpe?g|png|webp|gif|avif|heic|heif|bmp|tiff?)$/i;

/** The last part of a path: `shoes/nike-air.jpg` → `nike-air.jpg`. */
export function baseName(value: string): string {
  const parts = value.split(/[\\/]/);
  return (parts[parts.length - 1] ?? '').trim();
}

/**
 * A picture's name as a sheet is matched against it: no folder, no image
 * extension, no case. `Shoes/Nike Air.JPG`, `nike air.jpg` and `nike air`
 * are one name, and the library holds each name once.
 */
export function nameKeyOf(value: string): string {
  return baseName(value)
    .normalize('NFC')
    .replace(/\s+/g, ' ')
    .trim()
    .replace(IMAGE_EXTENSION, '')
    .trim()
    .toLowerCase();
}

function folderSegment(raw: string): string {
  return raw
    .normalize('NFKC')
    .trim()
    .toLowerCase()
    .replace(/\s+/g, '-')
    .replace(/[^\p{L}\p{M}\p{N}._-]+/gu, '-')
    .replace(/-{2,}/g, '-')
    .replace(/^[-.]+|[-.]+$/g, '')
    .slice(0, 60)
    .replace(/[-.]+$/g, '');
}

/** The parts of a folder path as the library writes them: `Products / Shoes` → `['products', 'shoes']`. */
export function folderSegments(raw: string | null | undefined): string[] {
  return String(raw ?? '')
    .split(/[\\/]/)
    .map(folderSegment)
    .filter(Boolean);
}

/** A folder path as the library writes it; '' is the top. */
export function folderPathOf(raw: string | null | undefined): string {
  return folderSegments(raw).join('/');
}

/** `products` + `Shoes` → `products/shoes`. */
export function joinFolder(parent: string, child: string): string {
  return folderPathOf(`${parent}/${child}`);
}

/** What a file is, by its declared type or — where the browser gave none — its ending. */
export function imageTypeOf(file: { name: string; type: string }): ImageType | null {
  const declared = file.type.toLowerCase();
  if ((IMAGE_TYPES as readonly string[]).includes(declared)) return declared as ImageType;
  if (declared && declared !== 'application/octet-stream') return null;
  const ending = /\.([a-z0-9]+)$/i.exec(file.name)?.[1]?.toLowerCase();
  if (ending === 'jpg' || ending === 'jpeg') return 'image/jpeg';
  if (ending === 'png') return 'image/png';
  if (ending === 'webp') return 'image/webp';
  return null;
}

/**
 * The files a computer puts in a folder that nobody uploaded on purpose:
 * `.DS_Store`, `Thumbs.db`, anything hidden, anything inside `__MACOSX`.
 * Left out quietly — reporting each as "not an image" is noise.
 */
export function isSystemFile(path: string): boolean {
  const parts = path.split(/[\\/]/);
  const name = parts[parts.length - 1] ?? '';
  if (parts.some(part => part === '__MACOSX')) return true;
  if (name.startsWith('.')) return true;
  return ['thumbs.db', 'desktop.ini', 'icon\r'].includes(name.toLowerCase());
}

const megabytes = (bytes: number) => `${(bytes / 1024 / 1024).toFixed(bytes >= 10 * 1024 * 1024 ? 0 : 1).replace(/\.0$/, '')} MB`;

/** One file of a batch, ready to go up or with the reason it will not. */
export interface PlannedFile<F> {
  file: F;
  /** The name it is kept under, `nike-air.jpg`. */
  filename: string;
  nameKey: string;
  /** Where it goes, `products/shoes`; '' is the top. */
  folder: string;
  contentType: ImageType | null;
  /** Why it cannot go up; null when it can. */
  problem: string | null;
}

/**
 * A batch, planned before anything is sent.
 *
 * `path` is where the file sat in what was chosen — `Shoes/Running/nike.jpg`
 * for a folder, just `nike.jpg` for loose files — and its folders become
 * library folders under `into`. Two files with one name in the same batch
 * cannot both be kept, so the first wins and the second says why.
 */
export function planUpload<F extends { name: string; size: number; type: string }>(
  entries: { file: F; path: string }[],
  into: string,
  /** The biggest file taken in. Bigger than the 5 MB the library keeps where the panel will shrink it first. */
  maxBytes: number = MAX_IMAGE_BYTES,
): { planned: PlannedFile<F>[]; ignored: number } {
  const planned: PlannedFile<F>[] = [];
  const seen = new Map<string, string>();
  let ignored = 0;

  for (const { file, path } of entries) {
    if (isSystemFile(path || file.name)) {
      ignored += 1;
      continue;
    }
    const where = (path || file.name).split(/[\\/]/).slice(0, -1).join('/');
    const segments = folderSegments(`${into}/${where}`);
    const filename = baseName(file.name);
    const nameKey = nameKeyOf(filename);
    const contentType = imageTypeOf(file);
    const shown = where ? `${where}/${filename}` : filename;

    let problem: string | null = null;
    if (!contentType) problem = 'Not a JPEG, PNG or WebP.';
    else if (file.size > maxBytes) problem = `${megabytes(file.size)} — the most is ${megabytes(maxBytes)}.`;
    else if (file.size === 0) problem = 'The file is empty.';
    else if (!nameKey) problem = 'The file needs a name, not only an extension.';
    else if (segments.length > MAX_FOLDER_DEPTH) problem = `Folders go ${MAX_FOLDER_DEPTH} deep at most.`;
    else if (seen.has(nameKey)) problem = `Same name as ${seen.get(nameKey)} in this upload — every name is used once.`;

    if (!problem) seen.set(nameKey, shown);
    planned.push({ file, filename, nameKey, folder: segments.join('/'), contentType, problem });
  }

  return { planned, ignored };
}

/** `1.2 MB`, `640 KB` — a file's weight as a person reads it. */
export function sizeLabel(bytes: number): string {
  if (bytes >= 1024 * 1024) return `${(bytes / 1024 / 1024).toFixed(1).replace(/\.0$/, '')} MB`;
  return `${Math.max(1, Math.round(bytes / 1024))} KB`;
}

// ─── Size rules ───────────────────────────────────────────────────────────

/**
 * The shape and size a picture must have, by what it is for — the API's
 * `MEDIA_SPECS`. Square for both: a product is drawn as a landscape tile on a
 * shelf, a portrait page and a square in the basket; a food as a circle. A
 * square with the subject in the middle loses only its edges in each.
 *
 * `fix` is what the panel does to a picture of the wrong shape unless told
 * otherwise: a product keeps all of itself on white edges (`fit`), a food
 * fills its circle (`crop`).
 */
export interface ImageSpec {
  label: string;
  minSide: number;
  target: number;
  fix: 'fit' | 'crop';
  /** One line for the upload box. */
  hint: string;
}

export const IMAGE_SPECS: Record<string, ImageSpec | undefined> = {
  shop: {
    label: 'A product photo',
    minSide: 600,
    target: 1080,
    fix: 'fit',
    hint: 'Product photos: square, at least 600 × 600 (1080 × 1080 is best), the product in the middle with some space around it — shelves crop the top and bottom, the product page the sides.',
  },
  food: {
    label: 'A food photo',
    minSide: 300,
    target: 800,
    fix: 'crop',
    hint: 'Food photos: square, at least 300 × 300 (800 × 800 is best), the food in the middle — the app shows them in a circle.',
  },
};

/** The raw file the panel will take in for a kind with a rule: it shrinks it before sending. */
export const MAX_RAW_BYTES = 40 * 1024 * 1024;

const SQUARE_TOLERANCE = 0.02;

/** A picture's width and height from its first bytes (PNG, JPEG, WebP), or null. The API reads it the same way. */
export function readImageSize(bytes: Uint8Array): { width: number; height: number } | null {
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  const ascii = (from: number, to: number) => String.fromCharCode(...bytes.subarray(from, to));
  if (bytes.length >= 24 && bytes[0] === 0x89 && ascii(1, 4) === 'PNG') {
    return { width: view.getUint32(16), height: view.getUint32(20) };
  }
  if (bytes.length >= 16 && ascii(0, 4) === 'RIFF' && ascii(8, 12) === 'WEBP') {
    const chunk = ascii(12, 16);
    const u24 = (at: number) => bytes[at] | (bytes[at + 1] << 8) | (bytes[at + 2] << 16);
    if (chunk === 'VP8X' && bytes.length >= 30) return { width: u24(24) + 1, height: u24(27) + 1 };
    if (chunk === 'VP8 ' && bytes.length >= 30) {
      return { width: view.getUint16(26, true) & 0x3fff, height: view.getUint16(28, true) & 0x3fff };
    }
    if (chunk === 'VP8L' && bytes.length >= 25) {
      const bits = view.getUint32(21, true);
      return { width: (bits & 0x3fff) + 1, height: ((bits >>> 14) & 0x3fff) + 1 };
    }
    return null;
  }
  if (bytes.length >= 4 && bytes[0] === 0xff && bytes[1] === 0xd8) {
    let at = 2;
    while (at + 9 < bytes.length) {
      if (bytes[at] !== 0xff) return null;
      const marker = bytes[at + 1];
      if (marker === 0xff) {
        at += 1;
        continue;
      }
      if (marker === 0xd8 || marker === 0x01 || (marker >= 0xd0 && marker <= 0xd7)) {
        at += 2;
        continue;
      }
      const length = view.getUint16(at + 2);
      if (marker >= 0xc0 && marker <= 0xcf && marker !== 0xc4 && marker !== 0xc8 && marker !== 0xcc) {
        return { width: view.getUint16(at + 7), height: view.getUint16(at + 5) };
      }
      if (marker === 0xda || marker === 0xd9) return null;
      at += 2 + length;
    }
  }
  return null;
}

/**
 * What a picture needs before it can go up for this kind:
 *
 *  - `ok` — send it as it is;
 *  - `shrink` — the right shape, but heavier or larger than any screen
 *    needs: made `target` × `target` on the way, without a question;
 *  - `reshape` — not square: fixed on the way (white edges or a centre
 *    crop), or skipped, as the operator chooses;
 *  - `small` — too small to look sharp, which no fixing mends: refused.
 */
export type SizeVerdict =
  | { kind: 'ok' }
  | { kind: 'shrink' }
  | { kind: 'reshape'; width: number; height: number }
  | { kind: 'small'; problem: string };

export function judgeSize(spec: ImageSpec, size: { width: number; height: number }, bytes: number): SizeVerdict {
  const { width, height } = size;
  const square = Math.abs(width / height - 1) <= SQUARE_TOLERANCE;
  if (Math.max(width, height) < spec.minSide || (square && Math.min(width, height) < spec.minSide)) {
    return {
      kind: 'small',
      problem: `${width} × ${height} — ${spec.label.toLowerCase()} needs at least ${spec.minSide} × ${spec.minSide}, or it looks blurred.`,
    };
  }
  if (!square) return { kind: 'reshape', width, height };
  if (bytes > MAX_IMAGE_BYTES || Math.max(width, height) > spec.target * 2) return { kind: 'shrink' };
  return { kind: 'ok' };
}

/** `Bottle-750.PNG` → `Bottle-750.jpg`: the name a re-drawn picture goes up under (it is always a JPEG). */
export function asJpegName(filename: string): string {
  return `${baseName(filename).replace(IMAGE_EXTENSION, '')}.jpg`;
}
