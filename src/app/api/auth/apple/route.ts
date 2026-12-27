import { randomBytes, timingSafeEqual } from 'node:crypto';
import { cookies } from 'next/headers';
import { NextResponse } from 'next/server';
import { appleConfig } from '@/features/auth/apple-config';
import { accountRequest, sessionScope, verifiedSession } from '@/features/auth/platform-session';
import {
  appleFlow,
  appleResponse,
  cookieOptions,
  setSession,
} from '@/features/auth/session-cookie';

const options = { ...cookieOptions, secure: true };
const failure = (url: URL, linking: boolean) =>
  NextResponse.redirect(
    new URL(linking ? '/account/profile?error=apple' : '/auth?error=apple', url),
    303,
  );

async function start(url: URL, linking: boolean) {
  try {
    const config = appleConfig();
    if (!config || config.origin !== url.origin) return failure(url, linking);
    const session = linking ? await verifiedSession() : null;
    if (linking && !session) return NextResponse.redirect(new URL('/auth', url), 303);
    const challenge = await accountRequest(
      'social/apple/start' + (linking ? '' : '?intent=signin'),
      { method: 'POST' },
    );
    if (!challenge.ok) throw new Error();
    const { nonce, provider_nonce } = await challenge.json();
    if (!nonce || !provider_nonce) throw new Error();
    const state = randomBytes(32).toString('hex');
    const jar = await cookies();
    jar.set(
      appleFlow,
      JSON.stringify({ state, nonce, scope: session ? sessionScope(session) : null }),
      { ...options, maxAge: 600 },
    );
    const params = new URLSearchParams({
      client_id: config.client,
      redirect_uri: config.callback,
      response_type: 'code',
      response_mode: 'form_post',
      scope: 'email',
      nonce: provider_nonce,
      state,
    });
    return NextResponse.redirect('https://appleid.apple.com/auth/authorize?' + params, 303);
  } catch {
    return failure(url, linking);
  }
}

export async function POST(request: Request) {
  const url = new URL(request.url);
  const origin = request.headers.get('origin');
  if (url.search) return new Response(null, { status: 403 });
  if (origin === url.origin) return start(url, true);
  // Apple's cross-site POST cannot read Lax cookies. Keep the code out of URLs,
  // then validate state and the original session on the top-level GET.
  if (
    origin !== 'https://appleid.apple.com' ||
    appleConfig()?.origin !== url.origin ||
    !request.headers.get('content-type')?.startsWith('application/x-www-form-urlencoded')
  )
    return new Response(null, { status: 403 });
  const form = await request.formData();
  const state = String(form.get('state') ?? '');
  const code = form.has('error') ? '' : String(form.get('code') ?? '');
  if (!/^[a-f0-9]{64}$/.test(state) || code.length > 1536) return failure(url, false);
  (await cookies()).set(appleResponse, JSON.stringify({ state, code }), { ...options, maxAge: 60 });
  return NextResponse.redirect(new URL('/api/auth/apple?complete=1', url), 303);
}

export async function GET(request: Request) {
  const url = new URL(request.url);
  if (!url.search) return start(url, false);
  if (url.search !== '?complete=1') return new Response(null, { status: 400 });
  const jar = await cookies();
  const pending = jar.get(appleFlow)?.value;
  const result = jar.get(appleResponse)?.value;
  jar.set(appleFlow, '', { ...options, maxAge: 0 });
  jar.set(appleResponse, '', { ...options, maxAge: 0 });
  let linking = false;
  try {
    const config = appleConfig();
    if (!config || config.origin !== url.origin) throw new Error();
    const flow = JSON.parse(pending || '{}');
    linking = !!flow.scope;
    const { state, code } = JSON.parse(result || '{}');
    if (
      !flow.nonce ||
      !code ||
      !state ||
      !flow.state ||
      !timingSafeEqual(Buffer.from(flow.state), Buffer.from(state))
    )
      throw new Error();
    const token = linking ? await verifiedSession() : null;
    if (linking && (!token || sessionScope(token) !== flow.scope)) throw new Error();
    const tokens = await fetch('https://appleid.apple.com/auth/token', {
      method: 'POST',
      cache: 'no-store',
      redirect: 'error',
      signal: AbortSignal.timeout(10000),
      body: new URLSearchParams({
        client_id: config.client,
        client_secret: config.secret,
        redirect_uri: config.callback,
        grant_type: 'authorization_code',
        code,
      }),
    });
    if (!tokens.ok) throw new Error();
    const { id_token } = await tokens.json();
    if (!id_token) throw new Error();
    const headers = new Headers({ 'Content-Type': 'application/json' });
    if (token) headers.set('Authorization', 'Bearer ' + token);
    const verified = await accountRequest(linking ? 'social/apple/link' : 'social/apple/verify', {
      method: 'POST',
      headers,
      body: JSON.stringify({ nonce: flow.nonce, id_token }),
    });
    if (!linking && verified.status === 409)
      return NextResponse.redirect(new URL('/auth?error=link', url), 303);
    if (!verified.ok) throw new Error();
    const target = linking ? '/account/profile' : setSession(jar, await verified.json());
    return NextResponse.redirect(new URL(target, url), 303);
  } catch {
    return failure(url, linking);
  }
}
