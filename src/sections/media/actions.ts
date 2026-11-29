'use server';

import { revalidatePath } from 'next/cache';

import { paths } from '@/src/layout/paths';
import { adminWrite } from '@/src/lib/api';
import type { MediaAsset } from '@/src/lib/types';

/**
 * The image library's writes, other than the upload itself (RULES R18).
 *
 * The upload is `/api/media/upload`, a route handler: Server Actions are
 * dispatched one at a time per browser, and a folder of photos goes up a
 * few at once. Everything here is one press at a time anyway.
 */

type Fail = { error: string };

const library = () => revalidatePath(paths.dashboard.media);

/** Which of these names the library already holds — asked once, before a batch goes up. */
export async function takenNames(
  names: string[],
): Promise<{ taken: { name: string; existing: MediaAsset }[] } | Fail> {
  const taken: { name: string; existing: MediaAsset }[] = [];
  for (let at = 0; at < names.length; at += 2000) {
    const result = await adminWrite<{ taken: { name: string; existing: MediaAsset }[] }>('POST', '/admin/media/names', {
      names: names.slice(at, at + 2000),
    });
    if (!result.ok) return { error: result.error };
    taken.push(...result.data.taken);
  }
  return { taken };
}

/** Makes a folder, and any above it that are missing. */
export async function makeFolder(path: string): Promise<{ path: string; created: boolean } | Fail> {
  const result = await adminWrite<{ path: string; created: boolean }>('POST', '/admin/media/folders', { path });
  if (!result.ok) return { error: result.error };
  library();
  return { path: result.data.path, created: result.data.created };
}

/** Removes an empty folder. The API refuses one with anything in it, and says what. */
export async function removeFolder(path: string): Promise<{ parent: string } | Fail> {
  const result = await adminWrite<{ parent: string }>('POST', '/admin/media/folders/remove', { path });
  if (!result.ok) return { error: result.error };
  library();
  return { parent: result.data.parent };
}

/** Files images in another folder. Their names and addresses do not change. */
export async function moveImages(ids: string[], folder: string): Promise<{ moved: number; folder: string } | Fail> {
  const result = await adminWrite<{ moved: number; folder: string }>('POST', '/admin/media/move', { ids, folder });
  if (!result.ok) return { error: result.error };
  library();
  return result.data;
}

/** Deletes several. One still shown on a product, food or pop-up is kept, and named. */
export async function removeImages(
  ids: string[],
): Promise<{ deleted: string[]; blocked: { id: string; filename: string | null; reason: string }[] } | Fail> {
  const deleted: string[] = [];
  const blocked: { id: string; filename: string | null; reason: string }[] = [];
  for (let at = 0; at < ids.length; at += 200) {
    const result = await adminWrite<{ deleted: string[]; blocked: typeof blocked }>('POST', '/admin/media/remove', {
      ids: ids.slice(at, at + 200),
    });
    if (!result.ok) return { error: result.error };
    deleted.push(...result.data.deleted);
    blocked.push(...result.data.blocked);
  }
  library();
  return { deleted, blocked };
}

/**
 * Renames one, moves it, or puts it on another shelf. The name is what a
 * sheet matches, so a name another image holds is refused; the URL never
 * changes, so nothing already showing it breaks.
 */
export async function updateImage(
  id: string,
  patch: { filename?: string; kind?: string; folder?: string },
): Promise<{ asset: MediaAsset } | Fail> {
  const result = await adminWrite<MediaAsset>('PUT', `/admin/media/${encodeURIComponent(id)}`, patch);
  if (!result.ok) return { error: result.error };
  library();
  return { asset: result.data };
}
