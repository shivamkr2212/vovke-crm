import Alert from '@mui/material/Alert';
import Grid from '@mui/material/Grid';
import Stack from '@mui/material/Stack';

import { Panel, Stat } from '@/src/components/ui';
import { adminGet } from '@/src/lib/api';
import { ago } from '@/src/lib/format';
import type { AppConfigView } from '@/src/lib/types';

import { blockOf, normaliseRows, rowsOf } from './blocks';
import { HomeLayoutForm } from './forms';

/**
 * App home (RULES P23): which blocks the app's Home screen draws, in what
 * order, under which headings — the step ring, the chart, the shortcuts,
 * the water card, and the two recommendation shelves (products and food),
 * the running challenges and the member's place on the board.
 *
 * One config key, `home.sections`, which the App config page lists too;
 * this is the page that says what each block is and moves them. The
 * phones read it each time Home opens, so a change here needs no release.
 */
export async function AppHomeView() {
  const config = await adminGet<AppConfigView>('/admin/config');
  const section = config.sections.find(entry => entry.section === 'home');
  const shipped = rowsOf((section?.defaults as { sections?: unknown } | undefined)?.sections);
  const stored = rowsOf((section?.effective as { sections?: unknown } | undefined)?.sections);
  const rows = normaliseRows(stored, shipped);
  const shippedTitles = Object.fromEntries(shipped.map(row => [row.id, row.title]));
  const isDefault = (section?.overrides.length ?? 0) === 0;

  const on = rows.filter(row => row.enabled);
  const picks = on.filter(row => row.id === 'products' || row.id === 'foods');

  return (
    <Stack spacing={3}>
      {!section && (
        <Alert severity="error" variant="outlined">
          The API does not know about Home’s layout yet — it needs the backend from 2026-12-04 or later (D-126).
        </Alert>
      )}

      <Grid container spacing={3}>
        <Grid size={{ xs: 12, sm: 6, md: 3 }}>
          <Stat
            label="Blocks on Home"
            value={`${on.length} of ${rows.length}`}
            icon="solar:smartphone-2-bold-duotone"
            goodDirection="none"
            hint={on.length === rows.length ? 'Every block is on' : `${rows.length - on.length} switched off`}
          />
        </Grid>
        <Grid size={{ xs: 12, sm: 6, md: 3 }}>
          <Stat
            label="First block"
            value={on[0] ? blockOf(on[0].id).label : '—'}
            icon="solar:double-alt-arrow-up-bold-duotone"
            goodDirection="none"
            hint="What a member sees under the greeting"
          />
        </Grid>
        <Grid size={{ xs: 12, sm: 6, md: 3 }}>
          <Stat
            label="Recommendation shelves"
            value={picks.length === 2 ? 'Both on' : picks.length === 1 ? `${blockOf(picks[0]!.id).label} only` : 'Off'}
            icon="solar:eye-bold-duotone"
            goodDirection="none"
            hint="Recommended products and recommended food"
          />
        </Grid>
        <Grid size={{ xs: 12, sm: 6, md: 3 }}>
          <Stat
            label="Last changed"
            value={isDefault ? 'Default' : ago(section?.updatedAt)}
            icon="solar:restart-bold-duotone"
            goodDirection="none"
            hint={isDefault ? 'The layout the app ships with' : section?.updatedBy ? `by ${section.updatedBy}` : 'Changed from the default'}
          />
        </Grid>
      </Grid>

      <Panel
        title="Home, block by block"
        subtitle="Move a block with the arrows, switch it off, or give a shelf its own heading. A shelf with nothing in it for a member — no picks, no running challenge — is left out on that member’s phone on its own."
      >
        <HomeLayoutForm key={JSON.stringify(rows)} rows={rows} shippedTitles={shippedTitles} isDefault={isDefault} />
      </Panel>
    </Stack>
  );
}
