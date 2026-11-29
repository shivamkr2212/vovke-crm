import { adminGet } from '@/src/lib/api';
import type { MediaPage, MediaTree } from '@/src/lib/types';

import { MediaBrowser } from './browser';
import { MEDIA_KINDS, folderPathOf } from './names';

/** How many pictures a page of a folder shows. */
const PAGE = 120;

/**
 * Every picture the catalogue can draw, and the only place they come from.
 *
 * A bucket on its own is not usable by a person: S3 holds opaque keys, and
 * whoever is looking for the travel bottle's photo is looking for
 * `bottle-750.jpg`, the name it had on their machine. So the name is kept
 * as the handle — unique across the library — the search is on it, and the
 * spreadsheet import matches on it: the images column names pictures, and a
 * row without one is given the pictures named after its product ID. Folders
 * are for the people keeping five hundred photos, not for the matching.
 *
 * A sheet carries names, never pictures: an image embedded in a spreadsheet
 * is anchored to a position rather than to a row, so it drifts the moment
 * anybody sorts, and a few hundred of them make a file nobody can open.
 */
export async function MediaLibrary({
  folder: rawFolder,
  q,
  kind,
  sort,
  offset,
  duplicates,
}: {
  folder: string;
  q: string;
  kind: string;
  sort: string;
  offset: number;
  duplicates: boolean;
}) {
  const folder = folderPathOf(rawFolder);
  const everywhere = q !== '' || duplicates;
  // A hand-edited `?kind=` the API does not know would fail the whole page.
  const shelf = MEDIA_KINDS.some(row => row.value === kind) ? kind : '';

  const [tree, page] = await Promise.all([
    adminGet<MediaTree>('/admin/media/folders'),
    adminGet<MediaPage>('/admin/media', {
      // `/` is the top: an empty value is dropped from the query, and no
      // folder at all means the whole library, which is what a search wants.
      folder: everywhere ? undefined : folder || '/',
      q: q || undefined,
      kind: shelf || undefined,
      sort,
      duplicates: duplicates ? 'true' : undefined,
      limit: PAGE,
      offset,
    }),
  ]);

  return <MediaBrowser tree={tree} page={page} folder={folder} q={q} kind={shelf} sort={sort} duplicates={duplicates} />;
}
