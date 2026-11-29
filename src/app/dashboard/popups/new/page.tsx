import { Suspense } from 'react';

import { PageHeader, PanelSkeleton, TextLink } from '@/src/components/ui';
import { DashboardContent } from '@/src/layout/dashboard/main';
import { paths } from '@/src/layout/paths';
import { NewPopupView } from '@/src/sections/popups/view';

export const metadata = { title: 'New pop-up · Vokve Admin' };

export default function Page() {
  return (
    <DashboardContent maxWidth="xl">
      <PageHeader
        title="New pop-up"
        subtitle={
          <TextLink href={paths.dashboard.popups.root} variant="body2">
            ← All pop-ups
          </TextLink>
        }
      />
      <Suspense fallback={<PanelSkeleton height={700} />}>
        <NewPopupView />
      </Suspense>
    </DashboardContent>
  );
}
