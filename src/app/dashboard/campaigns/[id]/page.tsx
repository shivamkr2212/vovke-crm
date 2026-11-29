import { Suspense } from 'react';

import { PageHeader, PageSkeleton, TextLink } from '@/src/components/ui';
import { DashboardContent } from '@/src/layout/dashboard/main';
import { paths } from '@/src/layout/paths';
import { readNumber, readString, type SearchParams } from '@/src/lib/search-params';
import { CampaignDetailView } from '@/src/sections/campaigns/view';

export const metadata = { title: 'Campaign · Vokve Admin' };

export default function Page({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<SearchParams>;
}) {
  return (
    <DashboardContent maxWidth="xl">
      <PageHeader
        title="Campaign"
        subtitle={
          <TextLink href={paths.dashboard.campaigns.root} variant="body2">
            ← All campaigns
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
    <CampaignDetailView
      id={id}
      days={readNumber(query, 'days', 30, 1, 365)}
      saved={readString(query, 'saved') === '1'}
    />
  );
}
