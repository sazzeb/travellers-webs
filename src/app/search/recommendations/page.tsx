import { SessionBoundary } from '@/features/auth/session-boundary';
import { Suspense } from 'react';
import { redirect } from 'next/navigation';
import { TravelProvider } from '@/components/providers/travel-provider';
import { TravelerShell } from '@/features/recommendations/traveler-context';
import { SiteFooter } from '@/components/layout/site-footer';
import { verifiedAccount } from '@/features/auth/platform-session';

import '@/styles/application.scss';

import { ResultView } from './result-view';

async function Explorer() {
  const account = await verifiedAccount();
  if (!account) redirect('/auth');
  return (
    <TravelProvider key={account.scope} owner={account.id}>
      <SessionBoundary scope={account.scope} />
      <TravelerShell
        id={account.id}
        name={account.name}
        photoUrl={account.photoUrl}
        dark={account.dark}
      >
        <ResultView scope={account.scope} />
        <SiteFooter />
      </TravelerShell>
    </TravelProvider>
  );
}

export default function Page() {
  return (
    <Suspense fallback={<p role="status">Loading recommendations…</p>}>
      <Explorer />
    </Suspense>
  );
}
