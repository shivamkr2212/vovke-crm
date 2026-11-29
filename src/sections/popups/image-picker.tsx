'use client';

import { useState } from 'react';

import Alert from '@mui/material/Alert';
import Box from '@mui/material/Box';
import Button from '@mui/material/Button';
import Stack from '@mui/material/Stack';
import TextField from '@mui/material/TextField';
import Typography from '@mui/material/Typography';

import type { MediaAsset } from '@/src/lib/types';

import { MediaUploadForm } from '../media/upload-form';

/**
 * The pop-up's picture: one from the library's Pop-up shelf, a new upload
 * (straight to the bucket, then chosen), or an https address pasted in.
 *
 * The size to make it is the shape picked beside it — 1080 wide, the
 * height the shape says — because the app crops to fill the window and an
 * ad made to another shape loses its edges.
 */
export function PopupImagePicker({
  value,
  onChange,
  library,
  storageConfigured,
  error,
}: {
  value: string | null;
  onChange: (url: string | null) => void;
  library: MediaAsset[];
  storageConfigured: boolean;
  error?: string;
}) {
  const [showAll, setShowAll] = useState(false);
  const shown = showAll ? library : library.slice(0, 11);

  return (
    <Stack spacing={1.5}>
      {error && (
        <Alert severity="error" variant="outlined">
          {error}
        </Alert>
      )}
      <Box sx={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(84px, 1fr))', gap: 1 }}>
        {shown.map(asset => {
          const chosen = asset.url === value;
          return (
            <Box
              key={asset.id}
              component="button"
              type="button"
              onClick={() => onChange(chosen ? null : asset.url)}
              title={asset.filename}
              aria-pressed={chosen}
              sx={{
                p: 0,
                aspectRatio: '1 / 1',
                borderRadius: 1.5,
                overflow: 'hidden',
                cursor: 'pointer',
                border: '3px solid',
                borderColor: chosen ? 'primary.main' : 'transparent',
                bgcolor: 'grey.200',
              }}
            >
              <Box component="img" src={asset.url} alt={asset.filename} sx={{ width: '100%', height: '100%', objectFit: 'cover', display: 'block' }} />
            </Box>
          );
        })}
      </Box>
      {library.length > 11 && (
        <Box>
          <Button size="small" onClick={() => setShowAll(all => !all)}>
            {showAll ? 'Show fewer' : `Show all ${library.length}`}
          </Button>
        </Box>
      )}
      {library.length === 0 && (
        <Typography variant="caption" sx={{ color: 'text.secondary' }}>
          No pop-up pictures in the library yet — upload one below.
        </Typography>
      )}

      {storageConfigured ? (
        <MediaUploadForm defaultKind="promo" fixedKind multiple={false} onUploaded={url => onChange(url)} />
      ) : (
        <Alert severity="warning" variant="outlined">
          Image storage is not set up on the API, so nothing can be uploaded here — paste an https address instead.
        </Alert>
      )}

      <TextField
        label="…or the picture's address (https://…)"
        size="small"
        fullWidth
        value={value ?? ''}
        onChange={event => onChange(event.target.value.trim() || null)}
        helperText="JPEG, PNG or WebP, under 5 MB. Make it 1080 wide and the height of the shape you picked."
      />
    </Stack>
  );
}
