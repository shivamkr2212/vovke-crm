'use client';

import Box from '@mui/material/Box';
import Stack from '@mui/material/Stack';
import Typography from '@mui/material/Typography';

import { Iconify } from '@/src/components/iconify/iconify';

import { ACCENT_HEX, ratioOf } from './labels';

/** What the preview needs of a pop-up — the editor's draft, or a saved row. */
export interface PreviewPopup {
  layout: string;
  imageUrl: string | null;
  aspect: string;
  title: string | null;
  message: string | null;
  ctaLabel: string | null;
  dismissLabel: string | null;
  accent: string;
  emoji: string | null;
  sponsor: { on: boolean; name: string | null };
  couponCode: string | null;
  display: { closeAfterSeconds: number; allowNeverAgain: boolean };
}

const PHONE = { width: 270, height: 560 };
const WINDOW = PHONE.width - 40;
const MAX_PICTURE = PHONE.height * 0.56;

/** `{firstName}` and friends, as a member would read them. */
function sample(text: string | null): string | null {
  if (!text) return text;
  return text
    .replace(/\{firstName\}/g, 'Asha')
    .replace(/\{coins\}/g, '1,240')
    .replace(/\{goal\}/g, '8,000')
    .replace(/\{coupon\}/g, 'CODE')
    .replace(/\[([^[\]]*)\]/g, '$1');
}

function Picture({ url, width, height, sponsor }: { url: string | null; width: number; height: number; sponsor: string | null }) {
  return (
    <Box sx={{ position: 'relative', width, height, borderRadius: '14px', overflow: 'hidden', bgcolor: 'grey.300', flexShrink: 0 }}>
      {url ? (
        <Box component="img" src={url} alt="" sx={{ width: '100%', height: '100%', objectFit: 'cover', display: 'block' }} />
      ) : (
        <Stack sx={{ height: '100%', alignItems: 'center', justifyContent: 'center', color: 'grey.600' }} spacing={0.5}>
          <Iconify icon="solar:gallery-wide-bold-duotone" width={28} />
          <Typography variant="caption">Pick a picture</Typography>
        </Stack>
      )}
      {sponsor && <Sponsor text={sponsor} />}
    </Box>
  );
}

function Sponsor({ text, inline }: { text: string; inline?: boolean }) {
  return (
    <Box
      sx={{
        ...(inline ? {} : { position: 'absolute', top: 8, left: 8 }),
        bgcolor: 'rgba(15,23,42,0.66)',
        color: '#F8FAFC',
        px: 0.75,
        py: 0.25,
        borderRadius: '6px',
        fontSize: 9,
        fontWeight: 700,
        letterSpacing: 0.4,
        maxWidth: 180,
        whiteSpace: 'nowrap',
        overflow: 'hidden',
        textOverflow: 'ellipsis',
      }}
    >
      {text}
    </Box>
  );
}

function Cta({ label, tint, width }: { label: string; tint: string; width?: number | string }) {
  return (
    <Box
      sx={{
        width: width ?? '100%',
        bgcolor: tint,
        color: '#fff',
        borderRadius: 999,
        py: 1,
        textAlign: 'center',
        fontSize: 13,
        fontWeight: 700,
        whiteSpace: 'nowrap',
        overflow: 'hidden',
        textOverflow: 'ellipsis',
      }}
    >
      {label} →
    </Box>
  );
}

function Coupon({ code, light }: { code: string; light?: boolean }) {
  return (
    <Box
      sx={{
        border: '1.5px dashed',
        borderColor: light ? 'rgba(248,250,252,0.7)' : 'rgba(15,23,42,0.5)',
        color: light ? '#F8FAFC' : 'text.primary',
        borderRadius: '8px',
        px: 1.25,
        py: 0.25,
        fontWeight: 800,
        letterSpacing: 1.6,
        fontSize: 12,
      }}
    >
      {code}
    </Box>
  );
}

function Close({ wait }: { wait: number }) {
  return (
    <Box
      sx={{
        width: 26,
        height: 26,
        borderRadius: '50%',
        bgcolor: 'rgba(15,23,42,0.62)',
        color: '#F8FAFC',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        fontSize: 11,
        fontWeight: 800,
      }}
    >
      {wait > 0 ? wait : <Iconify icon="mingcute:close-line" width={14} />}
    </Box>
  );
}

/**
 * A phone showing the pop-up over Home, drawn the way the app draws it —
 * close enough to judge a picture's crop, the words' length and the
 * button, which is what an operator is deciding while they type. The app
 * owns the real palette and type; this is the shape of it.
 */
