import { Suspense } from 'react';
import { redirect } from 'next/navigation';
import { TravelProvider } from '@/components/providers/travel-provider';
import { SiteHeader } from '@/components/layout/site-header';
import { SiteFooter } from '@/components/layout/site-footer';
import { verifiedSession } from '@/features/auth/platform-session';
import '@/styles/application.scss';
import { ResultView } from './result-view';

async function Explorer() {
  if (!(await verifiedSession())) redirect('/auth');
  return (
    <TravelProvider>
      <SiteHeader authenticated />
      <ResultView />
      <SiteFooter />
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
