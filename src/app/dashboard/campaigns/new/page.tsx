import { Suspense } from 'react';

import { PageHeader, PanelSkeleton } from '@/src/components/ui';
import { DashboardContent } from '@/src/layout/dashboard/main';
import { readNumber, readString, type SearchParams } from '@/src/lib/search-params';
import type { CampaignBehaviour } from '@/src/lib/types';
import { NewCampaignView } from '@/src/sections/campaigns/view';

export const metadata = { title: 'New campaign · Vokve Admin' };

export default function Page({ searchParams }: { searchParams: Promise<SearchParams> }) {
  return (
    <DashboardContent maxWidth="xl">
      <PageHeader title="New campaign" subtitle="Who, what it says, how it reaches them, and when." />
      <Suspense fallback={<PanelSkeleton height={600} />}>
        <Loader search={searchParams} />
      </Suspense>
    </DashboardContent>
  );
}

/**
 * The Activity trail links here with the audience already picked —
 * `?topArea=shop`, `?screen=Cart`, `?did=add_to_cart&didNot=order_placed`.
 */
async function Loader({ search }: { search: Promise<SearchParams> }) {
  const params = await search;
  const behaviour: CampaignBehaviour = {};
  for (const key of ['topArea', 'area', 'screen', 'did', 'didNot'] as const) {
    const value = readString(params, key).slice(0, 60);
    if (value) behaviour[key] = value;
  }
  const days = readNumber(params, 'days', 14, 1, 90);
  const shopping = behaviour.topArea === 'shop' || behaviour.area === 'shop';
  return (
    <NewCampaignView
      seed={{
        name: readString(params, 'name').slice(0, 80) || undefined,
        category: shopping ? 'offer' : behaviour.topArea || behaviour.area ? 'information' : undefined,
        behaviour: Object.keys(behaviour).length > 0 ? { ...behaviour, days } : undefined,
      }}
    />
  );
}
