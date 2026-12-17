import { Suspense } from 'react';

import { redirect } from 'next/navigation';
import { DesignPrototype } from '@/features/design/design-prototype';
import { routeScreens } from '@/features/design/route-screens';
import { signOut } from '../auth/actions';
import { verifiedSession } from '@/features/auth/platform-session';

async function SearchEntry({ searchParams }: { searchParams: Promise<{ screen?: string }> }) {
  if (!(await verifiedSession())) {
    const screen = (await searchParams).screen ?? '';
    redirect(/^\d+:\d+$/.test(screen) ? '/auth?screen=' + encodeURIComponent(screen) : '/auth');
  }
  return (
    <DesignPrototype
      initialScreen={routeScreens['/search']}
      accountControl={
        <form action={signOut}>
          <button type="submit">Sign out</button>
        </form>
      }
    />
  );
}

export default function Page(props: Parameters<typeof SearchEntry>[0]) {
  return (
    <Suspense fallback={<p role="status">Checking your session…</p>}>
      <SearchEntry {...props} />
    </Suspense>
  );
}
