import { beforeEach, expect, it, vi } from 'vitest';
import { authenticate, signOut } from './actions';
import { accountRequest } from '@/features/auth/platform-session';

const jar = vi.hoisted(() => ({ get: vi.fn(), set: vi.fn(), delete: vi.fn() }));
vi.mock('next/headers', () => ({ cookies: async () => jar }));
vi.mock('next/navigation', () => ({
  redirect: (url: string) => {
    throw new Error('redirect:' + url);
  },
}));
vi.mock('@/features/auth/platform-session', () => ({
  accountRequest: vi.fn(),
  sessionKey: 'travelwise_session',
}));

const challenge = 'a'.repeat(43);
const password = 'test-only-password';
const state = { challenge: '', error: '' };
function submit(mode: string, fields: Record<string, string> = {}) {
  const form = new FormData();
  for (const [name, value] of Object.entries({ mode, email: 'test@example.org', ...fields }))
    form.set(name, value);
  return authenticate(state, form);
}
beforeEach(() => vi.resetAllMocks());

it('requires signup verification before password sign-in and resumes the requested search', async () => {
  vi.mocked(accountRequest)
    .mockResolvedValueOnce(Response.json({ challenge_id: challenge }))
    .mockResolvedValueOnce(Response.json({ status: 'verified' }))
    .mockResolvedValueOnce(Response.json({ access_token: 'test-session', expires_in: 900 }));
  expect(await submit('signup', { name: 'Test', password, confirmation: password })).toEqual({
    challenge,
    error: '',
  });
  expect(await submit('verify-signup', { challenge, code: '01234567' })).toMatchObject({
    verified: true,
  });
  expect(jar.set).not.toHaveBeenCalled();
  expect(await submit('password', { password, screen: '61:775' })).toMatchObject({
    destination: '/search?screen=61%3A775',
  });
  expect(vi.mocked(accountRequest).mock.calls.map(([path]) => path)).toEqual([
    'password/signup',
    'password/verify',
    'password/login',
  ]);
  expect(jar.set).toHaveBeenCalledWith(
    'travelwise_session',
    'test-session',
    expect.objectContaining({ httpOnly: true, path: '/', maxAge: 900 }),
  );
});

it('keeps rejected verification signed out, then redirects after successful verification', async () => {
  vi.mocked(accountRequest)
    .mockResolvedValueOnce(new Response(null, { status: 401 }))
    .mockResolvedValueOnce(Response.json({ access_token: 'test-session' }));
  expect((await submit('verify', { code: '00000000', challenge })).error).toBeTruthy();
  expect(jar.set).not.toHaveBeenCalled();
  expect(await submit('verify', { code: '01234567', challenge })).toMatchObject({
    destination: '/search',
  });
});

it.each([false, true])(
  'clears the browser session and redirects on logout (platform unavailable: %s)',
  async (unavailable) => {
    jar.get.mockReturnValue({ value: 'test-session' });
    if (unavailable) vi.mocked(accountRequest).mockRejectedValueOnce(new Error('offline'));
    else vi.mocked(accountRequest).mockResolvedValueOnce(new Response(null, { status: 204 }));
    await expect(signOut()).rejects.toThrow('redirect:/auth');
    expect(jar.delete).toHaveBeenCalledWith('travelwise_session');
  },
);
