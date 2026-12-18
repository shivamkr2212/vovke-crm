import { Suspense } from 'react';

import Stack from '@mui/material/Stack';

import { PanelSkeleton } from '@/src/components/ui';
import { readNumber, type SearchParams } from '@/src/lib/search-params';
import { MemberLogins } from '@/src/sections/users/logins-view';
import { MemberSignOuts } from '@/src/sections/users/sign-outs-view';

export const metadata = { title: 'Sign-ins · Vokve Admin' };

export default function Page({
  params,
  searchParams,
}: {
  params: Promise<{ userId: string }>;
  searchParams: Promise<SearchParams>;
}) {
  return (
    <Stack spacing={3}>
      <Suspense fallback={<PanelSkeleton height={240} />}>
        <SignOutsLoader params={params} search={searchParams} />
      </Suspense>
      <Suspense fallback={<PanelSkeleton height={360} />}>
        <Loader params={params} search={searchParams} />
      </Suspense>
    </Stack>
  );
}

async function SignOutsLoader({
  params,
  search,
}: {
  params: Promise<{ userId: string }>;
  search: Promise<SearchParams>;
}) {
  const [{ userId }, query] = await Promise.all([params, search]);
  return <MemberSignOuts userId={userId} offset={readNumber(query, 'signOutsOffset', 0, 0, 100_000)} />;
}

async function Loader({
  params,
  search,
}: {
  params: Promise<{ userId: string }>;
  search: Promise<SearchParams>;
}) {
  const [{ userId }, query] = await Promise.all([params, search]);
  return (
    <MemberLogins
      userId={userId}
      limit={readNumber(query, 'limit', 50, 1, 200)}
      offset={readNumber(query, 'offset', 0, 0, 100_000)}
    />
  );
}
