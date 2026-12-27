import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { GET, POST } from './route';
import { accountRequest, verifiedSession } from '@/features/auth/platform-session';
import { sessionKey } from '@/features/auth/session-cookie';

const jar = vi.hoisted(() => new Map<string, string>());
vi.mock('next/headers', () => ({
  cookies: async () => ({
    get: (name: string) => ({ value: jar.get(name) }),
    set: (name: string, value: string) => jar.set(name, value),
  }),
}));
vi.mock('@/features/auth/platform-session', () => ({
  verifiedSession: vi.fn(),
  accountRequest: vi.fn(),
  sessionScope: (token: string) => 'scope-' + token,
}));
const origin = 'https://travel.example.org';
const url = origin + '/api/auth/apple';
beforeEach(() => {
  vi.resetAllMocks();
  jar.clear();
  vi.stubEnv('APPLE_CLIENT_ID', 'web.test');
  vi.stubEnv('APPLE_CLIENT_SECRET', 'test-credential');
  vi.stubEnv('APPLE_REDIRECT_URI', url);
  vi.mocked(verifiedSession).mockResolvedValue('original');
  vi.stubGlobal(
    'fetch',
    vi.fn(async () => Response.json({ id_token: 'identity' })),
  );
});
afterEach(() => {
  vi.unstubAllGlobals();
  vi.unstubAllEnvs();
});

async function start(link = true) {
  vi.mocked(accountRequest).mockResolvedValueOnce(
    Response.json({ nonce: 'challenge', provider_nonce: 'apple-nonce' }),
  );
  const redirect = link
    ? await POST(new Request(url, { method: 'POST', headers: { origin } }))
    : await GET(new Request(url));
  const provider = new URL(redirect.headers.get('location')!);
  expect(provider.origin).toBe('https://appleid.apple.com');
  expect(provider.searchParams.get('nonce')).toBe('apple-nonce');
  expect(provider.searchParams.get('response_mode')).toBe('form_post');
  return provider.searchParams.get('state')!;
}

async function finish(state: string) {
  const response = await POST(
    new Request(url, {
      method: 'POST',
      headers: {
        origin: 'https://appleid.apple.com',
        'Content-Type': 'application/x-www-form-urlencoded',
      },
      body: new URLSearchParams({ state, code: 'temporary-code' }).toString(),
    }),
  );
  expect(response.headers.get('location')).toBe(url + '?complete=1');
  return GET(new Request(url + '?complete=1'));
}
it('links an Apple ID to the initiating session without signing in as a new user', async () => {
  const state = await start();
  vi.mocked(accountRequest).mockResolvedValueOnce(Response.json({ status: 'linked' }));
  expect((await finish(state)).headers.get('location')).toBe(origin + '/account/profile');
  const [path, request] = vi.mocked(accountRequest).mock.calls.at(-1)!;
  expect(path).toBe('social/apple/link');
  expect(new Headers(request?.headers).get('authorization')).toBe('Bearer original');
  expect(JSON.parse(String(request?.body))).toEqual({ nonce: 'challenge', id_token: 'identity' });
  expect(jar.has(sessionKey)).toBe(false);
  await GET(new Request(url + '?complete=1'));
  expect(fetch).toHaveBeenCalledTimes(1);
});
it('requires a matching state, original session and trusted POST origin', async () => {
  expect(
    (
      await POST(
        new Request(url, { method: 'POST', headers: { origin: 'https://other.example.org' } }),
      )
    ).status,
  ).toBe(403);
  await start();
  expect((await finish('a'.repeat(64))).headers.get('location')).toContain('profile?error=apple');
  const state = await start();
  vi.mocked(verifiedSession).mockResolvedValueOnce('different');
  expect((await finish(state)).headers.get('location')).toContain('profile?error=apple');
  expect(fetch).not.toHaveBeenCalled();
});
it('signs back in through the linked identity without allowing automatic registration', async () => {
  const state = await start(false);
  expect(accountRequest).toHaveBeenCalledWith('social/apple/start?intent=signin', {
    method: 'POST',
  });
  vi.mocked(accountRequest).mockResolvedValueOnce(
    Response.json({ access_token: 's'.repeat(64), expires_in: 86400 }),
  );
  expect((await finish(state)).headers.get('location')).toBe(origin + '/account');
  expect(vi.mocked(accountRequest).mock.calls.at(-1)![0]).toBe('social/apple/verify');
  expect(jar.get(sessionKey)).toBe('s'.repeat(64));
});

it('does not issue an Apple session while device verification is pending', async () => {
  const state = await start(false);
  vi.mocked(accountRequest).mockResolvedValueOnce(
    Response.json({ status: 'verification_required', verification_token: 'v'.repeat(43) }),
  );
  expect((await finish(state)).headers.get('location')).toBe(origin + '/auth?verify=device');
  expect(jar.has(sessionKey)).toBe(false);
  expect(jar.get('tw_device')).toBe('v'.repeat(43));
});
