import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { GET } from './route';
import { accountRequest } from '@/features/auth/platform-session';

const stored = vi.hoisted(() => new Map<string, string>());
vi.mock('next/headers', () => ({
  cookies: async () => ({
    set: (name: string, value: string) => stored.set(name, value),
    get: (name: string) => ({ value: stored.get(name) }),
    delete: (name: string) => stored.delete(name),
  }),
}));
vi.mock('@/features/auth/platform-session', () => ({
  sessionKey: 'session',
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

it('returns to the requested search only after the platform verifies the Google token', async () => {
  vi.mocked(accountRequest).mockResolvedValueOnce(
    Response.json({ nonce: 'challenge', provider_nonce: 'provider-nonce' }),
  );
  const start = await GET(new Request(url + '?screen=61%3A775'));
  const provider = new URL(start.headers.get('location')!);
  expect(provider.origin).toBe('https://accounts.google.com');
  expect(provider.searchParams.get('code_challenge_method')).toBe('S256');
  vi.stubGlobal('fetch', vi.fn().mockResolvedValue(Response.json({ id_token: 'test-id-token' })));
  vi.mocked(accountRequest).mockResolvedValueOnce(Response.json({ access_token: 'test-session' }));
  const callback = await GET(
    new Request(url + '?code=test&state=' + provider.searchParams.get('state')),
  );
  expect(callback.headers.get('location')).toBe('http://localhost:3000/search?screen=61%3A775');
  expect(stored.get('session')).toBe('test-session');
  expect(stored.has('tw_google_flow')).toBe(false);
});

it('returns an unsuccessful callback to sign-in without establishing a session', async () => {
  const callback = await GET(new Request(url + '?error=access_denied'));
  expect(callback.headers.get('location')).toBe('http://localhost:3000/auth?error=google');
  expect(stored.has('session')).toBe(false);
});
