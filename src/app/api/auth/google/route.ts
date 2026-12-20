import { randomBytes, createHash, timingSafeEqual } from 'node:crypto';
import { cookies } from 'next/headers';
import { NextResponse } from 'next/server';
import { accountRequest, sessionKey } from '@/features/auth/platform-session';

export async function GET(request: Request) {
  const url = new URL(request.url);
  const client = process.env.GOOGLE_CLIENT_ID;
  const secret = process.env.GOOGLE_CLIENT_SECRET;
  const production = process.env.NODE_ENV === 'production';
  const callback =
    process.env.GOOGLE_REDIRECT_URI || (!production && url.origin + '/api/auth/google');
  const jar = await cookies();
  const options = { httpOnly: true, secure: production, sameSite: 'lax' as const, path: '/' };
  const cookie = 'tw_google_flow';
  const screen = url.searchParams.get('screen') || '';
  let target = /^\d+:\d+$/.test(screen) ? screen : '';
  try {
    if (!client || !secret || !callback) throw new Error();
    if (!url.searchParams.has('code') && !url.searchParams.has('error')) {
      const start = await accountRequest('social/google/start', { method: 'POST' });
      if (!start.ok) throw new Error();
      const { nonce, provider_nonce } = await start.json();
      if (!nonce || !provider_nonce) throw new Error();
      const state = randomBytes(32).toString('hex');
      const verifier = randomBytes(48).toString('base64url');
      jar.set(cookie, JSON.stringify({ state, verifier, nonce, target }), {
        ...options,
        maxAge: 600,
      });
      const params = new URLSearchParams({
        client_id: client,
        redirect_uri: callback,
        response_type: 'code',
        scope: 'openid email profile',
        state,
        nonce: provider_nonce,
        code_challenge_method: 'S256',
        code_challenge: createHash('sha256').update(verifier).digest('base64url'),
      });
      return NextResponse.redirect('https://accounts.google.com/o/oauth2/v2/auth?' + params);
    }
    const flow = JSON.parse(jar.get(cookie)?.value || '{}');
    jar.delete(cookie);
    const state = url.searchParams.get('state') || '';
    if (
      !/^[a-f0-9]{64}$/.test(state) ||
      !flow.state ||
      !timingSafeEqual(Buffer.from(state), Buffer.from(flow.state))
    )
      throw new Error();
    target = /^\d+:\d+$/.test(flow.target) ? flow.target : '';
    const code = url.searchParams.get('code');
    if (!code) throw new Error();
    const tokens = await fetch('https://oauth2.googleapis.com/token', {
      method: 'POST',
      cache: 'no-store',
      signal: AbortSignal.timeout(10000),
      body: new URLSearchParams({
        client_id: client,
        client_secret: secret,
        redirect_uri: callback,
        grant_type: 'authorization_code',
        code,
        code_verifier: flow.verifier,
      }),
    });
    if (!tokens.ok) throw new Error();
    const { id_token } = await tokens.json();
    const verified = await accountRequest('social/google/verify', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ nonce: flow.nonce, id_token }),
    });
    // Only a short-lived completion timestamp; session and flow stay HttpOnly.
    jar.set('tw_google_response', String(Date.now()), {
      path: '/',
      secure: production,
      sameSite: 'lax',
      maxAge: 5,
    });
    if (!verified.ok) throw new Error();
    const session = await verified.json();
    if (!session.access_token) throw new Error();
    jar.set(sessionKey, session.access_token, {
      ...options,
      maxAge: Math.min(session.expires_in || 86400, 86400),
    });
    return NextResponse.redirect(
      new URL('/search' + (target ? '?screen=' + encodeURIComponent(target) : ''), url),
    );
  } catch {
    const params = new URLSearchParams({ error: 'google' });
    if (target) params.set('screen', target);
    return NextResponse.redirect(new URL('/auth?' + params, url));
  }
}
