import { Suspense } from 'react';

import { PageHeader, PageSkeleton } from '@/src/components/ui';
import { DashboardContent } from '@/src/layout/dashboard/main';
import { CampaignsView } from '@/src/sections/campaigns/view';

export const metadata = { title: 'Campaigns · Vokve Admin' };

export default function Page() {
  return (
    <DashboardContent maxWidth="xl">
      <PageHeader
        title="Campaigns"
        subtitle="An audience by what members do in the app — and a notification, an email or a banner to it."
      />
      <Suspense fallback={<PageSkeleton />}>
        <CampaignsView />
      </Suspense>
    </DashboardContent>
  );
}
