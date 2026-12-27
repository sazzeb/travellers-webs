import { Suspense } from 'react';
import { redirect } from 'next/navigation';
import { SessionBoundary } from '@/features/auth/session-boundary';
import { verifiedAccount } from '@/features/auth/platform-session';
import { DesignPrototype } from './design-prototype';
import { routeScreens, routeOverlays } from './route-screens';

type DesignEntry = { path: string; screen?: string; overlay?: string };

export function DesignRoute(props: DesignEntry) {
  return (
    <Suspense fallback={<div role="status">Loading TravelWise…</div>}>
      <Entry {...props} />
    </Suspense>
  );
}

async function Entry({ path, screen, overlay }: DesignEntry) {
  const account = await verifiedAccount();
  const privatePage = ['/saved', '/planner', '/trips'].includes(path);
  if (privatePage && !account) redirect('/auth');
  return (
    <>
      {privatePage && account && <SessionBoundary scope={account.scope} />}
      <DesignPrototype
        owner={account?.id}
        dark={account?.dark}
        scope={account?.scope}
        travelerName={account?.name ?? null}
        photoUrl={account?.photoUrl}
        initialScreen={screen ?? routeScreens[path] ?? '7:996'}
        initialOverlay={overlay ?? routeOverlays[path]}
      />
    </>
  );
}
