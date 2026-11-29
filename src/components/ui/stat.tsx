import type { ReactNode } from 'react';
import Link, { type LinkProps } from 'next/link';

import Box from '@mui/material/Box';
import Card from '@mui/material/Card';
import Stack from '@mui/material/Stack';
import Typography from '@mui/material/Typography';

import { Sparkline } from '@/src/components/charts';
import { Iconify } from '@/src/components/iconify/iconify';

/**
 * The stat tile: label in sentence case, the value in the same sans as
 * everything else, an optional signed delta against a *named* period, and an
 * optional sparkline.
 *
 * The delta's color says direction × whether up is good — a rise in refused
 * days is not a win — which is why `goodDirection` is a prop and not an
 * assumption.
 *
 * With `href` the whole tile is the link to what it counts — "Active today"
 * opens the members who were — and says so with an arrow and a hover. The
 * link wraps the card rather than `Card component={Link}`, for the same
 * reason `RowLink` does: a typed route cannot be inferred through MUI's
 * `component` prop, and the anchor is then the one real interactive element.
 */
export function Stat<RouteType>({
  label,
  value,
  hint,
  delta,
  deltaDirection,
  goodDirection = 'up',
  trend,
  icon,
  href,
}: {
  label: string;
  value: ReactNode;
  hint?: ReactNode;
  delta?: string;
  deltaDirection?: 'up' | 'down' | 'flat';
  goodDirection?: 'up' | 'down' | 'none';
  trend?: number[];
  icon?: string;
  /** Where the figure comes from, as a list: the tile becomes a link to it. */
  href?: LinkProps<RouteType>['href'];
}) {
  const tone =
    !deltaDirection || deltaDirection === 'flat' || goodDirection === 'none'
      ? 'text.secondary'
      : deltaDirection === goodDirection
        ? 'success.main'
        : 'error.main';

  const card = (
    <Card
      sx={{
        p: 2.5,
        height: 1,
        display: 'flex',
        flexDirection: 'column',
        gap: 1,
        ...(href && {
          transition: 'background-color 120ms, box-shadow 120ms',
          '&:hover': { bgcolor: 'action.hover' },
          '&:hover .stat-open': { color: 'primary.main', transform: 'translateX(2px)' },
        }),
      }}
    >
      <Stack direction="row" spacing={1} sx={{ alignItems: 'center' }}>
        {icon && <Iconify icon={icon} width={18} sx={{ color: 'text.disabled' }} />}
        <Typography variant="body2" sx={{ color: 'text.secondary', flex: 1, minWidth: 0 }}>
          {label}
        </Typography>
        {href && (
          <Iconify
            className="stat-open"
            icon="eva:arrow-ios-forward-fill"
            width={18}
            sx={{ color: 'text.disabled', transition: 'transform 120ms, color 120ms' }}
          />
        )}
      </Stack>

      {/* A value with no space in it (a config key, an email) breaks onto the
          next line rather than running out of the card, which clips it. */}
      <Typography variant="h3" sx={{ lineHeight: 1.1, minWidth: 0, overflowWrap: 'anywhere' }}>
        {value}
      </Typography>

      <Stack direction="row" spacing={1} sx={{ alignItems: 'center', mt: 'auto', minHeight: 20 }}>
        {delta && (
          <Stack direction="row" spacing={0.25} sx={{ alignItems: 'center', color: tone }}>
            <Iconify
              width={16}
              icon={
                deltaDirection === 'up'
                  ? 'eva:trending-up-fill'
                  : deltaDirection === 'down'
                    ? 'eva:trending-down-fill'
                    : 'eva:minus-fill'
              }
            />
            <Typography variant="caption" sx={{ fontWeight: 600 }}>
              {delta}
            </Typography>
          </Stack>
        )}
        {hint && (
          <Typography variant="caption" sx={{ color: 'text.disabled', minWidth: 0 }}>
            {hint}
          </Typography>
        )}
      </Stack>

      {trend && trend.length > 1 && (
        <Box sx={{ mt: 0.5 }}>
          <Sparkline values={trend} />
        </Box>
      )}
    </Card>
  );

  if (!href) return card;
  // A plain `<Link>` around the card, never `component={Link}`: this is a
  // server component, and a function prop cannot cross into MUI's client
  // components (see `LinkButton`). The browser's own focus ring stays on.
  return (
    <Link href={href} style={{ display: 'block', height: '100%', color: 'inherit', textDecoration: 'none' }}>
      {card}
    </Link>
  );
}
