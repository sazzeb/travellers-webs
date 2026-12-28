import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { afterEach, expect, it, vi } from 'vitest';
import { DesignLayer } from './design-layer';
import { WeeklyStays, shuffledStays } from './weekly-stays';
import { localRate, rateText, viewerCurrency } from './stay-currency';

vi.mock('./visitor-postcard', () => ({ useVisitorPostcard: () => ({ countryCode: 'ES' }) }));

const price = {
  minimum: 89,
  maximum: 140,
  unit: 'night' as const,
  label: 'Queen',
  currency: 'EUR',
  source_url: null,
};
const stays = Array.from({ length: 32 }, (_, i) => ({
  id: String(i),
  name: 'Inn ' + i,
  country: String(i),
  countryName: 'Country ' + i,
  type: 'Hotel',
  city: 'City',
  price,
  source: null,
  attribution: null,
  photo: i.toString(16).padStart(64, '0'),
  photoSource: 'https://photos.example/' + i,
  url: 'https://stay.example/' + i,
}));
const currencies = { US: 'USD', ES: 'EUR', GB: 'GBP', CN: 'CNY', JP: 'JPY' };
const pool = { stays, currencies, expires: Math.floor(Date.now() / 1000) + 604800 };
const date = new Date().toISOString().slice(0, 10);
const rates = {
  EUR: { rate: 0.8, date },
  GBP: { rate: 0.7, date },
  CNY: { rate: 7, date },
  JPY: { rate: 150, date },
};

afterEach(() => {
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

it('samples without changing the original pool and rejects a repeated country', () => {
  const random = vi.spyOn(Math, 'random').mockReturnValue(0);
  const first = shuffledStays(stays);
  random.mockReturnValue(0.9);
  expect(shuffledStays(stays).slice(0, 8)).not.toEqual(first.slice(0, 8));
  expect(stays[0].id).toBe('0');
  expect(new Set(first).size).toBe(32);
  expect(() => shuffledStays([...stays.slice(0, -1), stays[0]])).toThrow();
  expect(() => shuffledStays(stays.slice(0, 31))).toThrow();
});

it.each(['7:996/7:1002', '7:3221/7:3227'])(
  'replaces only the intended homepage layer %s and backfills broken images',
  async (key) => {
    const fetcher = vi.fn((url: string) =>
      Promise.resolve(Response.json(url === '/api/budget-rates' ? rates : pool)),
    );
    vi.stubGlobal('fetch', fetcher);
    const { container } = render(
      <DesignLayer
        variables={{}}
        onAction={vi.fn()}
        layer={{
          key,
          id: key.split('/')[1],
          type: 'FRAME',
          name: 'Check out the accommodations',
          style: { width: 1440, height: 944, left: 0, top: 2456 },
        }}
      />,
    );
    expect(await screen.findAllByRole('article')).toHaveLength(8);
    expect(screen.queryByText(/Compare eight places/)).not.toBeInTheDocument();
    expect(screen.getAllByText('€89–€140')).toHaveLength(8);
    expect(screen.getAllByText('Queen · Per night')).toHaveLength(8);
    const image = container.querySelector('img')!;
    const first = screen.getAllByRole('heading', { level: 3 })[0].textContent;
    fireEvent.error(image);
    await waitFor(() => expect(screen.queryByText(first!)).not.toBeInTheDocument());
    expect(screen.getAllByRole('article')).toHaveLength(8);
    expect(fetcher).toHaveBeenCalledTimes(2);
  },
);

it('offers retry instead of showing stale or sample prices', async () => {
  vi.stubGlobal(
    'fetch',
    vi
      .fn()
      .mockResolvedValueOnce(Response.json({ ...pool, expires: 1 }))
      .mockImplementation((url: string) =>
        Promise.resolve(Response.json(url === '/api/budget-rates' ? rates : pool)),
      ),
  );
  render(<WeeklyStays style={{}} />);
  fireEvent.click(await screen.findByRole('button', { name: 'Try again' }));
  expect(await screen.findAllByRole('article')).toHaveLength(8);
});

it('preserves the currency and distinguishes a floor from a single price', () => {
  expect(rateText({ ...price, maximum: null })).toBe('From €89');
  expect(rateText({ ...price, maximum: 89 })).toBe('€89');
});

it.each([
  ['US', '$100–$200'],
  ['ES', '€80–€160'],
  ['GB', '£70–£140'],
  ['CN', '¥700–¥1,400'],
  ['JP', '¥15,000–¥30,000'],
])('shows the visitor currency for %s', (region, expected) => {
  const currency = viewerCurrency(currencies, region, 'en-US');
  const offer = { ...price, minimum: 80, maximum: 160 };
  expect(rateText(localRate(offer, currency, rates)!)).toBe(expected);
  expect(localRate({ ...offer, maximum: null }, currency, rates)?.maximum).toBeNull();
  expect(offer.currency).toBe('EUR');
});

it('uses a regional locale when location is unavailable and refuses stale or missing FX', () => {
  expect(viewerCurrency(currencies, '', 'en-GB')).toBe('GBP');
  expect(localRate(price, 'GBP', {})).toBeNull();
  expect(localRate(price, 'USD', { EUR: { rate: 0.8, date: '2010-01-01' } })).toBeNull();
  expect(localRate(price, 'GBP', { ...rates, GBP: { rate: 0, date } })).toBeNull();
});

it('backfills missing rates without rendering source currencies', async () => {
  const mixed = stays.map((s, i) => ({
    ...s,
    price: { ...price, currency: i < 24 ? 'XYZ' : 'USD', minimum: 100, maximum: 200 },
  }));
  vi.stubGlobal(
    'fetch',
    vi.fn((url: string) =>
      Promise.resolve(
        Response.json(url === '/api/budget-rates' ? rates : { ...pool, stays: mixed }),
      ),
    ),
  );
  render(<WeeklyStays style={{}} />);
  expect(await screen.findAllByText('€80–€160')).toHaveLength(8);
  expect(screen.queryByText(/XYZ|\$/)).not.toBeInTheDocument();
});
