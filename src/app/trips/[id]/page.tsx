import { Suspense } from 'react';
import { DesignPrototype } from '@/features/design/design-prototype';
import { verifiedAccount } from '@/features/auth/platform-session';
import { redirect } from 'next/navigation';
import { SessionBoundary } from '@/features/auth/session-boundary';

async function TripContent({ params }: { params: Promise<{ id: string }> }) {
  await params;
  const account = await verifiedAccount();
  if (!account) redirect('/auth');
  return (
    <>
      <SessionBoundary scope={account.scope} />
      <DesignPrototype
        initialScreen="103:37"
        owner={account.id}
        dark={account.dark}
        travelerName={account.name}
        photoUrl={account.photoUrl}
      />
    </>
  );
}

export default function Page({ params }: { params: Promise<{ id: string }> }) {
  return (
    <Suspense fallback={<p className="container section">Opening your notebook…</p>}>
      <TripContent params={params} />
    </Suspense>
  );
}
