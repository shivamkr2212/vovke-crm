import { Suspense } from 'react';

import { PageHeader, PageSkeleton } from '@/src/components/ui';
import { DashboardContent } from '@/src/layout/dashboard/main';
import { readEnum, readNumber, type SearchParams } from '@/src/lib/search-params';
import { OtaView } from '@/src/sections/ota/view';

export const metadata = { title: 'OTA updates · Vokve Admin' };

export default function Page({ searchParams }: { searchParams: Promise<SearchParams> }) {
  return (
    <DashboardContent maxWidth="xl">
      <PageHeader
        title="OTA updates"
        subtitle="Every over-the-air update, how many phones took it, how many failed or crashed on it — and who is still behind."
      />
      <Suspense fallback={<PageSkeleton />}>
        <Loader search={searchParams} />
      </Suspense>
    </DashboardContent>
  );
}

async function Loader({ search }: { search: Promise<SearchParams> }) {
  const params = await search;
  return (
    <OtaView
      query={{
        days: readNumber(params, 'days', 7, 1, 90),
        show: readEnum(params, 'show', ['behind', 'all'] as const, 'behind'),
      }}
    />
  );
}
