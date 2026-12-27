import 'server-only';

import { isIP } from 'node:net';

export function appleConfig() {
  const client = process.env.APPLE_CLIENT_ID;
  const secret = process.env.APPLE_CLIENT_SECRET;
  const callback = process.env.APPLE_REDIRECT_URI;
  if (!client || !secret || !callback || !URL.canParse(callback)) return null;
  const url = new URL(callback);
  if (
    url.protocol !== 'https:' ||
    !url.hostname.includes('.') ||
    isIP(url.hostname) ||
    url.username ||
    url.password ||
    url.pathname !== '/api/auth/apple' ||
    url.search ||
    url.hash
  )
    return null;
  return { client, secret, callback, origin: url.origin };
}
