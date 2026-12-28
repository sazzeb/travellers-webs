import { readFileSync } from 'node:fs';
import { gunzipSync } from 'node:zlib';
import { describe, expect, it } from 'vitest';
import { bindPlannerDialog, bindPlannerHome, plannerPicks } from './planner-layout';
import { selectEvents } from './weekly-events';
import type { DesignLayer as Layer } from './types';

function template(id: string): Layer {
  return JSON.parse(
    gunzipSync(
      readFileSync('public/design/screens/' + id.replace(':', '-') + '.json.gz'),
    ).toString(),
  );
}
const price = { currency: 'GBP', minimum: 24, maximum: 48, unit: 'ticket' as const };
const base = (kind: string, i: number) => ({
  id: kind + i,
  name: kind + ' ' + i,
  city: 'City ' + i,
  country: 'C' + i,
  countryName: 'Country ' + i,
  continent: 'Region ' + (i % 6),
  photo: kind + i,
  photoSource: 'https://photos.example/' + kind + i,
  url: 'https://example.org/' + kind + i,
  type: kind,
});
const events = Array.from({ length: 70 }, (_, i) => ({
  ...base('Event', i),
  city: 'City ' + Math.floor(i / 2),
  day: new Date(Date.UTC(2026, 11, 27 + Math.floor(i / 10))).toISOString().slice(0, 10),
  time: '18:30:00',
  price,
  venue: 'Venue ' + i,
}));
const stays = Array.from({ length: 32 }, (_, i) => {
  const rate = { ...price, unit: 'night' as const };
  return {
    item: { ...base('Hotel', i), source: null, attribution: null, price: rate },
    price: rate,
  };
});
const places = Array.from({ length: 22 }, (_, i) => ({
  ...base('Shop', i),
  category: i % 2 ? ('shopping' as const) : ('supermarket' as const),
}));
function selection(today: string) {
  const eligible = selectEvents({ today, events, currencies: {}, expires: 0 });
  return plannerPicks(
    eligible.map((item) => ({ item, price })),
    stays,
    places,
  );
}

it('uses distinct cities, avoids featuring the same event twice when possible and sorts upcoming dates', () => {
  const picks = selection('2026-12-27');
  expect(new Set(picks.inspired.map((c) => c.item.city)).size).toBe(3);
  expect(new Set([...picks.inspired, ...picks.calendar].map((c) => c.item.id)).size).toBe(16);
  const days = picks.calendar.map((c) => c.item.day);
  expect(days).toEqual([...days].sort());
  expect(picks.shopping).toHaveLength(10);
  expect(picks.shopping.every((x) => x.category === 'shopping')).toBe(true);
});
it('uses only remaining events on Saturday and does not duplicate or backfill expired listings', () => {
  const picks = selection('2027-01-02');
  expect(picks.calendar).toHaveLength(10);
  expect(new Set(picks.calendar.map((c) => c.item.id)).size).toBe(10);
  expect([...picks.inspired, ...picks.calendar].every((c) => c.item.day === '2027-01-02')).toBe(
    true,
  );
});

describe.each(['7:996', '7:3221'])('weekly planner %s', (id) => {
  const home = template(id);
  const picks = selection('2026-12-27');
  const bound = bindPlannerHome(home, picks);
  const inspired = bound.children![2].children!;
  const tools = bound.children![3].children!;
  it('retains the city layout and links each inspired card to its actual event', () => {
    expect(inspired.map((c) => c.style)).toEqual(home.children![2].children!.map((c) => c.style));
    expect(inspired[1].text).toContain('Three cities to start with.');
    picks.inspired.forEach(({ item }, i) => {
      const card = inspired[i + 2];
      expect(card.interactions![0].actions[0].url).toBe(item.url);
      expect(card.children![0].style.backgroundImage).toContain('?photo=' + item.photo);
      expect(card.children![2].text).toBe(item.city);
      expect(card.children![3].text).toContain('£24–£48');
    });
    expect(tools[7].interactions).toEqual(tools[0].interactions);
    expect(tools[8].interactions).toEqual(tools[2].interactions);
  });
  it.each([0, 1, 2])('links preview %i to the same set of listings in a scrollable dialog', (i) => {
    const original = template(tools[i].interactions![0].actions[0].target!);
    const dialog = bindPlannerDialog(original, picks);
    const expected = [
      picks.trips.map((c) => c.item),
      picks.shopping,
      picks.calendar.map((c) => c.item),
    ][i];
    const list = dialog.children![4];
    expect(list.style.overflowY).toBe('auto');
    expect(list.children).toHaveLength([5, 10, 13][i]);
    expect(tools[i].name).toMatch(new RegExp('^' + expected.length + ' '));
    expect(dialog.children![0]).toBe(original.children![0]);
    if (!i) expect(dialog.children!.at(-1)).toBe(original.children![4]);
    list.children!.forEach((row, index) => {
      expect(row.children![0].fills![0].image).toContain('?photo=' + expected[index].photo);
      expect(row.interactions![0].actions[0].url).toBe(expected[index].url);
    });
    expect(
      bindPlannerDialog(original, plannerPicks([], [], [])).children![4].children,
    ).toHaveLength(0);
  });
});
