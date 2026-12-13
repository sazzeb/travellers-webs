import 'server-only';
import { cookies } from 'next/headers';

export const sessionKey = 'travelwise_session';

export async function accountRequest(path: string, init: RequestInit = {}) {
  const production = process.env.NODE_ENV === 'production';
  const base = process.env.PLATFORM_API_URL || (!production && 'http://127.0.0.1:8000');
  if (!base) throw new Error('Platform unavailable');
  const url = new URL(base);
  if (!(production ? ['https:'] : ['http:', 'https:']).includes(url.protocol)) throw new Error('Invalid platform');
  url.pathname = url.pathname.replace(/\/$/, '') + '/api/v1/auth/' + path;
  return fetch(url, { ...init, cache: 'no-store', redirect: 'error', signal: AbortSignal.timeout(10000) });
}

export async function verifiedSession() {
  const token = (await cookies()).get(sessionKey)?.value;
  if (!token) return null;
  const response = await accountRequest('me', { headers: { Authorization: 'Bearer ' + token } });
  if ([401, 403].includes(response.status)) return null;
  if (!response.ok) throw new Error('Session verification unavailable');
  return token;
}
