import { Suspense } from 'react';

import { PageHeader, PageSkeleton, TextLink } from '@/src/components/ui';
import { DashboardContent } from '@/src/layout/dashboard/main';
import { paths } from '@/src/layout/paths';
import { readNumber, readString, type SearchParams } from '@/src/lib/search-params';
import { PopupDetailView } from '@/src/sections/popups/view';

export const metadata = { title: 'Pop-up · Vokve Admin' };

export default function Page({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<SearchParams> }) {
  return (
    <DashboardContent maxWidth="xl">
      <PageHeader
        title="Pop-up"
        subtitle={
          <TextLink href={paths.dashboard.popups.root} variant="body2">
            ← All pop-ups
          </TextLink>
        }
      />
      <Suspense fallback={<PageSkeleton />}>
        <Loader params={params} search={searchParams} />
      </Suspense>
    </DashboardContent>
  );
}

async function Loader({ params, search }: { params: Promise<{ id: string }>; search: Promise<SearchParams> }) {
  const [{ id }, query] = await Promise.all([params, search]);
  return (
    <PopupDetailView
      id={id}
      days={readNumber(query, 'days', 30, 1, 365)}
      saved={readString(query, 'saved') === '1'}
      copied={readString(query, 'copied') === '1'}
    />
  );
}
