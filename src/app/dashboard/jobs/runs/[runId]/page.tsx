import { Suspense } from 'react';

import { LinkButton, PageHeader, PageSkeleton } from '@/src/components/ui';
import { DashboardContent } from '@/src/layout/dashboard/main';
import { paths } from '@/src/layout/paths';
import { RunDetailView } from '@/src/sections/jobs/view';

export const metadata = { title: 'Job run · Vokve Admin' };

export default function Page({ params }: { params: Promise<{ runId: string }> }) {
  return (
    <DashboardContent maxWidth="xl">
      <PageHeader
        title="Job run"
        subtitle="One run of a script: what started it, what it returned, its error and its log."
        action={
          <LinkButton href={`${paths.dashboard.jobs.root}?tab=runs`} size="small" color="inherit">
            Run history
          </LinkButton>
        }
      />
      <Suspense fallback={<PageSkeleton />}>
        <Loader params={params} />
      </Suspense>
    </DashboardContent>
  );
}

async function Loader({ params }: { params: Promise<{ runId: string }> }) {
  const { runId } = await params;
  return <RunDetailView runId={runId} />;
}
