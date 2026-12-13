import { redirect } from 'next/navigation';
import { DesignRoute } from '@/features/design/design-route';
import { verifiedSession } from '@/features/auth/platform-session';

export default async function Page({ searchParams }: { searchParams: Promise<{ screen?: string }> }) {
  if (!await verifiedSession()) {
    const screen = (await searchParams).screen ?? '';
    redirect(/^\d+:\d+$/.test(screen) ? '/auth?screen=' + encodeURIComponent(screen) : '/auth');
  }
  return <DesignRoute path="/search" />;
}
