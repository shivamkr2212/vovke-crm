import { Suspense } from 'react';

import { PageHeader, PageSkeleton } from '@/src/components/ui';
import { DashboardContent } from '@/src/layout/dashboard/main';
import { PopupsView } from '@/src/sections/popups/view';

export const metadata = { title: 'App-open pop-ups · Vokve Admin' };

export default function Page() {
  return (
    <DashboardContent maxWidth="xl">
      <PageHeader
        title="App-open pop-ups"
        subtitle="The banner that opens in a window over Home the moment the app starts — an offer, a new product, a sponsor's ad. Which ones, in what order, for whom, how often, or none at all."
      />
      <Suspense fallback={<PageSkeleton />}>
        <PopupsView />
      </Suspense>
    </DashboardContent>
  );
}
