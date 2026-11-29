'use client';

import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from 'react';
import { useRouter } from 'next/navigation';

import Alert from '@mui/material/Alert';
import Box from '@mui/material/Box';
import Button from '@mui/material/Button';
import Dialog from '@mui/material/Dialog';
import DialogActions from '@mui/material/DialogActions';
import DialogContent from '@mui/material/DialogContent';
import DialogTitle from '@mui/material/DialogTitle';
import FormControlLabel from '@mui/material/FormControlLabel';
import IconButton from '@mui/material/IconButton';
import Paper from '@mui/material/Paper';
import Radio from '@mui/material/Radio';
import RadioGroup from '@mui/material/RadioGroup';
import Snackbar from '@mui/material/Snackbar';
import Stack from '@mui/material/Stack';
import Tooltip from '@mui/material/Tooltip';
import Typography from '@mui/material/Typography';

import { Iconify } from '@/src/components/iconify/iconify';
import type { MediaAsset } from '@/src/lib/types';

import { takenNames } from './actions';
import { Bar } from './bar';
import { UploadEngine, type UploadItem, type UploadStatus } from './engine';
import { IMAGE_SPECS, MAX_IMAGE_BYTES, MAX_RAW_BYTES, asJpegName, judgeSize, planUpload, sizeLabel, type ImageSpec } from './names';
import { FIX_NOTE, sendFixed, sizeOfFile, type ChosenFile } from './send';

export type { UploadItem } from './engine';

/**
 * The upload queue (RULES R18): a folder of photos going up a few at a time,
 * each with its own bar, and the one question worth asking first.
 *
 * Kept above the page's Suspense boundary, so moving to another folder
 * while a batch is going up does not lose the queue — the operator can
 * carry on filing while it runs.
 *
 * Before anything is sent, the whole batch's names are put to the library
 * once. Names are unique (a sheet's "bottle-750" must mean one picture), so
 * any already there are asked about together — skip them, or replace the
 * pictures behind them — rather than failing one by one halfway through.
 */

interface Pending {
  items: UploadItem[];
  files: Map<string, File>;
  /** Names the library already holds. */
  taken: { item: UploadItem; existing: MediaAsset }[];
  /** Pictures of the wrong shape for this kind, with what they measure. */
  odd: { item: UploadItem; width: number; height: number }[];
  spec: ImageSpec | null;
}

type ShapeChoice = 'fit' | 'crop' | 'skip';
type NameChoice = 'skip' | 'replace';

interface UploadsValue {
  /** Puts files in the queue, into `folder`, for `kind`. Returns once sizes and names have been checked. */
  add: (chosen: ChosenFile[], options: { folder: string; kind: string }) => Promise<void>;
  items: UploadItem[];
  checking: boolean;
}

const UploadsContext = createContext<UploadsValue | null>(null);

export function useUploads(): UploadsValue {
  const value = useContext(UploadsContext);
  if (!value) throw new Error('useUploads outside MediaUploadsProvider');
  return value;
}

/** How many go up at once. More is not faster on a shop's connection, only harder to watch. */
const AT_ONCE = 3;
/** Thumbnails for the first so many of a batch; a thousand blob URLs is memory for nothing. */
const PREVIEWS = 60;
/** Headers read at once while sizing a batch. */
const MEASURING = 6;

let counter = 0;
const nextId = () => {
  counter += 1;
  return `up_${Date.now().toString(36)}_${counter}`;
};

/** Runs `work` over `list`, `width` at a time. */
async function inTurn<T>(list: T[], width: number, work: (value: T) => Promise<void>): Promise<void> {
  let next = 0;
  await Promise.all(
    Array.from({ length: Math.min(width, list.length) }, async () => {
      while (next < list.length) {
        const value = list[next];
        next += 1;
        await work(value);
      }
    }),
  );
}

