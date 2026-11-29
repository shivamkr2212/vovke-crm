import { Suspense } from 'react';

import { PageHeader, PageSkeleton } from '@/src/components/ui';
import { DashboardContent } from '@/src/layout/dashboard/main';
import { readEnum, readNumber, readString, type SearchParams } from '@/src/lib/search-params';
import { FleetTrailView } from '@/src/sections/activity/view';

export const metadata = { title: 'Activity trail · Vokve Admin' };

const DAY = /^\d{4}-\d{2}-\d{2}$/;

export default function Page({ searchParams }: { searchParams: Promise<SearchParams> }) {
  return (
    <DashboardContent maxWidth="xl">
      <PageHeader
        title="Activity trail"
        subtitle="Pick a screen or an event and a window: how many members did it, and which ones."
      />
      <Suspense fallback={<PageSkeleton />}>
        <Loader search={searchParams} />
      </Suspense>
    </DashboardContent>
  );
}

async function Loader({ search }: { search: Promise<SearchParams> }) {
  const params = await search;
  // A hand-edited day that is not a day is dropped rather than sent to be refused.
  const day = (key: string) => {
    const value = readString(params, key);
    return DAY.test(value) ? value : '';
  };
  return (
    <FleetTrailView
      query={{
        days: readNumber(params, 'days', 7, 1, 90),
        from: day('from'),
        to: day('to'),
        screen: readString(params, 'screen').slice(0, 60),
        name: readString(params, 'name').slice(0, 60),
        platform: readEnum(params, 'platform', ['', 'ios', 'android'] as const, ''),
        view: readEnum(params, 'view', ['members', 'events'] as const, 'members'),
        sort: readEnum(params, 'sort', ['recent', 'most'] as const, 'recent'),
        limit: readNumber(params, 'limit', 25, 1, 100),
        offset: readNumber(params, 'offset', 0, 0, 100_000),
        cursor: readString(params, 'cursor').slice(0, 80),
      }}
    />
  );
}
