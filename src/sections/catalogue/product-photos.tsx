'use client';

import { useRef, useState, type DragEvent } from 'react';

import Alert from '@mui/material/Alert';
import Box from '@mui/material/Box';
import Button from '@mui/material/Button';
import IconButton from '@mui/material/IconButton';
import Stack from '@mui/material/Stack';
import TextField from '@mui/material/TextField';
import Typography from '@mui/material/Typography';

import { Iconify } from '@/src/components/iconify/iconify';
import { Bar } from '@/src/sections/media/bar';
import { IMAGE_SPECS, IMAGE_TYPES, isSystemFile } from '@/src/sections/media/names';
import { chosenFromDrop, FIX_NOTE, prepareImage, reshapeImage, sendImage } from '@/src/sections/media/send';

/** The most photos one product holds — the API's `images` limit. */
const MOST = 10;
const SLUG = /^[a-z0-9][a-z0-9-]{1,48}$/;
/** Where the product form files what it uploads, under Images. */
const FOLDER = 'products';

type Note = { tone: 'success' | 'error'; text: string };

/**
 * A product's photos, uploaded from the product itself (D-136).
 *
 * The gallery as tiles — cover first, moved, made the cover or taken off —
 * and new pictures uploaded straight in: picked or dropped, checked and
 * made square under the product rule the way the Images page does it
 * (white edges, never cropped), and sent through the same door
 * (`/api/media/upload`), so they land in the library like any other.
 *
 * Each upload is **named after the product** — `<slug>-7.jpg`, the next
 * free number — rather than whatever the phone called it. That is the
 * name a sheet would use for the same picture (R18: `<id>-1…-10`), it
 * cannot clash with another product's photos, and a name already taken is
 * stepped past rather than asked about.
 *
 * Posted as the form's `images` field, one URL per line, so the save is
 * the form's own: nothing changes on the product until it is saved.
 */