export function MediaUploadsProvider({ children }: { children: ReactNode }) {
  const router = useRouter();
  const [items, setItems] = useState<UploadItem[]>([]);
  const [pending, setPending] = useState<Pending | null>(null);
  const [checking, setChecking] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);

  // The grid is a server render: once a batch lands, it is read again. The
  // App Router's `router` is the same object for the life of the page.
  // Files of the wrong shape or size are redrawn on their way (`sendFixed`).
  const [engine] = useState(() => new UploadEngine(sendFixed, setItems, () => router.refresh(), AT_ONCE));

  const add = useCallback<UploadsValue['add']>(
    async (chosen, options) => {
      const spec = IMAGE_SPECS[options.kind] ?? null;
      const { planned, ignored } = planUpload(chosen, options.folder, spec ? MAX_RAW_BYTES : MAX_IMAGE_BYTES);
      if (planned.length === 0) {
        setNotice(ignored > 0 ? 'Nothing in that to upload — only system files.' : 'Nothing was chosen.');
        return;
      }

      const files = new Map<string, File>();
      let batch: UploadItem[] = planned.map(row => {
        const id = nextId();
        if (!row.problem) files.set(id, row.file);
        return {
          id,
          filename: row.filename,
          folder: row.folder,
          size: row.file.size,
          kind: options.kind,
          // Null for a file refused here: there is nothing to send again, so no Retry.
          contentType: row.problem ? null : row.contentType,
          status: row.problem ? 'failed' : 'queued',
          progress: row.problem ? 100 : 0,
          message: row.problem,
          preview: null,
          replaceId: null,
          existing: null,
          replaced: false,
          attempts: 0,
          fix: null,
          note: null,
        };
      });

      setChecking(true);
      // Sizes first, from each file's header: a product or food photo has to
      // be square and big enough (the API refuses it otherwise), and one the
      // wrong shape is asked about once, with the rest of the batch.
      const odd: Pending['odd'] = [];
      if (spec) {
        const sized = new Map<string, Partial<UploadItem>>();
        await inTurn(
          batch.filter(item => item.status === 'queued'),
          MEASURING,
          async item => {
            const file = files.get(item.id)!;
            const size = await sizeOfFile(file).catch(() => null);
            if (!size) {
              if (file.size > MAX_IMAGE_BYTES) {
                sized.set(item.id, {
                  status: 'failed',
                  progress: 100,
                  contentType: null,
                  message: `Its size could not be read, and at ${sizeLabel(file.size)} it is over the 5 MB the library keeps.`,
                });
              }
              return;
            }
            const verdict = judgeSize(spec, size, file.size);
            if (verdict.kind === 'small') {
              sized.set(item.id, { status: 'failed', progress: 100, contentType: null, message: verdict.problem });
            } else if (verdict.kind === 'shrink') {
              sized.set(item.id, { fix: 'shrink', note: FIX_NOTE.shrink, filename: asJpegName(item.filename), contentType: 'image/jpeg' });
            } else if (verdict.kind === 'reshape') {
              odd.push({ item, width: verdict.width, height: verdict.height });
            }
          },
        );
        batch = batch.map(item => (sized.has(item.id) ? { ...item, ...sized.get(item.id) } : item));
        for (const item of batch) if (item.status === 'failed') files.delete(item.id);
      }

      const ready = batch.filter(item => item.status === 'queued');
      const checked = ready.length > 0 ? await takenNames(ready.map(item => item.filename)) : { taken: [] };
      setChecking(false);

      if ('error' in checked) {
        setNotice(`Could not check the names: ${checked.error}`);
        return;
      }

      // Thumbnails only for what will go up, and only the first few.
      let shown = 0;
      batch = batch.map(item => {
        if (item.status !== 'queued' || shown >= PREVIEWS) return item;
        shown += 1;
        return { ...item, preview: URL.createObjectURL(files.get(item.id)!) };
      });
      const byId = new Map(batch.map(item => [item.id, item]));
      const holder = new Map(checked.taken.map(entry => [entry.name, entry.existing]));
      const taken = ready
        .filter(item => holder.has(item.filename))
        .map(item => ({ item: byId.get(item.id)!, existing: holder.get(item.filename)! }));
      const oddNow = odd.map(entry => ({ ...entry, item: byId.get(entry.item.id)! }));

      if (ignored > 0) setNotice(`${ignored} system file${ignored === 1 ? '' : 's'} (like .DS_Store) left out.`);
      if (taken.length > 0 || oddNow.length > 0) {
        setPending({ items: batch, files, taken, odd: oddNow, spec });
        return;
      }
      engine.add(batch, files);
    },
    [engine],
  );

  /** The answers to "these are the wrong shape" and "these names are already there". */
  const resolve = (choice: { shape: ShapeChoice; names: NameChoice } | 'cancel') => {
    if (!pending) return;
    setPending(null);
    if (choice === 'cancel') {
      for (const item of pending.items) if (item.preview) URL.revokeObjectURL(item.preview);
      return;
    }
    const takenBy = new Map(pending.taken.map(entry => [entry.item.id, entry.existing]));
    const oddIds = new Set(pending.odd.map(entry => entry.item.id));
    const batch = pending.items.map((item): UploadItem => {
      let next = item;
      if (oddIds.has(item.id)) {
        if (choice.shape === 'skip') {
          return { ...item, status: 'skipped', progress: 100, message: 'Skipped — not square.' };
        }
        next = { ...next, fix: choice.shape, note: FIX_NOTE[choice.shape], filename: asJpegName(item.filename), contentType: 'image/jpeg' };
      }
      const existing = takenBy.get(item.id);
      if (!existing) return next;
      if (choice.names === 'replace') return { ...next, replaceId: existing.id };
      return {
        ...next,
        status: 'skipped',
        progress: 100,
        existing,
        message: `Already in the library${existing.folder ? ` (in ${existing.folder})` : ''}.`,
      };
    });
    engine.add(batch, pending.files);
  };

  const clearFinished = () => {
    for (const item of engine.clearFinished()) if (item.preview) URL.revokeObjectURL(item.preview);
  };

  // Leaving the page with files still going would lose them without a word.
  const busy = items.some(item => item.status === 'queued' || item.status === 'uploading' || item.status === 'saving');
  useEffect(() => {
    if (!busy) return undefined;
    const warn = (event: BeforeUnloadEvent) => event.preventDefault();
    window.addEventListener('beforeunload', warn);
    return () => window.removeEventListener('beforeunload', warn);
  }, [busy]);

  const value = useMemo<UploadsValue>(() => ({ add, items, checking }), [add, items, checking]);

  return (
    <UploadsContext.Provider value={value}>
      {children}
      <UploadQueue
        items={items}
        onClear={clearFinished}
        onStop={() => engine.stopWaiting()}
        onReplace={item => engine.replace(item.id)}
        onRetry={item => engine.retry(item.id)}
      />
      <ReviewDialog key={pending ? pending.items[0]?.id : 'none'} pending={pending} onChoose={resolve} />
      <Snackbar
        open={notice !== null}
        autoHideDuration={7000}
        onClose={() => setNotice(null)}
        anchorOrigin={{ vertical: 'bottom', horizontal: 'left' }}
      >
        <Alert severity="info" variant="filled" onClose={() => setNotice(null)}>
          {notice}
        </Alert>
      </Snackbar>
    </UploadsContext.Provider>
  );
}

