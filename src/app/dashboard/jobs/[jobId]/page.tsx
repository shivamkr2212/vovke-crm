import { Suspense } from 'react';

import { LinkButton, PageHeader, PageSkeleton } from '@/src/components/ui';
import { DashboardContent } from '@/src/layout/dashboard/main';
import { paths } from '@/src/layout/paths';
import { JobDetailView } from '@/src/sections/jobs/view';

export const metadata = { title: 'Scheduled job · Vokve Admin' };

export default function Page({ params }: { params: Promise<{ jobId: string }> }) {
  return (
    <DashboardContent maxWidth="xl">
      <PageHeader
        title="Scheduled job"
        subtitle="When it runs, what it runs with, and how its runs went."
        action={
          <LinkButton href={paths.dashboard.jobs.root} size="small" color="inherit">
            All jobs
          </LinkButton>
        }
      />
      <Suspense fallback={<PageSkeleton />}>
        <Loader params={params} />
      </Suspense>
    </DashboardContent>
  );
}

async function Loader({ params }: { params: Promise<{ jobId: string }> }) {
  const { jobId } = await params;
  return <JobDetailView jobId={jobId} />;
}
