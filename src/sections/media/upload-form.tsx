'use client';

import { useRef, useState } from 'react';
import { useRouter } from 'next/navigation';

import Alert from '@mui/material/Alert';
import Button from '@mui/material/Button';
import Stack from '@mui/material/Stack';
import Typography from '@mui/material/Typography';

import { Iconify } from '@/src/components/iconify/iconify';
import type { MediaAsset } from '@/src/lib/types';

import { Bar } from './bar';
import { IMAGE_SPECS, IMAGE_TYPES } from './names';
import { FIX_NOTE, prepareImage, sendFixed } from './send';

/**
 * One picture into the library from somewhere other than the Images page —
 * a pop-up's editor — and handed straight back as a URL.
 *
 * The same door as the library's own uploads (`/api/media/upload`), so the
 * same rules: JPEG, PNG or WebP, 5 MB, and a name the library does not hold
 * yet. A name it does hold is not a dead end here: the image already called
 * that is offered instead, since it is usually the very picture meant.
 */
export function MediaUploadForm({
  onUploaded,
  defaultKind = 'shop',
  folder,
  label = 'Upload a picture',
}: {
  onUploaded?: (url: string) => void;
  /** The shelf it goes on — `promo` for a pop-up's picture, `food` for a food's. */
  defaultKind?: string;
  /** The library folder it is filed in; pop-ups default to `pop-ups`. */
  folder?: string;
  /** What the button says. */
  label?: string;
  /** Kept for callers; the picker always takes one file. */
  fixedKind?: boolean;
  multiple?: boolean;
}) {
  const router = useRouter();
  const input = useRef<HTMLInputElement>(null);
  const [progress, setProgress] = useState<number | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [existing, setExisting] = useState<MediaAsset | null>(null);
  const [done, setDone] = useState<string | null>(null);

  const choose = async (file: File | undefined) => {
    if (input.current) input.current.value = '';
    if (!file) return;
    setError(null);
    setExisting(null);
    setDone(null);
    // The kind's size rule, as on the Images page: a wrong shape is fixed the
    // kind's own way and said so; too small is refused before it travels.
    const ready = await prepareImage(file, defaultKind);
    if (!ready.ok) {
      setError(ready.problem);
      return;
    }

    setProgress(0);
    const answer = await sendFixed(
      ready.file,
      {
        kind: defaultKind,
        filename: ready.filename,
        folder: folder ?? (defaultKind === 'promo' ? 'pop-ups' : ''),
        contentType: ready.contentType,
        fix: ready.fix,
      },
      { onProgress: share => setProgress(Math.round(share * 100)) },
    );
    setProgress(null);

    if (answer.ok) {
      setDone(`${answer.asset.filename} uploaded and chosen${ready.fix ? ` — ${FIX_NOTE[ready.fix].toLowerCase()}` : ''}.`);
      onUploaded?.(answer.asset.url);
      router.refresh();
      return;
    }
    setError(answer.error);
    if (answer.existing) setExisting(answer.existing);
  };

  return (
    <Stack spacing={1.5}>
      <Stack direction="row" spacing={1.5} sx={{ alignItems: 'center' }}>
        <Button
          variant="contained"
          disabled={progress !== null}
          onClick={() => input.current?.click()}
          startIcon={<Iconify icon="solar:upload-bold-duotone" width={18} />}
        >
          {label}
        </Button>
        <input
          ref={input}
          hidden
          type="file"
          accept={IMAGE_TYPES.join(',')}
          onChange={event => void choose(event.target.files?.[0])}
        />
        {done && (
          <Typography variant="caption" sx={{ color: 'success.main' }}>
            {done}
          </Typography>
        )}
      </Stack>

      {IMAGE_SPECS[defaultKind] && (
        <Typography variant="caption" sx={{ color: 'text.secondary' }}>
          {IMAGE_SPECS[defaultKind]!.hint}
        </Typography>
      )}

      {progress !== null && (
        <Stack spacing={0.5}>
          <Typography variant="caption" sx={{ color: 'text.secondary' }}>
            {progress >= 100 ? 'Saving…' : `Uploading… ${progress}%`}
          </Typography>
          <Bar value={progress} busy={progress >= 100} />
        </Stack>
      )}

      {error && (
        <Alert
          severity={existing ? 'info' : 'error'}
          variant="outlined"
          action={
            existing ? (
              <Button
                size="small"
                color="inherit"
                onClick={() => {
                  onUploaded?.(existing.url);
                  setDone(`${existing.filename} chosen.`);
                  setError(null);
                  setExisting(null);
                }}
              >
                Use that one
              </Button>
            ) : undefined
          }
        >
          {error}
        </Alert>
      )}
    </Stack>
  );
}