function Choice({ value, title, caption }: { value: string; title: string; caption: string }) {
  return (
    <FormControlLabel
      value={value}
      control={<Radio />}
      label={
        <Box>
          <Typography variant="body2">{title}</Typography>
          <Typography variant="caption" sx={{ color: 'text.secondary' }}>
            {caption}
          </Typography>
        </Box>
      }
    />
  );
}

const listBox = { maxHeight: 180, overflowY: 'auto', border: 1, borderColor: 'divider', borderRadius: 1, px: 1.5, py: 1 } as const;

/**
 * What to do before a batch goes up, asked once: pictures of the wrong
 * shape (fix them — white edges or a centre crop — or skip them), and names
 * already in the library (skip, or replace the pictures behind them).
 */
function ReviewDialog({
  pending,
  onChoose,
}: {
  pending: Pending | null;
  onChoose: (choice: { shape: ShapeChoice; names: NameChoice } | 'cancel') => void;
}) {
  const [shape, setShape] = useState<ShapeChoice>(pending?.spec?.fix ?? 'fit');
  const [names, setNames] = useState<NameChoice>('skip');
  const open = pending !== null;
  const taken = pending?.taken ?? [];
  const odd = pending?.odd ?? [];
  const spec = pending?.spec;
  const going = pending?.items.filter(item => item.status === 'queued').length ?? 0;

  const title =
    odd.length > 0 && taken.length > 0
      ? 'A few things before these go up'
      : odd.length > 0
        ? `${odd.length} picture${odd.length === 1 ? ' is' : 's are'} not square`
        : `${taken.length} name${taken.length === 1 ? ' is' : 's are'} already in the library`;

  return (
    <Dialog open={open} onClose={() => onChoose('cancel')} maxWidth="sm" fullWidth>
      <DialogTitle>{title}</DialogTitle>
      <DialogContent>
        <Stack spacing={3}>
          {odd.length > 0 && spec && (
            <Stack spacing={1.5}>
              {taken.length > 0 && (
                <Typography variant="subtitle2">
                  {odd.length} picture{odd.length === 1 ? ' is' : 's are'} not square
                </Typography>
              )}
              <Typography variant="body2" sx={{ color: 'text.secondary' }}>
                {spec.label} has to be square — the app crops the edges of anything else. They can be made square
                here, at {spec.target} × {spec.target}, before they go.
              </Typography>
              <Box sx={listBox}>
                {odd.slice(0, 50).map(({ item, width, height }) => (
                  <Stack key={item.id} direction="row" spacing={1.5} sx={{ alignItems: 'center', py: 0.5 }}>
                    {item.preview ? (
                      <Box component="img" src={item.preview} alt="" sx={{ width: 32, height: 32, borderRadius: 0.75, objectFit: 'contain', bgcolor: 'background.neutral', flexShrink: 0 }} />
                    ) : null}
                    <Typography variant="body2" noWrap sx={{ flex: 1, minWidth: 0 }}>
                      {item.filename}
                    </Typography>
                    <Typography variant="caption" sx={{ color: 'text.secondary', whiteSpace: 'nowrap' }}>
                      {width} × {height}
                    </Typography>
                  </Stack>
                ))}
                {odd.length > 50 && (
                  <Typography variant="caption" sx={{ color: 'text.secondary' }}>
                    …and {odd.length - 50} more.
                  </Typography>
                )}
              </Box>
              <RadioGroup value={shape} onChange={event => setShape(event.target.value as ShapeChoice)} sx={{ gap: 1 }}>
                <Choice
                  value="fit"
                  title={`Make them square with white edges${spec.fix === 'fit' ? ' (recommended)' : ''}`}
                  caption="Nothing is cut off — the whole picture, centred on white."
                />
                <Choice
                  value="crop"
                  title={`Crop them square from the middle${spec.fix === 'crop' ? ' (recommended)' : ''}`}
                  caption="Fills the square; the edges of the longer side are cut off."
                />
                <Choice value="skip" title="Skip them" caption="Fix them yourself and upload them again." />
              </RadioGroup>
            </Stack>
          )}

          {taken.length > 0 && (
            <Stack spacing={1.5}>
              {odd.length > 0 && (
                <Typography variant="subtitle2">
                  {taken.length} name{taken.length === 1 ? ' is' : 's are'} already in the library
                </Typography>
              )}
              <Typography variant="body2" sx={{ color: 'text.secondary' }}>
                Every name is used once, so a spreadsheet always means one picture.
              </Typography>
              <Box sx={listBox}>
                {taken.slice(0, 50).map(({ item, existing }) => (
                  <Stack key={item.id} direction="row" spacing={1.5} sx={{ alignItems: 'center', py: 0.5 }}>
                    <Box
                      component="img"
                      src={existing.url}
                      alt=""
                      sx={{ width: 32, height: 32, borderRadius: 0.75, objectFit: 'cover', bgcolor: 'background.neutral', flexShrink: 0 }}
                    />
                    <Typography variant="body2" noWrap sx={{ flex: 1, minWidth: 0 }}>
                      {item.filename}
                    </Typography>
                    <Typography variant="caption" noWrap sx={{ color: 'text.secondary' }}>
                      {existing.folder ? `in ${existing.folder}` : 'at the top'}
                    </Typography>
                  </Stack>
                ))}
                {taken.length > 50 && (
                  <Typography variant="caption" sx={{ color: 'text.secondary' }}>
                    …and {taken.length - 50} more.
                  </Typography>
                )}
              </Box>
              <RadioGroup value={names} onChange={event => setNames(event.target.value as NameChoice)} sx={{ gap: 1 }}>
                <Choice
                  value="skip"
                  title="Skip these — keep the pictures already there"
                  caption="Recommended. Each one can still be replaced from the upload list afterwards."
                />
                <Choice
                  value="replace"
                  title="Replace the pictures behind these names"
                  caption="Each name and folder stays, and every product and pop-up showing the old picture shows the new one."
                />
              </RadioGroup>
            </Stack>
          )}

          <Typography variant="caption" sx={{ color: 'text.secondary' }}>
            {going} file{going === 1 ? '' : 's'} in this upload.
          </Typography>
        </Stack>
      </DialogContent>
      <DialogActions>
        <Button color="inherit" onClick={() => onChoose('cancel')}>
          Cancel the upload
        </Button>
        <Button variant="contained" onClick={() => onChoose({ shape, names })} startIcon={<Iconify icon="solar:upload-bold-duotone" />}>
          Upload
        </Button>
      </DialogActions>
    </Dialog>
  );
}

