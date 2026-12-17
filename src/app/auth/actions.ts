'use server';
import { cookies } from 'next/headers';
import { redirect } from 'next/navigation';
import { accountRequest, sessionKey } from '@/features/auth/platform-session';

export async function authenticate(_: { error: string; challenge: string }, data: FormData) {
  const mode = data.get('mode');
  const challenge = String(data.get('challenge') || '');
  const email = String(data.get('email') || '').trim();
  const signup = mode === 'signup';
  const verifyingSignup = mode === 'verify-signup';
  const verifying = mode === 'verify' || verifyingSignup;
  const password = mode === 'password';
  const name = String(data.get('name') ?? '').trim();
  const pass = String(data.get('password') ?? '');
  if (
    signup &&
    (!name ||
      name.length > 100 ||
      pass.length < 12 ||
      pass.length > 256 ||
      pass !== data.get('confirmation'))
  )
    return { challenge, error: 'Enter your name and matching passwords of 12–256 characters.' };
  if (!verifying && (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) || email.length > 254))
    return { challenge, error: 'Enter a valid email address.' };
  if (
    verifying &&
    (!/^[0-9]{8}$/.test(String(data.get('code'))) || !/^[A-Za-z0-9_-]{43}$/.test(challenge))
  )
    return { challenge, error: 'Enter the eight-digit code from your email.' };
  const body = verifying
    ? { challenge_id: challenge, code: data.get('code') }
    : signup
      ? { email, display_name: name, password: pass }
      : password
        ? { email, password: pass }
        : { email };
  try {
    const response = await accountRequest(
      verifyingSignup
        ? 'password/verify'
        : signup
          ? 'password/signup'
          : verifying
            ? 'email/verify'
            : password
              ? 'password/login'
              : 'email/start',
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(body),
      },
    );
    if (!response.ok)
      return {
        challenge,
        error:
          response.status === 429
            ? 'Too many attempts. Try again later.'
            : response.status >= 500
              ? 'Sign-in service unavailable. Try again.'
              : 'Check your details and try again.',
      };
    const result = await response.json();
    if (verifyingSignup && result.status === 'verified')
      return { challenge: '', error: '', verified: true };
    if (!verifying && !password && typeof result.challenge_id === 'string')
      return { challenge: result.challenge_id as string, error: '' };
    if (typeof result.access_token !== 'string' || !result.access_token) throw new Error();
    (await cookies()).set(sessionKey, result.access_token, {
      httpOnly: true,
      secure: process.env.NODE_ENV === 'production',
      sameSite: 'lax',
      path: '/',
      maxAge: Math.min(Number(result.expires_in) || 86400, 86400),
    });
  } catch {
    return { challenge, error: 'Sign-in service unavailable. Please try again.' };
  }
  const screen = String(data.get('screen') || '');
  return {
    challenge: '',
    error: '',
    destination: /^\d+:\d+$/.test(screen)
      ? '/search?screen=' + encodeURIComponent(screen)
      : '/search',
  };
}

export async function signOut() {
  const jar = await cookies();
  const token = jar.get(sessionKey)?.value;
  try {
    if (token)
      await accountRequest('logout', {
        method: 'POST',
        headers: { Authorization: 'Bearer ' + token },
      });
  } catch {
    // A platform outage must not keep this browser signed in.
  } finally {
    jar.delete(sessionKey);
  }
  redirect('/auth');
}
