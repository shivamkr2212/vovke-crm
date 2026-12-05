import { Suspense } from 'react';

import { PageHeader, PageSkeleton } from '@/src/components/ui';
import { DashboardContent } from '@/src/layout/dashboard/main';
import { readEnum, readNumber, readString, type SearchParams } from '@/src/lib/search-params';
import { QuestionsView } from '@/src/sections/questions/view';

export const metadata = { title: 'Questions · Vokve Admin' };

export default function Page({ searchParams }: { searchParams: Promise<SearchParams> }) {
  return (
    <DashboardContent maxWidth="xl">
      <PageHeader
        title="Questions"
        subtitle="What members asked on the product pages. Nothing is public until it is answered here — answering publishes it and tells the member."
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
    <QuestionsView
      query={{
        state: readEnum(params, 'state', ['pending', 'answered', 'rejected', 'all'] as const, 'pending'),
        q: readString(params, 'q'),
        itemId: readString(params, 'itemId'),
        limit: readNumber(params, 'limit', 25, 1, 100),
        offset: readNumber(params, 'offset', 0, 0, 100_000),
      }}
    />
  );
}
