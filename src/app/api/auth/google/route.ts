import { randomBytes, createHash, timingSafeEqual } from 'node:crypto';
import { cookies } from 'next/headers';
import { NextResponse } from 'next/server';
import { accountRequest, sessionScope, verifiedSession } from '@/features/auth/platform-session';
import {
  cookieOptions as options,
  flowKey as cookie,
  setSession,
} from '@/features/auth/session-cookie';

// Only the same-origin account form may initiate linking. Its callback must
// return to the exact session that initiated it, not just a matching email.
export async function POST(request: Request) {
  const url = new URL(request.url);
  if (request.headers.get('origin') !== url.origin || url.search)
    return new Response(null, { status: 403 });
  const token = await verifiedSession();
  if (!token) return NextResponse.redirect(new URL('/auth', url), 303);
  return google(request, sessionScope(token));
}

export async function GET(request: Request) {
  return google(request);
}

async function google(request: Request, linkScope?: string) {
  const url = new URL(request.url);
  const client = process.env.GOOGLE_CLIENT_ID;
  const secret = process.env.GOOGLE_CLIENT_SECRET;
  const production = process.env.NODE_ENV === 'production';
  const callback =
    process.env.GOOGLE_REDIRECT_URI || (!production && url.origin + '/api/auth/google');
  const jar = await cookies();
  const screen = url.searchParams.get('screen') || '';
  let target = /^\d+:\d+$/.test(screen) ? screen : '';
  try {
    if (!client || !secret || !callback) throw new Error();
    if (production && new URL(callback).protocol !== 'https:') throw new Error();
    if (!url.searchParams.has('code') && !url.searchParams.has('error')) {
      const start = await accountRequest('social/google/start', { method: 'POST' });
      if (!start.ok) throw new Error();
      const { nonce, provider_nonce } = await start.json();
      if (!nonce || !provider_nonce) throw new Error();
      const state = randomBytes(32).toString('hex');
      const verifier = randomBytes(48).toString('base64url');
      jar.set(cookie, JSON.stringify({ state, verifier, nonce, target, linkScope }), {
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
      if (linkScope) params.set('prompt', 'select_account');
      return NextResponse.redirect('https://accounts.google.com/o/oauth2/v2/auth?' + params, 303);
    }
    const pending = jar.get(cookie)?.value;
    jar.set(cookie, '', { ...options, maxAge: 0 });
    const flow = JSON.parse(pending || '{}');
    const state = url.searchParams.get('state') || '';
    if (
      !/^[a-f0-9]{64}$/.test(state) ||
      !flow.state ||
      !timingSafeEqual(Buffer.from(state), Buffer.from(flow.state))
    )
      throw new Error();
    target = /^\d+:\d+$/.test(flow.target) ? flow.target : '';
    linkScope = flow.linkScope;
    const token = linkScope ? await verifiedSession() : null;
    if (linkScope && (!token || sessionScope(token) !== linkScope)) throw new Error();
    const code = url.searchParams.get('code');
    if (!code) throw new Error();
    const tokens = await fetch('https://oauth2.googleapis.com/token', {
      method: 'POST',
      cache: 'no-store',
      redirect: 'error',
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
    const headers = new Headers({ 'Content-Type': 'application/json' });
    if (token) headers.set('Authorization', 'Bearer ' + token);
    const verified = await accountRequest(
      linkScope ? 'social/google/link' : 'social/google/verify',
      {
        method: 'POST',
        headers,
        body: JSON.stringify({ nonce: flow.nonce, id_token }),
      },
    );
    // Only a short-lived completion timestamp; session and flow stay HttpOnly.
    jar.set('tw_google_response', String(Date.now()), {
      path: '/',
      secure: production,
      sameSite: 'lax',
      maxAge: 5,
    });
    if (linkScope && verified.ok)
      return NextResponse.redirect(new URL('/account/connections', url));
    if (!linkScope && verified.status === 409)
      return NextResponse.redirect(new URL('/auth?error=link', url));
    if (!verified.ok) throw new Error();
    const session = await verified.json();
    setSession(jar, session);
    return NextResponse.redirect(new URL('/account', url));
  } catch {
    if (linkScope)
      return NextResponse.redirect(new URL('/account/connections?error=google', url), 303);
    const params = new URLSearchParams({ error: 'google' });
    if (target) params.set('screen', target);
    return NextResponse.redirect(new URL('/auth?' + params, url));
  }
}
