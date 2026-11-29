import Box from '@mui/material/Box';
import LinearProgress from '@mui/material/LinearProgress';

/**
 * A progress bar that still moves in production.
 *
 * MUI's determinate `LinearProgress` draws its fill with an inline
 * `style="transform: …"`, and the panel's production CSP (`style-src` with a
 * nonce) refuses inline style attributes — the fill then sits at full width
 * whatever the figure. Here the width is an `sx` value, which becomes a
 * class in Emotion's nonce'd stylesheet. `busy` (the server still working,
 * nothing left to measure) is MUI's indeterminate bar, which animates by
 * class and is unaffected.
 */
export function Bar({ value, busy = false, height = 4 }: { value: number; busy?: boolean; height?: number }) {
  if (busy) return <LinearProgress sx={{ height, borderRadius: height / 2 }} />;
  const width = `${Math.max(0, Math.min(100, Math.round(value)))}%`;
  return (
    <Box
      role="progressbar"
      aria-valuenow={Math.round(value)}
      aria-valuemin={0}
      aria-valuemax={100}
      sx={{ height, borderRadius: height / 2, bgcolor: 'action.hover', overflow: 'hidden' }}
    >
      <Box sx={{ height: 1, width, bgcolor: 'primary.main', borderRadius: height / 2, transition: 'width 200ms linear' }} />
    </Box>
  );
}
