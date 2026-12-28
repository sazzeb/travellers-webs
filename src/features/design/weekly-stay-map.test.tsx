import { readFileSync } from 'node:fs';
import { gunzipSync } from 'node:zlib';
import { fireEvent, render, screen, within } from '@testing-library/react';
import { afterEach, expect, it, vi } from 'vitest';
import { DesignLayer } from './design-layer';
import type { DesignLayer as Layer } from './types';
import { arrange, mapHeight, mapWidth, project, spreadStays } from './stay-map-layout';
import { stayEndpoint, type Stay } from './weekly-stays';

vi.mock('./visitor-postcard', () => ({ useVisitorPostcard: () => ({ countryCode: 'ES' }) }));

const stays: Stay[] = Array.from({ length: 32 }, (_, i) => ({
  id: String(i),
  country: 'C' + i,
  countryName: 'Country ' + i,
  name: 'Hotel ' + i,
  city: 'City ' + i,
  type: 'Hotel',
  lat: 64 - Math.floor(i / 8) * 29,
  lon: -130 + (i % 8) * 40,
  price: { currency: 'USD', minimum: 100 + i, maximum: null, unit: 'night' },
  photo: i.toString(16).padStart(64, '0'),
  photoSource: 'https://images.example/' + i,
  url: 'https://stays.example/' + i,
  attribution: null,
  source: null,
}));

afterEach(() => vi.unstubAllGlobals());

it('projects the original city markers and never pins missing or cropped locations to the edge', () => {
  const point = project({ ...stays[0], lat: 41.38, lon: 2.17 })!;
  expect(point.x).toBeCloseTo(446.28, 0);
  expect(point.y).toBeCloseTo(130.85, 0);
  for (const coords of [
    { lat: undefined },
    { lat: NaN },
    { lon: 174 },
    { lat: -50 },
    { lon: 0, lat: 0 },
  ]) {
    expect(project({ ...stays[0], ...coords })).toBeNull();
  }
});

it('spreads different random seeds across the map without colliding price labels', () => {
  const cards = stays.map((item) => ({ item, price: item.price }));
  const seeds = new Set<string>();
  for (let i = 0; i < 32; i++) {
    const pins = spreadStays([...cards.slice(i), ...cards.slice(0, i)]);
    seeds.add(pins[0].card.item.id);
    const markers = arrange(pins, [], () => ({ city: 'Very long city name', rate: '$234.50' }));
    expect(markers.length).toBeGreaterThanOrEqual(10);
    expect(markers.length).toBeLessThanOrEqual(12);
    expect(new Set(markers.map((p) => [p.x > mapWidth / 2, p.y > mapHeight / 2].join())).size).toBe(
      4,
    );
    for (const { box } of markers) {
      expect(box.left).toBeGreaterThan(0);
      expect(box.left + box.width).toBeLessThan(mapWidth);
      expect(box.top).toBeGreaterThan(0);
      expect(box.top + box.height).toBeLessThan(mapHeight);
      for (const { box: b } of markers)
        if (box !== b)
          expect(
            box.left >= b.left + b.width ||
              b.left >= box.left + box.width ||
              box.top >= b.top + b.height ||
              b.top >= box.top + box.height,
          ).toBe(true);
    }
  }
  expect(seeds.size).toBeGreaterThan(20);
});

it.each(['7-996', '7-3221'])(
  'shares the 32-stay feed and updates the selected photo, price and link on %s',
  async (id) => {
    const home = JSON.parse(
      gunzipSync(readFileSync('public/design/screens/' + id + '.json.gz')).toString(),
    ) as Layer;
    const children = home.children!.filter((c) =>
      ['Explore stays on the map', 'Check out the accommodations'].includes(c.name),
    );
    const fetcher = vi.fn(async (url: string) =>
      Response.json(
        url === stayEndpoint
          ? { stays, currencies: { ES: 'EUR' }, expires: Date.now() / 1000 + 3600 }
          : { EUR: { date: new Date().toISOString(), rate: 0.8 } },
      ),
    );
    vi.stubGlobal('fetch', fetcher);
    render(<DesignLayer root layer={{ ...home, children }} variables={{}} onAction={vi.fn()} />);
    const map = within(screen.getByRole('region', { name: 'Accommodation map and selected stay' }));
    const buttons = await map.findAllByRole('button');
    expect(buttons).toHaveLength(12);
    expect(fetcher.mock.calls.filter(([url]) => url === stayEndpoint)).toHaveLength(1);
    expect(screen.getAllByRole('article')).toHaveLength(9);
    expect(map.getAllByRole('button', { pressed: true })).toHaveLength(1);
    const next = buttons.find((b) => b.getAttribute('aria-pressed') === 'false')!;
    const stay = stays.find((s) => next.title.includes(' · ' + s.name + ' · '))!;
    fireEvent.click(next);
    expect(map.getByRole('button', { pressed: true })).toBe(next);
    expect(map.getByRole('heading')).toHaveTextContent(stay.name);
    expect(map.getByRole('img')).toHaveProperty(
      'src',
      new URL(stayEndpoint + '?photo=' + stay.photo, window.location.href).href,
    );
    expect(map.getByRole('link', { name: 'View this stay' })).toHaveAttribute('href', stay.url);
    expect(next).toHaveTextContent('€');
    expect(map.getByRole('article')).toHaveTextContent('€');
    expect(map.getAllByRole('button')).toEqual(buttons);
  },
);