const STATUS_LABEL: Record<UploadStatus, string> = {
  queued: 'Waiting',
  uploading: '',
  saving: 'Saving…',
  done: 'Uploaded',
  skipped: 'Skipped',
  failed: 'Failed',
};

const STATUS_COLOR: Record<UploadStatus, string> = {
  queued: 'text.secondary',
  uploading: 'primary.main',
  saving: 'primary.main',
  done: 'success.main',
  skipped: 'warning.dark',
  failed: 'error.main',
};

/** The panel in the corner: overall progress, then each file with its own bar and outcome. */
function UploadQueue({
  items,
  onClear,
  onStop,
  onReplace,
  onRetry,
}: {
  items: UploadItem[];
  onClear: () => void;
  onStop: () => void;
  onReplace: (item: UploadItem) => void;
  onRetry: (item: UploadItem) => void;
}) {
  const [open, setOpen] = useState(true);
  if (items.length === 0) return null;

  const done = items.filter(item => item.status === 'done').length;
  const skipped = items.filter(item => item.status === 'skipped').length;
  const failed = items.filter(item => item.status === 'failed').length;
  const going = items.length - done - skipped - failed;
  const overall = Math.round(items.reduce((sum, item) => sum + item.progress, 0) / items.length);

  return (
    <Paper
      elevation={12}
      role="region"
      aria-label="Uploads"
      sx={{
        position: 'fixed',
        right: { xs: 12, sm: 24 },
        bottom: { xs: 12, sm: 24 },
        width: 420,
        maxWidth: 'calc(100% - 24px)',
        zIndex: 1300,
        overflow: 'hidden',
        borderRadius: 2,
      }}
    >
      <Stack spacing={1} sx={{ px: 2, pt: 1.5, pb: 1.25, borderBottom: open ? 1 : 0, borderColor: 'divider' }}>
        <Stack direction="row" spacing={1} sx={{ alignItems: 'center' }}>
          <Box sx={{ flex: 1, minWidth: 0 }}>
            <Typography variant="subtitle2">
              {going > 0 ? `Uploading ${going} image${going === 1 ? '' : 's'}` : 'Uploads finished'}
            </Typography>
            <Typography variant="caption" sx={{ color: 'text.secondary' }}>
              {done} of {items.length} uploaded
              {skipped > 0 ? ` · ${skipped} skipped` : ''}
              {failed > 0 ? ` · ${failed} failed` : ''} · {AT_ONCE} at a time
            </Typography>
          </Box>
          {going > 0 ? (
            <Button size="small" color="inherit" onClick={onStop}>
              Stop the rest
            </Button>
          ) : (
            <Button size="small" color="inherit" onClick={onClear}>
              Clear
            </Button>
          )}
          <IconButton size="small" onClick={() => setOpen(value => !value)} aria-label={open ? 'Fold the upload list' : 'Open the upload list'}>
            <Iconify icon={open ? 'solar:alt-arrow-down-bold' : 'solar:alt-arrow-up-bold'} width={18} />
          </IconButton>
        </Stack>
        <Bar value={overall} height={6} />
      </Stack>

      {open && (
        <Box sx={{ maxHeight: 320, overflowY: 'auto' }}>
          {items.map(item => (
            <Stack
              key={item.id}
              direction="row"
              spacing={1.5}
              sx={{ px: 2, py: 1, alignItems: 'center', borderBottom: 1, borderColor: 'divider', '&:last-of-type': { borderBottom: 0 } }}
            >
              <Box
                sx={{
                  width: 36,
                  height: 36,
                  borderRadius: 0.75,
                  bgcolor: 'background.neutral',
                  flexShrink: 0,
                  overflow: 'hidden',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                }}
              >
                {item.preview ? (
                  <Box component="img" src={item.preview} alt="" sx={{ width: 1, height: 1, objectFit: 'cover' }} />
                ) : (
                  <Iconify icon="solar:gallery-bold-duotone" width={18} sx={{ color: 'text.disabled' }} />
                )}
              </Box>
              <Stack spacing={0.5} sx={{ flex: 1, minWidth: 0 }}>
                <Stack direction="row" spacing={1} sx={{ justifyContent: 'space-between' }}>
                  <Typography variant="body2" noWrap sx={{ fontWeight: 500 }}>
                    {item.filename}
                  </Typography>
                  <Typography variant="caption" sx={{ color: STATUS_COLOR[item.status], fontWeight: 600, whiteSpace: 'nowrap' }}>
                    {item.status === 'uploading' ? `${item.progress}%` : item.replaced ? 'Replaced' : STATUS_LABEL[item.status]}
                  </Typography>
                </Stack>
                {(item.status === 'uploading' || item.status === 'saving' || item.status === 'queued') && (
                  <Bar value={item.progress} busy={item.status === 'saving'} height={3} />
                )}
                <Typography variant="caption" noWrap sx={{ color: 'text.secondary' }}>
                  {item.message ?? `${sizeLabel(item.size)} → ${item.folder || 'top of the library'}`}
                </Typography>
              </Stack>
              {item.status === 'skipped' && item.existing && (
                <Tooltip title={`Put this file behind the name ${item.existing.filename}`}>
                  <Button size="small" onClick={() => onReplace(item)} sx={{ flexShrink: 0 }}>
                    Replace
                  </Button>
                </Tooltip>
              )}
              {item.status === 'failed' && item.contentType && (
                <Button size="small" color="inherit" onClick={() => onRetry(item)} sx={{ flexShrink: 0 }}>
                  Retry
                </Button>
              )}
            </Stack>
          ))}
        </Box>
      )}
    </Paper>
  );
}
