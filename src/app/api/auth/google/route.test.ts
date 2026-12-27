import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { GET, POST } from './route';
import { accountRequest, verifiedSession } from '@/features/auth/platform-session';

const stored = vi.hoisted(() => new Map<string, string>());
vi.mock('next/headers', () => ({
  cookies: async () => ({
    set: (name: string, value: string) => stored.set(name, value),
    get: (name: string) => ({ value: stored.get(name) }),
    delete: (name: string) => stored.delete(name),
  }),
}));
vi.mock('@/features/auth/platform-session', () => ({
  verifiedSession: vi.fn(),
  sessionScope: (token: string) => 'test-scope-' + token,
  accountRequest: vi.fn(),
}));
const url = 'http://localhost:3000/api/auth/google';
beforeEach(() => {
  stored.clear();
  vi.stubEnv('GOOGLE_CLIENT_ID', 'test-client');
  vi.stubEnv('GOOGLE_CLIENT_SECRET', 'test-secret');
  vi.stubEnv('GOOGLE_REDIRECT_URI', url);
});
afterEach(() => {
  vi.unstubAllGlobals();
  vi.unstubAllEnvs();
});

it('opens the account only after the platform verifies the Google token', async () => {
  vi.mocked(accountRequest).mockResolvedValueOnce(
    Response.json({ nonce: 'challenge', provider_nonce: 'provider-nonce' }),
  );
  const start = await GET(new Request(url + '?screen=61%3A775'));
  const provider = new URL(start.headers.get('location')!);
  expect(provider.origin).toBe('https://accounts.google.com');
  expect(provider.searchParams.get('code_challenge_method')).toBe('S256');
  vi.stubGlobal('fetch', vi.fn().mockResolvedValue(Response.json({ id_token: 'test-id-token' })));
  vi.mocked(accountRequest).mockResolvedValueOnce(
    Response.json({ access_token: 's'.repeat(64), expires_in: 86400 }),
  );
  const callback = await GET(
    new Request(url + '?code=test&state=' + provider.searchParams.get('state')),
  );
  expect(callback.headers.get('location')).toBe('http://localhost:3000/account');
  expect(stored.get('travelwise_session')).toBe('s'.repeat(64));
  expect(stored.get('tw_google_flow')).toBe('');
});

it('returns an unsuccessful callback to sign-in without establishing a session', async () => {
  const callback = await GET(new Request(url + '?error=access_denied'));
  expect(callback.headers.get('location')).toBe('http://localhost:3000/auth?error=google');
  expect(stored.has('travelwise_session')).toBe(false);
});

it('rejects a mismatched state and consumes the pending Google flow', async () => {
  const exchange = vi.fn();
  vi.stubGlobal('fetch', exchange);
  stored.set('tw_google_flow', JSON.stringify({ state: 'a'.repeat(64) }));
  const response = await GET(new Request(url + '?code=test&state=' + 'b'.repeat(64)));
  expect(response.headers.get('location')).toContain('/auth?error=google');
  expect(exchange).not.toHaveBeenCalled();
  expect(stored.get('tw_google_flow')).toBe('');
  expect(stored.has('travelwise_session')).toBe(false);
});

it('requires same-origin linking and the original authenticated session at callback', async () => {
  const invalid = await POST(
    new Request(url, { method: 'POST', headers: { origin: 'https://example.org' } }),
  );
  expect(invalid.status).toBe(403);
  vi.mocked(verifiedSession).mockResolvedValueOnce('first').mockResolvedValueOnce('second');
  vi.mocked(accountRequest).mockResolvedValueOnce(
    Response.json({ nonce: 'challenge', provider_nonce: 'abc' }),
  );
  const start = await POST(
    new Request(url, { method: 'POST', headers: { origin: new URL(url).origin } }),
  );
  const state = new URL(start.headers.get('location')!).searchParams.get('state');
  const exchange = vi.fn();
  vi.stubGlobal('fetch', exchange);
  const callback = await GET(new Request(url + '?code=test&state=' + state));
  expect(callback.headers.get('location')).toContain('/account/connections?error=google');
  expect(exchange).not.toHaveBeenCalled();
});

it('links Google without replacing the existing session', async () => {
  vi.mocked(verifiedSession).mockResolvedValue('account-session');
  vi.mocked(accountRequest)
    .mockResolvedValueOnce(Response.json({ nonce: 'challenge', provider_nonce: 'abc' }))
    .mockResolvedValueOnce(Response.json({ status: 'linked' }));
  const start = await POST(
    new Request(url, { method: 'POST', headers: { origin: new URL(url).origin } }),
  );
  const state = new URL(start.headers.get('location')!).searchParams.get('state');
  vi.stubGlobal('fetch', vi.fn().mockResolvedValue(Response.json({ id_token: 'test-id-token' })));
  const callback = await GET(new Request(url + '?code=test&state=' + state));
  expect(callback.headers.get('location')).toContain('/account/connections');
  const [path, init] = vi.mocked(accountRequest).mock.calls.at(-1)!;
  expect(path).toBe('social/google/link');
  expect(new Headers(init?.headers).get('authorization')).toBe('Bearer account-session');
  expect(stored.has('travelwise_session')).toBe(false);
});

it('does not issue a Google session while device verification is pending', async () => {
  vi.mocked(accountRequest)
    .mockResolvedValueOnce(Response.json({ nonce: 'challenge', provider_nonce: 'provider-nonce' }))
    .mockResolvedValueOnce(
      Response.json({ status: 'verification_required', verification_token: 'v'.repeat(43) }),
    );
  const start = await GET(new Request(url));
  const state = new URL(start.headers.get('location')!).searchParams.get('state');
  vi.stubGlobal('fetch', vi.fn().mockResolvedValue(Response.json({ id_token: 'test-id-token' })));
  const response = await GET(new Request(url + '?code=test&state=' + state));
  expect(response.headers.get('location')).toBe('http://localhost:3000/auth?verify=device');
  expect(stored.has('travelwise_session')).toBe(false);
  expect(stored.get('tw_device')).toBe('v'.repeat(43));
});
