import { afterEach, expect, it, vi } from 'vitest';
import { verifiedAccount, verifiedSession } from './platform-session';

const get = vi.hoisted(() => vi.fn());
vi.mock('next/headers', () => ({ cookies: async () => ({ get }) }));
afterEach(() => {
  vi.unstubAllGlobals();
  get.mockReset();
});

it('rejects a missing cookie without requesting private data', async () => {
  const request = vi.fn();
  vi.stubGlobal('fetch', request);
  expect(await verifiedAccount()).toBeNull();
  expect(request).not.toHaveBeenCalled();
});

it('checks the session on each visit and rejects expired or malformed responses', async () => {
  get.mockReturnValue({ value: 's'.repeat(64) });
  const request = vi
    .fn()
    .mockResolvedValueOnce(
      Response.json({ id: '1', email: 'test@example.org', display_name: 'Sam' }),
    )
    .mockResolvedValueOnce(new Response(null, { status: 401 }))
    .mockResolvedValueOnce(Response.json({}))
    .mockRejectedValueOnce(new Error('offline'));
  vi.stubGlobal('fetch', request);
  expect(await verifiedAccount()).toMatchObject({
    id: '1',
    email: 'test@example.org',
    name: 'Sam',
  });
  expect(request).toHaveBeenCalledWith(
    expect.anything(),
    expect.objectContaining({
      cache: 'no-store',
      headers: { Authorization: 'Bearer ' + 's'.repeat(64) },
    }),
  );
  for (let i = 0; i < 3; i++) expect(await verifiedAccount()).toBeNull();
});

it('does not forward a malformed session cookie', async () => {
  get.mockReturnValue({ value: 'not-a-session' });
  const request = vi.fn();
  vi.stubGlobal('fetch', request);
  expect(await verifiedAccount()).toBeNull();
  expect(request).not.toHaveBeenCalled();
});

it('prevents a stale form from changing the next traveler’s profile', async () => {
  get.mockReturnValue({ value: 's'.repeat(64) });
  vi.stubGlobal('fetch', async () => Response.json({ id: 'next', email: 'next@example.org' }));
  expect(await verifiedSession('first')).toBeNull();
  expect(await verifiedSession('next')).toBe('s'.repeat(64));
});
