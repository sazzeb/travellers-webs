import 'server-only';
import { cookies } from 'next/headers';

const secure = process.env.NODE_ENV === 'production';
export const sessionKey = secure ? '__Host-travelwise_session' : 'travelwise_session';
export const flowKey = secure ? '__Host-tw_google_flow' : 'tw_google_flow';
export const cookieOptions = { secure, httpOnly: true, sameSite: 'lax' as const, path: '/' };

// Travel Server issues 48 random bytes, encoded as unpadded base64url.
export function validToken(token: unknown): token is string {
  return typeof token === 'string' && /^[A-Za-z0-9_-]{64}$/.test(token);
}

type Jar = Awaited<ReturnType<typeof cookies>>;

export function clearSession(jar: Jar) {
  // Deletion must also satisfy the __Host- cookie rules.
  for (const key of [sessionKey, flowKey]) jar.set(key, '', { ...cookieOptions, maxAge: 0 });
  if (secure) jar.delete('travelwise_session');
}

export function setSession(jar: Jar, result: { access_token?: unknown; expires_in?: unknown }) {
  const { access_token: token, expires_in: lifetime } = result;
  if (
    !validToken(token) ||
    typeof lifetime !== 'number' ||
    !Number.isSafeInteger(lifetime) ||
    lifetime <= 0
  )
    throw new Error('Invalid session response');
  if (secure) jar.delete('travelwise_session');
  jar.set(sessionKey, token, { ...cookieOptions, maxAge: Math.min(lifetime, 86400) });
}
