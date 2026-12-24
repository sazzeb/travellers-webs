import { act, render, screen } from '@testing-library/react';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { RequestSpinner } from '@/components/ui/request-spinner';
import { trackGoogleNavigation, trackPlatformRequests } from './request-progress';

const url = '/api/platform/api/v1/trips/search';
const spinner = () => screen.queryByRole('status', { name: 'Processing request' });

beforeEach(() => {
  vi.useFakeTimers();
  render(<RequestSpinner />);
});
afterEach(() => {
  vi.useRealTimers();
  sessionStorage.clear();
});

it('resumes only the remaining time after a Google redirect and consumes the marker', () => {
  act(() => trackGoogleNavigation());
  expect(spinner()).toBeVisible();
  act(() => {
    window.dispatchEvent(new Event('pagehide'));
    vi.advanceTimersByTime(30000);
    document.cookie = 'tw_google_response=' + (Date.now() - 2000) + '; Path=/';
    window.dispatchEvent(new Event('pageshow'));
  });
  expect(document.cookie).not.toContain('tw_google_response');
  expect(spinner()).toBeVisible();
  act(() => vi.advanceTimersByTime(3000));
  expect(spinner()).toBeNull();
});

it.each(['POST', 'patch', 'PUT', 'UPDATE', 'DELETE'])(
  'waits for %s and holds for exactly five seconds after the response',
  async (method) => {
    let respond!: (response: Response) => void;
    const request = trackPlatformRequests(() => new Promise((resolve) => (respond = resolve)));
    let result!: Promise<Response>;
    act(() => {
      result = request(url, { method });
    });
    act(() => vi.advanceTimersByTime(12000));
    expect(spinner()).toBeVisible();
    const response = new Response(null, { status: 204 });
    await act(async () => {
      respond(response);
      expect(await result).toBe(response);
    });
    act(() => vi.advanceTimersByTime(4999));
    expect(spinner()).toBeVisible();
    act(() => vi.advanceTimersByTime(1));
    expect(spinner()).toBeNull();
  },
);

it('keeps one spinner through overlapping refreshes and an HTTP error', async () => {
  let resolve!: (value: Response) => void;
  const slow = trackPlatformRequests(() => new Promise((done) => (resolve = done)));
  const fast = trackPlatformRequests(async () => Response.json({}));
  let result!: Promise<Response>;
  await act(async () => {
    result = slow(new Request(location.origin + url, { method: 'PATCH' }));
    await fast(url, { method: 'POST' });
  });
  act(() => vi.advanceTimersByTime(6000));
  expect(spinner()).toBeVisible();
  await act(async () => {
    resolve(new Response(null, { status: 503 }));
    expect((await result).status).toBe(503);
  });
  act(() => vi.advanceTimersByTime(4000));
  await act(async () => {
    await fast(url, { method: 'POST' });
  });
  act(() => vi.advanceTimersByTime(4999));
  expect(spinner()).toBeVisible();
  act(() => vi.advanceTimersByTime(1));
  expect(spinner()).toBeNull();
});

it('ignores reads and unrelated writes and releases canceled requests', async () => {
  const request = trackPlatformRequests(async () => Response.json({}));
  await request(url);
  await request('https://example.org' + url, { method: 'POST' });
  await request('/analytics', { method: 'POST' });
  expect(spinner()).toBeNull();
  const error = new DOMException('Canceled', 'AbortError');
  const canceled = trackPlatformRequests(async () => {
    throw error;
  });
  await act(async () => {
    await expect(canceled(url, { method: 'POST' })).rejects.toBe(error);
  });
  expect(spinner()).toBeNull();
});

it('bounds a stalled sign-in request and releases the spinner on timeout', async () => {
  const deadline = new AbortController();
  const timeout = vi.spyOn(AbortSignal, 'timeout').mockReturnValue(deadline.signal);
  const request = trackPlatformRequests(
    (_input, init) =>
      new Promise((_resolve, reject) => {
        init?.signal?.addEventListener('abort', () => reject(init.signal?.reason));
      }),
  );
  try {
    let result!: Promise<Response>;
    act(() => {
      result = request('/auth', { method: 'POST', headers: { 'Next-Action': 'sign-in' } });
    });
    expect(timeout).toHaveBeenCalledWith(30000);
    expect(spinner()).toBeVisible();
    await act(async () => {
      deadline.abort(new DOMException('Timed out', 'TimeoutError'));
      await expect(result).rejects.toMatchObject({ name: 'TimeoutError' });
    });
    expect(spinner()).toBeNull();
  } finally {
    timeout.mockRestore();
  }
});
