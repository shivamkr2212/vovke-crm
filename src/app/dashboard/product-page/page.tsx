import { Suspense } from 'react';

import { PageHeader, PageSkeleton } from '@/src/components/ui';
import { DashboardContent } from '@/src/layout/dashboard/main';
import { ProductPageView } from '@/src/sections/product-page/view';

export const metadata = { title: 'Product page · Vokve Admin' };

export default function Page() {
  return (
    <DashboardContent maxWidth="xl">
      <PageHeader
        title="Product page"
        subtitle="What the app shows under a product — offer and promotion banners, similar products, reviews, questions, more for you, recommended, recently viewed — in what order. Live on every phone."
      />
      <Suspense fallback={<PageSkeleton />}>
        <ProductPageView />
      </Suspense>
    </DashboardContent>
  );
}
