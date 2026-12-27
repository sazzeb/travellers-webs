import { afterEach, expect, it, vi } from 'vitest';
import { GET } from './route';

vi.mock('next/cache', () => ({ cacheLife: vi.fn() }));

afterEach(() => vi.restoreAllMocks());

it('only offers recent positive USD rates for recognized currencies', async () => {
  const row = {
    base: 'USD',
    quote: 'EUR',
    rate: 0.86,
    date: new Date().toISOString().slice(0, 10),
  };
  vi.spyOn(globalThis, 'fetch').mockResolvedValue(
    Response.json([
      row,
      { ...row, quote: 'GBP', date: '1990-01-01' },
      { ...row, quote: 'CAD', date: '2999-01-01' },
      { ...row, quote: 'BTC' },
      { ...row, quote: 'USD' },
      { ...row, quote: 'JPY', rate: 0 },
      { ...row, quote: 'AUD', base: 'GBP' },
    ]),
  );
  expect(await (await GET()).json()).toEqual({ EUR: { rate: row.rate, date: row.date } });
  expect(fetch).toHaveBeenCalledWith(
    'https://api.frankfurter.dev/v2/rates?base=USD&date=' + row.date,
    expect.anything(),
  );
});

it('never invents a rate when the upstream feed is unavailable', async () => {
  vi.spyOn(globalThis, 'fetch').mockRejectedValue(new Error('offline'));
  const response = await GET();
  expect(response.status).toBe(503);
  expect(await response.json()).toEqual({});
});
