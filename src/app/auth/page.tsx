import { verifiedSession } from '@/features/auth/platform-session';
import { SignIn } from './sign-in';
import { signOut } from './actions';

export default async function Page({ searchParams }: { searchParams: Promise<{ screen?: string; error?: string }> }) {
  if (await verifiedSession()) return <section className="mx-auto my-16 grid max-w-sm gap-4">
    <h1>You’re signed in</h1><a href="/search">Search trips</a>
    <form action={signOut}><button>Sign out</button></form>
  </section>;
  const params = await searchParams;
  return <SignIn screen={params.screen ?? ''} googleError={params.error === 'google'} />;
}
