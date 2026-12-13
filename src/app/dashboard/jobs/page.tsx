import { Suspense } from 'react';

import { PageHeader, PageSkeleton } from '@/src/components/ui';
import { DashboardContent } from '@/src/layout/dashboard/main';
import { readEnum, readNumber, readString, type SearchParams } from '@/src/lib/search-params';
import { JobsView } from '@/src/sections/jobs/view';

export const metadata = { title: 'Scheduled jobs · Vokve Admin' };

export default function Page({ searchParams }: { searchParams: Promise<SearchParams> }) {
  return (
    <DashboardContent maxWidth="xl">
      <PageHeader
        title="Scheduled jobs"
        subtitle="What the server runs on its own clock — coin expiry, refunds, reminders, the weekly board — when each runs next, and whether the last run worked. Scripts come from the code; this page schedules and runs them."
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
    <JobsView
      query={{
        tab: readEnum(params, 'tab', ['jobs', 'scripts', 'runs'] as const, 'jobs'),
        category: readEnum(params, 'category', ['', 'Economy', 'Messages', 'Commerce', 'Members', 'Fitness', 'System'] as const, ''),
        kind: readEnum(params, 'kind', ['all', 'builtin', 'custom'] as const, 'all'),
        failing: readEnum(params, 'failing', ['all', 'failing'] as const, 'all'),
        jobId: readString(params, 'jobId'),
        scriptKey: readString(params, 'scriptKey'),
        status: readEnum(params, 'status', ['', 'queued', 'running', 'succeeded', 'failed', 'timed_out', 'abandoned', 'skipped'] as const, ''),
        trigger: readEnum(params, 'trigger', ['', 'schedule', 'manual'] as const, ''),
        offset: readNumber(params, 'offset', 0, 0, 100_000),
        pageSize: readNumber(params, 'pageSize', 25, 1, 100),
      }}
    />
  );
}
