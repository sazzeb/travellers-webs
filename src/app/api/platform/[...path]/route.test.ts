import { afterEach, expect, it, vi } from 'vitest';
import { GET, POST } from './route';

vi.mock('@/features/auth/platform-session', () => ({
  verifiedSession: async () => 'test-session',
}));

const origin = 'http://localhost:3000';
const validTrip = {
  builder: {
    departure_from: 'DFW',
    countries: ['US'],
    start_date: '2027-05-02',
    end_date: '2027-05-04',
    party: 'Solo',
    selections: { ACCOMMODATION: { 'Stay type': ['Hotel'] } },
  },
};

function searchRequest(method: 'GET' | 'POST', payload: unknown = validTrip) {
  const path = ['api', 'v1', 'trips', 'search'];
  if (method === 'GET') path.push('options');
  const request = new Request(origin + '/api/platform/' + path.join('/'), {
    method,
    headers: { origin },
    body: method === 'POST' ? JSON.stringify(payload) : undefined,
  });
  return (method === 'POST' ? POST : GET)(request, { params: Promise.resolve({ path }) });
}

afterEach(() => {
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
});

it('only forwards the guest country code, without session credentials', async () => {
  const upstream = vi.fn().mockResolvedValue(Response.json({ country: 'FR', regions: [] }));
  vi.stubGlobal('fetch', upstream);
  const path = ['api', 'v1', 'destinations', 'locations'];
  const url = origin + '/api/platform/' + path.join('/');
  const context = { params: Promise.resolve({ path }) };
  expect((await GET(new Request(url + '?country=fr&extra=private'), context)).status).toBe(200);
  const [target, init] = upstream.mock.calls[0];
  expect(target.search).toBe('?country=FR');
  expect(init.headers.has('Authorization')).toBe(false);
  expect((await GET(new Request(url + '?country=invalid'), context)).status).toBe(400);
  expect((await POST(new Request(url, { method: 'POST' }), context)).status).toBe(404);
  expect(upstream).toHaveBeenCalledTimes(1);
});

it('forwards only a valid place prefix and offset without credentials', async () => {
  const upstream = vi.fn().mockResolvedValue(Response.json({ places: [], more: false }));
  vi.stubGlobal('fetch', upstream);
  const path = ['api', 'v1', 'destinations', 'suggestions'];
  const url = origin + '/api/platform/' + path.join('/');
  const context = { params: Promise.resolve({ path }) };
  expect((await GET(new Request(url + '?q=H'), context)).status).toBe(400);
  expect((await GET(new Request(url + '?q=Hou&offset=20&extra=private'), context)).status).toBe(
    200,
  );
  expect(upstream).toHaveBeenCalledTimes(1);
  const [target, init] = upstream.mock.calls[0];
  expect(target.search).toBe('?q=Hou&offset=20');
  expect(init.headers.has('Authorization')).toBe(false);
});

it('does not forward incomplete trip searches even if the form is bypassed', async () => {
  const upstream = vi.fn();
  vi.stubGlobal('fetch', upstream);
  for (const key of Object.keys(validTrip.builder)) {
    const response = await searchRequest('POST', {
      builder: { ...validTrip.builder, [key]: undefined },
    });
    expect(response.status).toBe(422);
  }
  expect(upstream).not.toHaveBeenCalled();
});

it.each([
  ['Unknown departure. Use a city name.', 'Leaving from'],
  [[{ loc: ['body', 'constraints', 'child_ages', 0], input: 'private' }], 'Travel party'],
  [[{ loc: ['body', 'builder'], msg: 'Use one HH:MM value for Earliest start' }], 'Activities'],
  [[{ loc: ['body', 'builder', 'total_budget_usd'], input: 'private' }], 'Budget & currency'],
  [
    [
      {
        loc: ['body', 'builder'],
        msg: 'Value error, Latest start must not precede earliest start',
        input: 'private',
      },
    ],
    'Activities',
  ],
  ['unexpected private details', 'trip selections'],
])('explains planner validation without disclosing raw inputs: %s', async (detail, expected) => {
  vi.stubGlobal('fetch', async () => Response.json({ detail }, { status: 422 }));
  const response = await searchRequest('POST');
  expect(response.status).toBe(422);
  const { error } = await response.json();
  expect(error).toContain(expected);
  expect(error).not.toContain('private');
});

it('allows longer itinerary searches without extending the options timeout', async () => {
  const timeout = vi.spyOn(AbortSignal, 'timeout');
  vi.stubGlobal('fetch', async () => Response.json({}));

  expect((await searchRequest('POST')).status).toBe(200);
  expect(timeout).toHaveBeenLastCalledWith(60_000);
  expect((await searchRequest('GET')).status).toBe(200);
  expect(timeout).toHaveBeenLastCalledWith(12_000);
});

it('returns a gateway timeout when the search deadline aborts the upstream request', async () => {
  vi.spyOn(AbortSignal, 'timeout').mockReturnValue(AbortSignal.abort());
  vi.stubGlobal('fetch', async (_url: URL, init: RequestInit) => {
    init.signal?.throwIfAborted();
    return Response.json({});
  });

  const response = await searchRequest('POST');
  expect(response.status).toBe(504);
  expect(await response.json()).toEqual({ error: 'Platform request timed out' });
});

it('checks the actual host and port when Next normalizes loopback URLs', async () => {
  const upstream = vi.fn(async () => Response.json({}));
  vi.stubGlobal('fetch', upstream);
  const path = ['api', 'v1', 'trips', 'search'];
  const send = (source: string) =>
    POST(
      new Request(origin + '/api/platform/' + path.join('/'), {
        method: 'POST',
        headers: { host: '127.0.0.1:3000', origin: source },
        body: JSON.stringify(validTrip),
      }),
      { params: Promise.resolve({ path }) },
    );
  expect((await send('http://127.0.0.1:3000')).status).toBe(200);
  expect((await send('http://127.0.0.1:3001')).status).toBe(403);
  expect((await send('https://unrelated.example')).status).toBe(403);
  expect(upstream).toHaveBeenCalledTimes(1);
});
