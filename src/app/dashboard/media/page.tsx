import { Suspense } from 'react';

import { PageHeader, PageSkeleton } from '@/src/components/ui';
import { DashboardContent } from '@/src/layout/dashboard/main';
import { readEnum, readNumber, readString, type SearchParams } from '@/src/lib/search-params';
import { MediaUploadsProvider } from '@/src/sections/media/uploads';
import { MediaLibrary } from '@/src/sections/media/view';

export const metadata = { title: 'Images · Vokve Admin' };

export default function Page({ searchParams }: { searchParams: Promise<SearchParams> }) {
  return (
    // The container is what gives every dashboard page its side padding;
    // without it the library ran edge to edge against the nav and the window.
    <DashboardContent maxWidth="xl">
      <PageHeader
        title="Images"
        subtitle="Keep product photos in folders, upload a whole folder at once, and let a spreadsheet find each one by its name."
      />
      {/*
        The upload queue sits above the Suspense boundary: moving to another
        folder while a batch is going up re-renders the library, not the queue.
      */}
      <MediaUploadsProvider>
        <Suspense fallback={<PageSkeleton />}>
          <Loader search={searchParams} />
        </Suspense>
      </MediaUploadsProvider>
    </DashboardContent>
  );
}

async function Loader({ search }: { search: Promise<SearchParams> }) {
  const query = await search;
  return (
    <MediaLibrary
      folder={readString(query, 'folder')}
      q={readString(query, 'q')}
      kind={readString(query, 'kind')}
      sort={readEnum(query, 'sort', ['newest', 'name'] as const, 'newest')}
      offset={readNumber(query, 'offset', 0, 0, 100_000)}
      duplicates={readString(query, 'duplicates') === 'true'}
    />
  );
}
