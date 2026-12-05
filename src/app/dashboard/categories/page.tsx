import { Suspense } from 'react';

import { PageHeader, PageSkeleton } from '@/src/components/ui';
import { DashboardContent } from '@/src/layout/dashboard/main';
import { readString, type SearchParams } from '@/src/lib/search-params';
import { CategoriesView } from '@/src/sections/catalogue/categories-view';

export const metadata = { title: 'Categories · Vokve Admin' };

export default function Page({ searchParams }: { searchParams: Promise<SearchParams> }) {
  return (
    <DashboardContent maxWidth="xl">
      <PageHeader
        title="Categories"
        subtitle="The shop's tree — Department › Shelf › Subcategory — what each part is carrying, and the writes that move products between them."
      />
      <Suspense fallback={<PageSkeleton />}>
        <Loader search={searchParams} />
      </Suspense>
    </DashboardContent>
  );
}

async function Loader({ search }: { search: Promise<SearchParams> }) {
  const params = await search;
  // A slug, not a fixed list: departments are rows an operator writes.
  return <CategoriesView department={readString(params, 'department').slice(0, 40)} />;
}
