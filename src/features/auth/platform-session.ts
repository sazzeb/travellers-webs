import { platformBaseUrl, platformTarget } from '@/lib/platform-url';
import 'server-only';

import { createHash } from 'node:crypto';
import { cookies } from 'next/headers';
import { sessionKey, validToken } from './session-cookie';
import { appleConfig } from './apple-config';

export async function accountRequest(path: string, init: RequestInit = {}) {
  const base = platformBaseUrl();
  if (!base) throw new Error('Platform unavailable');
  const [endpoint, query = ''] = path.split('?', 2);
  const url = platformTarget(base, '/api/v1/auth/' + endpoint);
  if (!url) throw new Error('Invalid platform');
  url.search = query;
  return fetch(url, {
    ...init,
    cache: 'no-store',
    redirect: 'error',
    signal: AbortSignal.timeout(10000),
  });
}

export type Traveler = {
  id: string;
  name: string;
  email: string;
  googleLinked?: boolean;
  googleAvailable?: boolean;
  appleLinked?: boolean;
  appleAvailable?: boolean;
  phone?: string;
  photoUrl?: string;
  dark?: boolean;
  hasPassword?: boolean;
  hasPasskey?: boolean;
  deviceVerification?: boolean;
};

export function sessionScope(token: string) {
  return createHash('sha256')
    .update('travelwise:tab:' + token)
    .digest('hex');
}

async function session(passive = false) {
  const token = (await cookies()).get(sessionKey)?.value;
  if (!validToken(token)) return null;
  try {
    const response = await accountRequest(passive ? 'session/status' : 'profile', {
      headers: { Authorization: 'Bearer ' + token },
    });
    if (!response.ok) return null;
    const user = await response.json();
    if (
      typeof user?.id !== 'string' ||
      !user.id.trim() ||
      typeof user.email !== 'string' ||
      !user.email.includes('@')
    )
      return null;
    const name = typeof user.display_name === 'string' ? user.display_name.trim() : '';
    const scope = sessionScope(token);
    return {
      token,
      account: {
        scope,
        googleLinked: user.google_linked === true,
        appleLinked: user.apple_linked === true,
        appleAvailable: Boolean(user.apple_available && appleConfig()),
        googleAvailable: Boolean(
          user.google_available &&
          process.env.GOOGLE_CLIENT_ID &&
          process.env.GOOGLE_CLIENT_SECRET &&
          (process.env.NODE_ENV !== 'production' || process.env.GOOGLE_REDIRECT_URI),
        ),
        phone: typeof user.phone === 'string' ? user.phone : undefined,
        dark: typeof user.dark_theme === 'boolean' ? user.dark_theme : undefined,
        photoUrl: user.photo_id
          ? '/api/auth/photo/' + encodeURIComponent(user.photo_id)
          : undefined,
        hasPassword: user.has_password === true,
        hasPasskey: user.has_passkey === true,
        deviceVerification: user.device_verification === true,
        id: user.id,
        email: user.email,
        name: name || user.email.split('@')[0],
      },
    };
  } catch {
    return null;
  }
}

export async function verifiedAccount(
  passive = false,
): Promise<(Traveler & { scope: string }) | null> {
  return (await session(passive))?.account ?? null;
}

export async function verifiedSession(expectedOwner?: string) {
  const current = await session();
  if (!current || (expectedOwner !== undefined && expectedOwner !== current.account.id))
    return null;
  return current.token;
}