export function PopupPreview({ popup, pages = 1 }: { popup: PreviewPopup; pages?: number }) {
  const tint = ACCENT_HEX[popup.accent] ?? ACCENT_HEX.brand;
  const sponsor = popup.sponsor.on ? (popup.sponsor.name ? `Sponsored · ${popup.sponsor.name}` : 'Sponsored') : null;
  const ratio = ratioOf(popup.aspect);
  const fit = (width: number, max: number) => {
    const height = width / ratio;
    return height <= max ? { width, height } : { width: max * ratio, height: max };
  };
  const title = sample(popup.title);
  const message = sample(popup.message);
  const never = popup.display.allowNeverAgain;

  return (
    <Box
      aria-label="How the pop-up looks on a phone"
      sx={{
        width: PHONE.width,
        height: PHONE.height,
        borderRadius: '34px',
        border: '8px solid',
        borderColor: 'grey.900',
        position: 'relative',
        overflow: 'hidden',
        bgcolor: '#F4F5F7',
        mx: 'auto',
        boxShadow: 6,
      }}
    >
      {/* Home, behind it. */}
      <Stack spacing={1.25} sx={{ p: 2, pt: 4 }}>
        <Box sx={{ height: 14, width: 120, borderRadius: 1, bgcolor: 'grey.300' }} />
        <Box sx={{ height: 120, borderRadius: 3, bgcolor: 'grey.200' }} />
        <Stack direction="row" spacing={1.25}>
          <Box sx={{ flex: 1, height: 70, borderRadius: 3, bgcolor: 'grey.200' }} />
          <Box sx={{ flex: 1, height: 70, borderRadius: 3, bgcolor: 'grey.200' }} />
        </Stack>
        <Box sx={{ height: 90, borderRadius: 3, bgcolor: 'grey.200' }} />
      </Stack>
      <Box sx={{ position: 'absolute', inset: 0, bgcolor: 'rgba(0,0,0,0.6)' }} />

      {popup.layout === 'fullscreen' ? (
        <Box sx={{ position: 'absolute', inset: 0, bgcolor: 'grey.300' }}>
          {popup.imageUrl && (
            <Box component="img" src={popup.imageUrl} alt="" sx={{ width: '100%', height: '100%', objectFit: 'cover', display: 'block' }} />
          )}
          <Box sx={{ position: 'absolute', left: 0, right: 0, bottom: 0, height: '38%', background: 'linear-gradient(transparent, rgba(0,0,0,0.55))' }} />
          <Box sx={{ position: 'absolute', top: 14, right: 12 }}>
            <Close wait={popup.display.closeAfterSeconds} />
          </Box>
          {sponsor && (
            <Box sx={{ position: 'absolute', top: 16, left: 12 }}>
              <Sponsor text={sponsor} inline />
            </Box>
          )}
          <Stack spacing={1} sx={{ position: 'absolute', left: 16, right: 16, bottom: 22, alignItems: 'center' }}>
            {popup.couponCode && <Coupon code={popup.couponCode} light />}
            {popup.ctaLabel && <Cta label={popup.ctaLabel} tint={tint} width="85%" />}
            {never && <Typography sx={{ fontSize: 10, color: 'rgba(248,250,252,0.85)', textDecoration: 'underline' }}>Don&apos;t show this again</Typography>}
          </Stack>
        </Box>
      ) : (
        <Stack sx={{ position: 'absolute', inset: 0, alignItems: 'center', justifyContent: 'center', px: '12px' }}>
          <Stack sx={{ width: WINDOW, alignItems: 'flex-end', mb: 0.75 }}>
            <Close wait={popup.display.closeAfterSeconds} />
          </Stack>
          {popup.layout === 'card' ? (
            <Box sx={{ width: WINDOW, bgcolor: 'background.paper', borderRadius: '14px', overflow: 'hidden' }}>
              {popup.imageUrl ? (
                <Picture url={popup.imageUrl} {...fit(WINDOW, MAX_PICTURE * 0.6)} sponsor={sponsor} />
              ) : (
                <Box sx={{ position: 'relative', height: 92, bgcolor: tint, display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: 44 }}>
                  {popup.emoji || '🎁'}
                  {sponsor && <Sponsor text={sponsor} />}
                </Box>
              )}
              <Stack spacing={0.75} sx={{ p: 1.75, textAlign: 'center', alignItems: 'center' }}>
                {title && <Typography sx={{ fontWeight: 800, fontSize: 16, lineHeight: 1.25 }}>{title}</Typography>}
                {message && <Typography sx={{ fontSize: 12, color: 'text.secondary' }}>{message}</Typography>}
                {popup.couponCode && <Coupon code={popup.couponCode} />}
                <Cta label={popup.ctaLabel || 'Open'} tint={tint} />
                {popup.dismissLabel && <Typography sx={{ fontSize: 12, fontWeight: 700, color: 'text.secondary' }}>{popup.dismissLabel}</Typography>}
                {never && <Typography sx={{ fontSize: 10, color: 'text.disabled', textDecoration: 'underline' }}>Don&apos;t show this again</Typography>}
              </Stack>
            </Box>
          ) : (
            <Stack spacing={1} sx={{ alignItems: 'center' }}>
              <Picture url={popup.imageUrl} {...fit(WINDOW, MAX_PICTURE)} sponsor={sponsor} />
              {popup.couponCode && <Coupon code={popup.couponCode} light />}
              {popup.ctaLabel && <Cta label={popup.ctaLabel} tint={tint} width={fit(WINDOW, MAX_PICTURE).width} />}
              {never && <Typography sx={{ fontSize: 10, color: 'rgba(248,250,252,0.85)', textDecoration: 'underline' }}>Don&apos;t show this again</Typography>}
            </Stack>
          )}
          {pages > 1 && (
            <Stack direction="row" spacing={0.5} sx={{ mt: 1.25 }}>
              {Array.from({ length: pages }, (_, at) => (
                <Box key={at} sx={{ width: at === 0 ? 14 : 5, height: 5, borderRadius: 3, bgcolor: at === 0 ? '#F8FAFC' : 'rgba(248,250,252,0.45)' }} />
              ))}
            </Stack>
          )}
        </Stack>
      )}
    </Box>
  );
}
