import { Suspense } from 'react';

import { PageHeader, PageSkeleton } from '@/src/components/ui';
import { DashboardContent } from '@/src/layout/dashboard/main';
import { AppHomeView } from '@/src/sections/app-home/view';

export const metadata = { title: 'App home · Vokve Admin' };

export default function Page() {
  return (
    <DashboardContent maxWidth="xl">
      <PageHeader
        title="App home"
        subtitle="What the app's Home screen shows, in what order — the step cards, the recommended products and food, the challenges, the leaderboard — changed here, live on every phone."
      />
      <Suspense fallback={<PageSkeleton />}>
        <AppHomeView />
      </Suspense>
    </DashboardContent>
  );
}
