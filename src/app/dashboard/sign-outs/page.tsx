import { Suspense } from 'react';

import { PageHeader, PageSkeleton } from '@/src/components/ui';
import { DashboardContent } from '@/src/layout/dashboard/main';
import { SIGN_OUT_REASONS } from '@/src/lib/sign-outs';
import { readEnum, readNumber, readString, type SearchParams } from '@/src/lib/search-params';
import { FleetSignOutsView } from '@/src/sections/sign-outs/view';

export const metadata = { title: 'Sign-outs · Vokve Admin' };

export default function Page({ searchParams }: { searchParams: Promise<SearchParams> }) {
  return (
    <DashboardContent maxWidth="xl">
      <PageHeader
        title="Sign-outs"
        subtitle="Who was signed out, and why — the ones they did not choose first."
      />
      <Suspense fallback={<PageSkeleton />}>
        <Loader search={searchParams} />
      </Suspense>
    </DashboardContent>
  );
}

async function Loader({ search }: { search: Promise<SearchParams> }) {
  const params = await search;
  const reason = readString(params, 'reason');
  return (
    <FleetSignOutsView
      query={{
        days: readNumber(params, 'days', 7, 1, 180),
        // A hand-edited reason that is not one is dropped rather than sent to be refused.
        reason: reason in SIGN_OUT_REASONS ? reason : '',
        kind: readEnum(params, 'kind', ['auto', 'chosen', 'all'] as const, 'auto'),
        limit: readNumber(params, 'limit', 50, 1, 200),
        offset: readNumber(params, 'offset', 0, 0, 100_000),
      }}
    />
  );
}
