import { readFileSync } from 'node:fs';
import { gunzipSync } from 'node:zlib';
import { expect, it, vi } from 'vitest';
import { searchBlockReason } from './trip-brief';
import { submitTrip } from './trip-search-request';
import type { DesignLayer, DesignVariables } from './types';

const screen: DesignLayer = JSON.parse(
  gunzipSync(readFileSync('public/design/screens/61-63066.json.gz')).toString(),
);
const vars: DesignVariables = {
  ...JSON.parse(readFileSync('public/design/runtime.json', 'utf8')).variables,
  '61:156': true, // France
  '61:289': true,
  departureISO: '2027-06-12',
  '61:293': true,
  returnISO: '2027-06-16',
  '61:332': true,
  '61:331': 'Solo',
  '61:410': true, // Hotel
  '61:511': true,
  '61:512': true, // Local and farmers markets
};

it.each([
  ['origin', '61:6'],
  ['destination', '61:156'],
  ['departure date', '61:289'],
  ['return date', '61:293'],
  ['party type', '61:332'],
  ['stay type', '61:410'],
  ['1 more interest', '61:512'],
])('blocks a brief missing %s before any network request', async (field, binding) => {
  const incomplete = { ...vars, [binding]: false };
  expect(searchBlockReason(screen, incomplete)).toContain(field);
  const fetcher = vi.fn();
  vi.stubGlobal('fetch', fetcher);
  try {
    await expect(submitTrip(screen, incomplete, new AbortController().signal)).rejects.toThrow(
      field,
    );
    expect(fetcher).not.toHaveBeenCalled();
  } finally {
    vi.unstubAllGlobals();
  }
});

it('rejects placeholders, impossible or reversed dates, and unrelated options', () => {
  expect(searchBlockReason(screen, { ...vars, '61:156': false, '61:11': true })).toContain(
    'destination',
  );
  expect(searchBlockReason(screen, { ...vars, '61:332': false, '61:372': true })).toContain(
    'party type',
  );
  expect(searchBlockReason(screen, { ...vars, '61:410': false, '61:427': true })).toContain(
    'stay type',
  );
  expect(searchBlockReason(screen, { ...vars, returnISO: '2027-02-31' })).toContain('return date');
  expect(searchBlockReason(screen, { ...vars, returnISO: '2027-06-11' })).toContain('return date');
});

it('posts the visible brief to the detailed planner and accepts an empty strict result', async () => {
  expect(searchBlockReason(screen, vars)).toBe('');
  const fetcher = vi
    .fn()
    .mockResolvedValueOnce(
      Response.json({
        countries: [],
        filters: {
          SHOPPING: { 'Store or market': ['Local markets', 'Farmers markets'] },
          ACCOMMODATION: { 'Stay type': ['Hotel'] },
        },
      }),
    )
    .mockResolvedValueOnce(
      Response.json({ builder: { exact_matches_only: true }, recommendations: [] }),
    );
  vi.stubGlobal('fetch', fetcher);
  try {
    await submitTrip(screen, vars, new AbortController().signal);
    const [url, init] = fetcher.mock.calls[1];
    expect(url).toBe('/api/platform/api/v1/trips/search');
    expect(init.method).toBe('POST');
    expect(JSON.parse(init.body).builder).toMatchObject({
      departure_from: 'Missouri City, Texas',
      exact_matches_only: true,
      countries: ['FR'],
      start_date: '2027-06-12',
      end_date: '2027-06-16',
      party: 'Solo',
      selections: {
        SHOPPING: { 'Store or market': ['Local markets', 'Farmers markets'] },
        ACCOMMODATION: { 'Stay type': ['Hotel'] },
      },
    });
    expect(JSON.parse(init.body).builder.additional_preferences).toEqual({});
  } finally {
    vi.unstubAllGlobals();
  }
});
