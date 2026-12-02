import { Suspense } from 'react';

import { PageHeader, PageSkeleton } from '@/src/components/ui';
import { DashboardContent } from '@/src/layout/dashboard/main';
import { readEnum, readNumber, readString, type SearchParams } from '@/src/lib/search-params';
import { WAITLIST_FILTERS, WaitlistView } from '@/src/sections/website/waitlist-view';

export const metadata = { title: 'Waitlist · Vokve Admin' };

export default function Page({ searchParams }: { searchParams: Promise<SearchParams> }) {
  return (
    <DashboardContent maxWidth="xl">
      <PageHeader
        title="Waitlist"
        subtitle="People who left their email on the website to hear the day the app is out."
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
    <WaitlistView
      query={{
        platform: readEnum(params, 'platform', WAITLIST_FILTERS, 'any'),
        q: readString(params, 'q'),
        limit: readNumber(params, 'limit', 50, 1, 200),
        offset: readNumber(params, 'offset', 0, 0, 1_000_000),
      }}
    />
  );
}
