import { appleConfig } from '@/features/auth/apple-config';
import { SessionBoundary } from '@/features/auth/session-boundary';
import { Suspense } from 'react';
import { redirect } from 'next/navigation';
import { verifiedSession } from '@/features/auth/platform-session';
import { SignIn } from './sign-in';

type Props = { searchParams: Promise<{ screen?: string; error?: string; verify?: string }> };

async function AuthEntry({ searchParams }: Props) {
  const [token, params] = await Promise.all([verifiedSession(), searchParams]);
  const screen =
    typeof params.screen === 'string' && /^\d+:\d+$/.test(params.screen) ? params.screen : '';
  if (token) redirect('/account');
  return (
    <>
      <SessionBoundary scope={null} />
      <SignIn
        verifyDevice={params.verify === 'device'}
        linkRequired={params.error === 'link'}
        revocationError={params.error === 'revocation'}
        screen={screen}
        googleError={params.error === 'google'}
        appleEnabled={!!appleConfig()}
        appleError={params.error === 'apple'}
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
