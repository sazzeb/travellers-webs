import { SessionBoundary } from '@/features/auth/session-boundary';
import { Suspense } from 'react';
import { notFound, redirect } from 'next/navigation';
import { verifiedAccount } from '@/features/auth/platform-session';
import { Dashboard } from './dashboard';
import { sections, aliases } from './sections';

type Props = { params?: Promise<{ section: string }> };

async function Workspace({ params }: Props) {
  const account = await verifiedAccount();
  if (!account) redirect('/auth');
  const requested = (await params)?.section ?? 'overview';
  const section = sections.find(([id]) => id === (aliases[requested] ?? requested));
  if (!section) notFound();
  return (
    <>
      <SessionBoundary scope={account.scope} />
      <Dashboard key={account.scope} account={account} section={section[0]} />
    </>
  );
}

export function AccountEntry(props: Props) {
  return (
    <Suspense fallback={<p role="status">Checking your session…</p>}>
      <Workspace {...props} />
    </Suspense>
  );
}
