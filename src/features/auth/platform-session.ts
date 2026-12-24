import 'server-only';
import { createHash } from 'node:crypto';
import { cookies } from 'next/headers';

import { sessionKey, validToken } from './session-cookie';

export async function accountRequest(path: string, init: RequestInit = {}) {
  const production = process.env.NODE_ENV === 'production';
  const base = process.env.PLATFORM_API_URL || (!production && 'http://127.0.0.1:8000');
  if (!base) throw new Error('Platform unavailable');
  const url = new URL(base);
  if (
    !(production ? ['https:'] : ['http:', 'https:']).includes(url.protocol) ||
    url.username ||
    url.password ||
    url.search ||
    url.hash
  )
    throw new Error('Invalid platform');
  url.pathname = url.pathname.replace(/\/$/, '') + '/api/v1/auth/' + path;
  return fetch(url, {
    ...init,
    cache: 'no-store',
    redirect: 'error',
    signal: AbortSignal.timeout(10000),
  });
}

export type Traveler = { id: string; name: string; email: string; googleLinked?: boolean };

export function sessionScope(token: string) {
  return createHash('sha256')
    .update('travelwise:tab:' + token)
    .digest('hex');
}

async function session(passive = false) {
  const token = (await cookies()).get(sessionKey)?.value;
  if (!validToken(token)) return null;
  try {
    const response = await accountRequest(passive ? 'session/status' : 'me', {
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