export function ProductPhotosField({
  initial,
  slug,
  disabled = false,
  remindToSave = true,
}: {
  initial: string[];
  /** The product's slug — what each upload is named after. */
  slug: string;
  disabled?: boolean;
  /** Say when the tiles differ from what is saved — off where the whole form is a new product. */
  remindToSave?: boolean;
}) {
  const [photos, setPhotos] = useState<string[]>(initial);
  // A save re-renders the page with the product as stored: take that as
  // the new starting point, so "save to keep them" goes once it is saved.
  const initialKey = initial.join('\n');
  const [seen, setSeen] = useState(initialKey);
  if (seen !== initialKey) {
    setSeen(initialKey);
    setPhotos(initial);
  }
  const [busy, setBusy] = useState<{ at: number; of: number; share: number } | null>(null);
  const [notes, setNotes] = useState<Note[]>([]);
  const [address, setAddress] = useState('');
  const [over, setOver] = useState(false);
  const input = useRef<HTMLInputElement>(null);

  const named = SLUG.test(slug);
  const room = MOST - photos.length;
  const changed = remindToSave && photos.join('\n') !== initialKey;
  const locked = disabled || busy !== null;
  const canUpload = named && room > 0 && !locked;

  const move = (from: number, to: number) =>
    setPhotos(list => {
      if (to < 0 || to >= list.length) return list;
      const next = [...list];
      const [one] = next.splice(from, 1);
      next.splice(to, 0, one);
      return next;
    });

  const upload = async (chosen: File[]) => {
    if (input.current) input.current.value = '';
    if (chosen.length === 0 || !named) return;
    const out: Note[] = [];
    const taking = chosen.slice(0, Math.max(0, room));
    if (chosen.length > taking.length) {
      out.push({
        tone: 'error',
        text: `A product holds ${MOST} photos, so ${chosen.length - taking.length} of these were left out.`,
      });
    }

    const added: string[] = [];
    // The next number to try. Names taken — by this product's own photos
    // from a sheet, or by one uploaded and never saved — are stepped past.
    let next = photos.length + 1;
    for (const [index, file] of taking.entries()) {
      setBusy({ at: index + 1, of: taking.length, share: 0 });
      const ready = await prepareImage(file, 'shop');
      if (!ready.ok) {
        out.push({ tone: 'error', text: `${file.name}: ${ready.problem}` });
        continue;
      }
      let blob: Blob = ready.file;
      if (ready.fix) {
        try {
          blob = await reshapeImage(ready.file, IMAGE_SPECS.shop!, ready.fix);
        } catch {
          out.push({ tone: 'error', text: `${file.name}: could not be redrawn here — save it again as a JPEG and upload that.` });
          continue;
        }
      }
      const ending = ready.contentType === 'image/png' ? 'png' : ready.contentType === 'image/webp' ? 'webp' : 'jpg';

      let sent = false;
      for (let tries = 0; tries < 40; tries += 1) {
        const answer = await sendImage(
          blob,
          { kind: 'shop', filename: `${slug}-${next}.${ending}`, folder: FOLDER, contentType: ready.contentType },
          { onProgress: share => setBusy({ at: index + 1, of: taking.length, share }) },
        );
        next += 1;
        if (answer.ok) {
          added.push(answer.asset.url);
          out.push({
            tone: 'success',
            text: `${file.name} → ${answer.asset.filename}${ready.fix ? ` · ${FIX_NOTE[ready.fix].toLowerCase()}` : ''}`,
          });
          sent = true;
          break;
        }
        if (answer.code !== 'MEDIA_NAME_TAKEN') {
          out.push({ tone: 'error', text: `${file.name}: ${answer.error}` });
          sent = true;
          break;
        }
      }
      if (!sent) out.push({ tone: 'error', text: `${file.name}: every name from ${slug}-1 on is taken — tidy Images › ${FOLDER}.` });
    }

    setBusy(null);
    setNotes(out);
    if (added.length > 0) setPhotos(list => [...list, ...added].slice(0, MOST));
  };

  const addAddress = () => {
    const url = address.trim();
    if (!/^(https?:\/\/|\/)\S+$/i.test(url)) {
      setNotes([{ tone: 'error', text: 'A picture’s address starts with https://' }]);
      return;
    }
    if (photos.includes(url)) {
      setNotes([{ tone: 'error', text: 'That picture is already one of the photos.' }]);
      return;
    }
    if (room <= 0) {
      setNotes([{ tone: 'error', text: `A product holds ${MOST} photos — take one off first.` }]);
      return;
    }
    setPhotos(list => [...list, url]);
    setAddress('');
    setNotes([]);
  };

  const drop = async (event: DragEvent<HTMLElement>) => {
    event.preventDefault();
    setOver(false);
    if (!canUpload) return;
    const found = await chosenFromDrop(event.dataTransfer);
    await upload(found.filter(entry => !isSystemFile(entry.path)).map(entry => entry.file));
  };

  return (
    <Stack
      spacing={1.5}
      onDragOver={event => {
        if (!canUpload) return;
        event.preventDefault();
        setOver(true);
      }}
      onDragLeave={() => setOver(false)}
      onDrop={event => void drop(event)}
    >
      {/* What the save posts: one URL per line, the cover first. */}
      <input type="hidden" name="images" value={photos.join('\n')} />

      <Stack direction="row" spacing={1} sx={{ alignItems: 'baseline', flexWrap: 'wrap' }}>
        <Typography variant="subtitle2">Photos</Typography>
        <Typography variant="caption" sx={{ color: 'text.secondary' }}>
          {photos.length} of {MOST} · the first is the cover
        </Typography>
      </Stack>

      <Box sx={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(124px, 1fr))', gap: 1.5 }}>
        {photos.map((url, at) => (
          <Box
            key={`${at}:${url}`}
            sx={{
              position: 'relative',
              border: '1px solid',
              borderColor: at === 0 ? 'primary.main' : 'divider',
              borderRadius: 1.5,
              overflow: 'hidden',
              bgcolor: 'common.white',
            }}
          >
            <Box
              component="img"
              src={url}
              alt={`Photo ${at + 1}`}
              sx={{ display: 'block', width: 1, aspectRatio: '1 / 1', objectFit: 'contain' }}
            />
            <Typography
              variant="caption"
              sx={{
                position: 'absolute',
                top: 6,
                left: 6,
                px: 0.75,
                borderRadius: 1,
                fontWeight: 600,
                color: 'common.white',
                bgcolor: at === 0 ? 'primary.main' : 'grey.700',
              }}
            >
              {at === 0 ? 'Cover' : at + 1}
            </Typography>
            <Stack
              direction="row"
              sx={{ justifyContent: 'space-between', borderTop: '1px solid', borderColor: 'divider', bgcolor: 'background.paper' }}
            >
              <IconButton size="small" aria-label="Move left" disabled={locked || at === 0} onClick={() => move(at, at - 1)}>
                <Iconify icon="solar:alt-arrow-left-linear" width={16} />
              </IconButton>
              <IconButton size="small" aria-label="Make it the cover" disabled={locked || at === 0} onClick={() => move(at, 0)}>
                <Iconify icon="solar:star-bold" width={16} />
              </IconButton>
              <IconButton
                size="small"
                aria-label="Move right"
                disabled={locked || at === photos.length - 1}
                onClick={() => move(at, at + 1)}
              >
                <Iconify icon="solar:alt-arrow-right-linear" width={16} />
              </IconButton>
              <IconButton
                size="small"
                color="error"
                aria-label="Take it off"
                disabled={locked}
                onClick={() => setPhotos(list => list.filter((_, index) => index !== at))}
              >
                <Iconify icon="solar:trash-bin-trash-bold" width={16} />
              </IconButton>
            </Stack>
          </Box>
        ))}

        {room > 0 && (
          <Box
            component="button"
            type="button"
            disabled={!canUpload}
            onClick={() => input.current?.click()}
            sx={{
              aspectRatio: '1 / 1',
              border: '2px dashed',
              borderColor: over ? 'primary.main' : 'divider',
              borderRadius: 1.5,
              bgcolor: over ? 'action.hover' : 'transparent',
              color: 'text.secondary',
              cursor: canUpload ? 'pointer' : 'not-allowed',
              display: 'flex',
              flexDirection: 'column',
              alignItems: 'center',
              justifyContent: 'center',
              gap: 0.5,
              p: 1,
              font: 'inherit',
              opacity: canUpload ? 1 : 0.6,
            }}
          >
            <Iconify icon="solar:gallery-add-bold-duotone" width={28} />
            <Typography variant="caption" sx={{ fontWeight: 600 }}>
              Upload photos
            </Typography>
            <Typography variant="caption" sx={{ fontSize: 11 }}>
              {named ? 'or drop them here' : 'write the title first'}
            </Typography>
          </Box>
        )}
      </Box>

      <input
        ref={input}
        hidden
        type="file"
        multiple
        accept={IMAGE_TYPES.join(',')}
        onChange={event => void upload(Array.from(event.target.files ?? []))}
      />

      {busy && (
        <Stack spacing={0.5}>
          <Typography variant="caption" sx={{ color: 'text.secondary' }}>
            {busy.share >= 1 ? 'Saving' : 'Uploading'} {busy.at} of {busy.of}… {Math.round(busy.share * 100)}%
          </Typography>
          <Bar value={busy.share * 100} busy={busy.share >= 1} />
        </Stack>
      )}

      {notes.length > 0 && (
        <Stack spacing={0.25}>
          {notes.map((note, index) => (
            <Typography
              key={`${index}-${note.text}`}
              variant="caption"
              sx={{ color: note.tone === 'success' ? 'success.main' : 'error.main' }}
            >
              {note.text}
            </Typography>
          ))}
        </Stack>
      )}

      {changed && (
        <Alert severity="info" variant="outlined" sx={{ py: 0 }}>
          The photos have changed — save to keep them.
        </Alert>
      )}

      <Stack direction="row" spacing={1} sx={{ alignItems: 'flex-start' }}>
        <TextField
          size="small"
          fullWidth
          label="…or add one by its address"
          placeholder="https://…"
          value={address}
          disabled={locked}
          onChange={event => setAddress(event.target.value)}
          onKeyDown={event => {
            // Enter would submit the whole product form.
            if (event.key === 'Enter') {
              event.preventDefault();
              addAddress();
            }
          }}
        />
        <Button variant="outlined" color="inherit" disabled={locked || address.trim() === ''} onClick={addAddress}>
          Add
        </Button>
      </Stack>

      <Typography variant="caption" sx={{ color: 'text.secondary' }}>
        {IMAGE_SPECS.shop!.hint} A photo of the wrong shape is given white edges on the way, never cropped. Uploads are
        named after the product — {named ? `${slug}-1.jpg, ${slug}-2.jpg` : '<slug>-1.jpg'}… — and kept in Images ›{' '}
        {FOLDER}.
      </Typography>
    </Stack>
  );
}
