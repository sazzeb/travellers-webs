import { readFileSync } from 'node:fs';
import { gunzipSync } from 'node:zlib';
import { act, renderHook } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { useDiscover } from './use-discover';
import {
  bindInterests,
  chooseInterests,
  endpoint,
  type Interest,
  type InterestPool,
} from './interest-layout';
import type { DesignLayer as Layer } from './types';

vi.mock('./visitor-postcard', () => ({ useVisitorPostcard: () => ({ countryCode: 'GB' }) }));

function template(id: string) {
  return JSON.parse(
    gunzipSync(
      readFileSync('public/design/screens/' + id.replace(':', '-') + '.json.gz'),
    ).toString(),
  ) as Layer;
}
function destination(layer: Layer) {
  return layer.interactions![0].actions[0].target!;
}
const quotas = { supermarket: 2, stay: 9, restaurant: 8, shopping: 10, heritage: 11, event: 10 };
const dates = [
  '2026-12-27',
  '2026-12-28',
  '2026-12-29',
  '2026-12-30',
  '2026-12-31',
  '2027-01-01',
  '2027-01-02',
];
function sample(): InterestPool {
  const items: Interest[] = [];
  for (const day of dates) {
    for (const category of Object.keys(quotas) as Interest['category'][]) {
      for (let i = 0; i < quotas[category]; i++) {
        const id = String(items.length);
        items.push({
          id,
          category,
          name: 'Listing ' + id,
          country: 'C' + id,
          city: 'City ' + id,
          countryName: 'Country ' + id,
          continent: String(items.length % 6),
          type: category,
          photo: id.padStart(64, '0'),
          photoSource: 'https://example.org/photo/' + id,
          url: 'https://example.org/' + id,
          ...(category === 'event' ? { day } : {}),
        });
      }
    }
  }
  return { today: dates[0], items, expires: 0 };
}
it('removes expired tiles and open details during rollover, then retries a preparing feed', async () => {
  vi.useFakeTimers();
  vi.setSystemTime(new Date('2027-01-03T05:59:59Z'));
  const home = template('7:996');
  const first = sample();
  const saturday = first.items.slice(-50);
  const next = saturday.map((x) => ({
    ...x,
    name: 'New ' + x.name,
    day: x.day ? '2027-01-03' : undefined,
  }));
  let calls = 0;
  vi.stubGlobal('fetch', async (url: string) => {
    if (url !== endpoint) return Response.json({});
    calls++;
    if (calls === 2) return new Response(null, { status: 202, headers: { 'Retry-After': '5' } });
    return Response.json({
      items: calls === 1 ? saturday : next,
      today: calls === 1 ? dates[6] : '2027-01-03',
      expires: Date.now() / 1000 + (calls === 1 ? 1 : 86400),
      currencies: { GB: 'GBP' },
    });
  });
  const { result, unmount } = renderHook(() => useDiscover(home));
  try {
    const tiles = () =>
      result.current
        .screen!.children!.find((x) => x.name === 'Discover by interest')!
        .children!.filter((c) => c.interactions?.length)
        .slice(6);
    await act(() => vi.advanceTimersByTimeAsync(0));
    expect(tiles()).toHaveLength(21);
    const detail = template(destination(tiles()[3]));
    expect(result.current.overlay(detail).name).toMatch(/^Listing /);
    await act(() => vi.advanceTimersByTimeAsync(1000));
    expect(tiles()).toHaveLength(0);
    expect(result.current.overlay(detail).name).toBe('Discover by interest');
    await act(() => vi.advanceTimersByTimeAsync(5000));
    expect(tiles()).toHaveLength(21);
    expect(tiles().every((tile) => tile.name.startsWith('New '))).toBe(true);
    expect(result.current.overlay(detail).name).toMatch(/^New Listing /);
  } finally {
    unmount();
    vi.unstubAllGlobals();
    vi.useRealTimers();
  }
});

it('includes all six categories without selecting stale or next-week events on Saturday', () => {
  const pool = sample();
  pool.today = dates[6];
  pool.items.push({ ...pool.items[49], id: 'future', day: '2027-01-03' });
  const items = Object.values(chooseInterests(pool));
  expect(new Set(items.map((x) => x.id)).size).toBe(21);
  expect(new Set(items.map((x) => x.category))).toEqual(new Set(Object.keys(quotas)));
  expect(items.filter((x) => x.category === 'event').map((x) => x.day)).toEqual(
    Array(3).fill(dates[6]),
  );
  expect(() =>
    chooseInterests({ ...pool, items: pool.items.filter((x) => x.day !== dates[6]) }),
  ).toThrow('Incomplete');
});

describe.each(['7:996', '7:3221'])('original home %s', (id) => {
  const section = template(id).children!.find((x) => x.name === 'Discover by interest')!;
  const selected = chooseInterests(sample());
  const populated = bindInterests(section, selected);
  const buttons = populated.children!.filter((c) => c.interactions?.length);
  const cards = buttons.slice(6);
  it('preserves mosaic geometry, navigation, labels and controls', () => {
    expect(cards).toHaveLength(21);
    expect(populated.style).toEqual(section.style);
    expect(populated.children!.map((c) => [c.key, c.style, c.interactions])).toEqual(
      section.children!.map((c) => [c.key, c.style, c.interactions]),
    );
    expect(buttons.slice(0, 6).map((c) => c.name)).toEqual([
      'All',
      'Cultural heritage',
      'Restaurants',
      'Events',
      'Shopping & supermarkets',
      'Accommodations',
    ]);
    expect(bindInterests(section, {}).children!.filter((x) => x.interactions?.length)).toHaveLength(
      6,
    );
  });
  it('keeps all filter rows, detail dialogs, source links, and photos in sync with the same 21 tiles', () => {
    const seen = new Set<string>();
    for (const filter of buttons.slice(1, 6)) {
      const list = bindInterests(template(destination(filter)), selected);
      for (const row of list.children!.slice(3)) {
        const card = cards.find((c) => destination(c) === destination(row))!;
        const item = Object.values(selected).find((x) => x.name === card.name)!;
        expect(row.name).toBe(card.name);
        const detail = template(destination(row));
        const bound = bindInterests(detail, selected, () => '$24');
        expect(bound.name).toBe(item.name);
        expect(
          bound.children!.find((c) => c.text === item.name)?.interactions?.[0].actions[0].url,
        ).toBe(item.url);
        expect(bound.children!.some((c) => c.text?.includes('$24'))).toBe(true);
        expect(bindInterests(detail, {}).name).not.toEqual(detail.name);
        for (const layer of [row, card, bound]) {
          expect(JSON.stringify(layer.children![0])).toContain(endpoint + '?photo=' + item.photo);
        }
        seen.add(item.id);
      }
    }
    expect(seen.size).toBe(21);
  });
});
