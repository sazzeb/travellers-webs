import { act, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, expect, it, vi } from 'vitest';
import { DesignLayer } from './design-layer';
import { globalCards, selectEvents, WeeklyEvents } from './weekly-events';

vi.mock('./visitor-postcard', () => ({ useVisitorPostcard: () => ({ countryCode: 'GB' }) }));

const day = (i: number) => new Date(Date.UTC(2026, 11, 27 + i)).toISOString().slice(0, 10);
const events = Array.from({ length: 80 }, (_, i) => ({
  id: String(i),
  name: 'Festival ' + i,
  day: day(Math.floor(i / 10)),
  time: '20:30:00',
  type: 'Festival',
  city: 'Paris',
  country: 'FR',
  continent: 'EU',
  countryName: 'France',
  venue: 'Theatre',
  url: 'https://example.org/' + i,
  photo: i.toString(16).padStart(64, '0'),
  price: { unit: 'ticket' as const, currency: 'USD', minimum: 10, maximum: 50 },
}));
const pool = (offset: number) => ({
  events,
  today: day(offset),
  currencies: { GB: 'GBP' },
  expires: Math.floor(Date.now() / 1000) + 86400,
});

afterEach(() => {
  vi.useRealTimers();
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
});

it.each([0, 1, 2, 3, 4, 5, 6])('only samples this week from day %i onward', (offset) => {
  const selected = selectEvents(pool(offset));
  expect(selected).toHaveLength(70 - offset * 10);
  expect(selected.every((e) => e.day >= day(offset) && e.day <= day(6))).toBe(true);
  expect(new Set(selected).size).toBe(selected.length);
  expect(events[0].id).toBe('0');
});

it('spreads eight cards across countries and continents even when one market dominates', () => {
  const places = ['US:NA', 'CA:NA', 'GB:EU', 'ES:EU', 'AU:OC', 'IN:AS', 'NG:AF', 'AR:SA'];
  const cards = [...Array(40).fill('US:NA'), ...places].map((place, i) => {
    const [country, continent] = place.split(':');
    return { item: { ...events[i], country, continent }, price: events[i].price };
  });
  const selected = globalCards(cards, 8);
  expect(new Set(selected.map((c) => c.item.country)).size).toBe(8);
  expect(new Set(selected.slice(0, 6).map((c) => c.item.continent)).size).toBe(6);
  expect(cards).toHaveLength(48);
});

function setup() {
  let offset = 6;
  vi.stubGlobal(
    'fetch',
    vi.fn(async (url: string) =>
      Response.json(
        url === '/api/budget-rates'
          ? { GBP: { rate: 0.8, date: new Date().toISOString().slice(0, 10) } }
          : pool(offset),
      ),
    ),
  );
  return () => {
    offset++;
  };
}

it.each(['7:996/7:1003', '7:3221/7:3228'])(
  'renders eight dated local-currency cards and replaces failed photos for %s',
  async (key) => {
    setup();
    const { container } = render(
      <DesignLayer
        variables={{}}
        onAction={vi.fn()}
        layer={{
          key,
          id: key.split('/')[1],
          type: 'FRAME',
          name: 'Add event and cultural festival',
          style: { width: 1440, height: 884, top: 3400, left: 0 },
        }}
      />,
    );
    expect(await screen.findAllByRole('article')).toHaveLength(8);
    expect(screen.getAllByText('£8–£40')).toHaveLength(8);
    expect(screen.getAllByText('Sat, Jan 2')).toHaveLength(8);
    const old = screen.getAllByRole('heading', { level: 3 })[0].textContent!;
    fireEvent.error(container.querySelector('img')!);
    expect(screen.queryByText(old)).not.toBeInTheDocument();
    expect(screen.getAllByRole('article')).toHaveLength(8);
  },
);

it('replaces Saturday on an open page at the server expiry', async () => {
  vi.useFakeTimers();
  const advance = setup();
  await act(async () => {
    render(<WeeklyEvents style={{}} />);
  });
  expect(screen.getAllByText('Sat, Jan 2')).toHaveLength(8);
  advance();
  await act(async () => {
    await vi.advanceTimersByTimeAsync(86400000);
  });
  expect(screen.getAllByText('Sun, Jan 3')).toHaveLength(8);
  expect(screen.queryByText('Sat, Jan 2')).not.toBeInTheDocument();
});

it('recovers from an unavailable server at midnight without restoring the old week', async () => {
  vi.useFakeTimers();
  const advance = setup();
  await act(async () => {
    render(<WeeklyEvents style={{}} />);
  });
  advance();
  vi.mocked(fetch).mockResolvedValueOnce(new Response(null, { status: 503 }));
  await act(async () => {
    await vi.advanceTimersByTimeAsync(86400000);
  });
  expect(screen.queryByText('Sat, Jan 2')).not.toBeInTheDocument();
  await act(async () => {
    await vi.advanceTimersByTimeAsync(30000);
  });
  expect(screen.getAllByText('Sun, Jan 3')).toHaveLength(8);
});
