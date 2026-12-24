import { SessionBoundary } from '@/features/auth/session-boundary';
import { Suspense } from 'react';
import { redirect } from 'next/navigation';
import { verifiedSession } from '@/features/auth/platform-session';
import { SignIn } from './sign-in';

type Props = { searchParams: Promise<{ screen?: string; error?: string }> };

async function AuthEntry({ searchParams }: Props) {
  const [token, params] = await Promise.all([verifiedSession(), searchParams]);
  const screen =
    typeof params.screen === 'string' && /^\d+:\d+$/.test(params.screen) ? params.screen : '';
  if (token) redirect('/account');
  return (
    <>
      <SessionBoundary scope={null} />
      <SignIn
        linkRequired={params.error === 'link'}
        revocationError={params.error === 'revocation'}
        screen={screen}
        googleError={params.error === 'google'}
      />
    </>
  );
}

export default function Page(props: Props) {
  return (
    <Suspense fallback={<p role="status">Checking your session…</p>}>
      <AuthEntry {...props} />
    </Suspense>
  );
}
