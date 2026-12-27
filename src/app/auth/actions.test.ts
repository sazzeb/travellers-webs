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

it('requires signup verification before password sign-in and opens the account dashboard', async () => {
  vi.mocked(accountRequest)
    .mockResolvedValueOnce(Response.json({ challenge_id: challenge }))
    .mockResolvedValueOnce(Response.json({ status: 'verified' }))
    .mockResolvedValueOnce(Response.json({ access_token: 's'.repeat(64), expires_in: 900 }));
  expect(await submit('signup', { name: 'Test', password, confirmation: password })).toEqual({
    challenge,
    error: '',
  });
  expect(await submit('verify-signup', { challenge, code: '01234567' })).toMatchObject({
    verified: true,
  });
  expect(jar.set).not.toHaveBeenCalled();
  expect(await submit('password', { password, screen: '61:775' })).toMatchObject({
    destination: '/account',
  });
  expect(vi.mocked(accountRequest).mock.calls.map(([path]) => path)).toEqual([
    'password/signup',
    'password/verify',
    'password/login',
  ]);
  expect(jar.set).toHaveBeenCalledWith(
    'travelwise_session',
    's'.repeat(64),
    expect.objectContaining({ httpOnly: true, path: '/', maxAge: 900 }),
  );
});

it('keeps rejected verification signed out, then redirects after successful verification', async () => {
  vi.mocked(accountRequest)
    .mockResolvedValueOnce(new Response(null, { status: 401 }))
    .mockResolvedValueOnce(Response.json({ access_token: 's'.repeat(64), expires_in: 86400 }));
  expect((await submit('verify', { code: '00000000', challenge })).error).toBeTruthy();
  expect(jar.set).not.toHaveBeenCalled();
  expect(await submit('verify', { code: '01234567', challenge })).toMatchObject({
    destination: '/account',
  });
});

it.each([false, true])(
  'clears the browser session and redirects on logout (platform unavailable: %s)',
  async (unavailable) => {
    jar.get.mockReturnValue({ value: 's'.repeat(64) });
    if (unavailable) vi.mocked(accountRequest).mockRejectedValueOnce(new Error('offline'));
    else vi.mocked(accountRequest).mockResolvedValueOnce(new Response(null, { status: 204 }));
    await expect(signOut()).rejects.toThrow(
      unavailable ? 'redirect:/auth?error=revocation' : 'redirect:/auth',
    );
    expect(jar.set).toHaveBeenCalledWith(
      'travelwise_session',
      '',
      expect.objectContaining({ maxAge: 0 }),
    );
  },
);

it.each([0, -1, 1.5, undefined])(
  'does not accept a bad session lifetime: %s',
  async (expires_in) => {
    vi.mocked(accountRequest).mockResolvedValueOnce(
      Response.json({ access_token: 'x'.repeat(64), expires_in }),
    );
    expect((await submit('password', { password })).error).toBeTruthy();
    expect(jar.set).not.toHaveBeenCalled();
  },
);

it('never accepts an unexpected token on a challenge-only step', async () => {
  vi.mocked(accountRequest).mockResolvedValueOnce(
    Response.json({ access_token: 'x'.repeat(64), expires_in: 900 }),
  );
  expect((await submit('email')).error).toBeTruthy();
  expect(jar.set).not.toHaveBeenCalled();
});

it.each(['password', 'verify'])(
  'stores a short-lived pending challenge instead of a session after %s',
  async (mode) => {
    const ticket = 'v'.repeat(43);
    vi.mocked(accountRequest).mockResolvedValueOnce(
      Response.json({ status: 'verification_required', verification_token: ticket }),
    );
    const result = await submit(mode, { password, challenge, code: '01234567' });
    expect(result.destination).toBe('/auth?verify=device');
    expect(JSON.stringify(result)).not.toContain(ticket);
    expect(jar.set).toHaveBeenCalledTimes(1);
    expect(jar.set).toHaveBeenCalledWith(
      'tw_device',
      ticket,
      expect.objectContaining({ httpOnly: true, maxAge: 300 }),
    );
  },
);
