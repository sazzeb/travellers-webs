import { Suspense } from 'react';

import { redirect } from 'next/navigation';
import { DesignPrototype } from '@/features/design/design-prototype';
import { routeScreens } from '@/features/design/route-screens';
import { verifiedAccount } from '@/features/auth/platform-session';

async function SearchEntry() {
  const account = await verifiedAccount();
  if (account) redirect('/account/trips?tab=search');
  return <DesignPrototype initialScreen={routeScreens['/search']} travelerName={null} />;
}

export default function Page() {
  return (
    <Suspense fallback={<p role="status">Checking your session…</p>}>
      <SearchEntry />
    </Suspense>
  );
}
