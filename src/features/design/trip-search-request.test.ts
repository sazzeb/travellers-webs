import { readFileSync } from 'node:fs';
import { gunzipSync } from 'node:zlib';
import { expect, it, vi } from 'vitest';
import { searchBlockReason } from './trip-filter-selection';
import { placeActions } from './destination-selection';
import { resolveActions } from './expressions';
import { claimGuestSearch, filterKey, stageGuestSearch } from './guest-search';
import { searchRequest, submitTrip } from './trip-search-request';
import type { DesignLayer, DesignVariables } from './types';

const screen: DesignLayer = JSON.parse(
  gunzipSync(readFileSync('public/design/screens/61-63066.json.gz')).toString(),
);
const vars: DesignVariables = {
  ...JSON.parse(readFileSync('public/design/runtime.json', 'utf8')).variables,
  '61:156': true, // France
  destinationCountry: 'FR',
  destinationRegion: 'Île-de-France',
  destinationCities: JSON.stringify([{ name: 'Paris' }]),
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

it('keeps searched cities and states paired with their countries through sign-in', () => {
  const places = [
    { code: 'US', region: 'Texas', city: 'Houston', label: 'Houston, TX (USA)' },
    { code: 'CA', region: 'Ontario', city: '', label: 'Ontario (CAN)' },
  ];
  const selected = resolveActions(placeActions(places), vars).variables;
  stageGuestSearch(screen, selected);
  expect(claimGuestSearch('me')).toBe(true);
  const draft = JSON.parse(sessionStorage.getItem(filterKey)!);
  sessionStorage.clear();
  const { builder } = searchRequest(screen, draft.variables, { countries: [], filters: {} });
  expect(builder.countries).toEqual(['US', 'CA']);
  expect(builder.destination_choices).toEqual([
    { code: 'US', region: 'Texas', city: 'Houston' },
    { code: 'CA', region: 'Ontario', city: '' },
  ]);
  expect(builder.city).toBeUndefined();
  expect(builder.cities).toBeUndefined();
  expect(builder.regions).toBeUndefined();
});

it('transfers a valid guest brief once and posts the same selections through the account builder', async () => {
  const guest = {
    ...vars,
    '61:381': '4500',
    '61:382': true,
    unrelated: 'not a trip filter',
    destinationCountry: 'FR',
    destinationRegion: 'Île-de-France',
    destinationCities: JSON.stringify([{ name: 'Paris' }, { name: 'Versailles' }]),
  };
  const first = JSON.parse(
    gunzipSync(readFileSync('public/design/screens/61-58378.json.gz')).toString(),
  );
  const options = {
    countries: [{ code: 'FR', name: 'France', continent: 'EU' }],
    filters: {
      ACCOMMODATION: { 'Stay type': ['Hotel'] },
      SHOPPING: { 'Store or market': ['Local markets', 'Farmers markets'] },
    },
  };
  const request = searchRequest(screen, guest, options);
  const upstream = vi
    .fn()
    .mockResolvedValueOnce(Response.json(options))
    .mockResolvedValueOnce(Response.json({ builder: request.builder, recommendations: [] }));
  vi.stubGlobal('fetch', upstream);
  try {
    stageGuestSearch(screen, guest);
    expect(claimGuestSearch('')).toBe(false);
    expect(upstream).not.toHaveBeenCalled();
    expect(claimGuestSearch('verified')).toBe(true);
    expect(claimGuestSearch('other')).toBe(false);
    const saved = JSON.parse(sessionStorage.getItem(filterKey)!);
    expect(saved.scope).toBe('verified');
    expect(saved.variables.unrelated).toBeUndefined();
    await submitTrip(first, saved.variables, new AbortController().signal, saved.fields);
    expect(upstream).toHaveBeenCalledTimes(2);
    expect(JSON.parse(upstream.mock.calls[1][1].body)).toEqual(JSON.parse(JSON.stringify(request)));
  } finally {
    sessionStorage.clear();
    vi.unstubAllGlobals();
  }
});

it('never resumes an incomplete or expired guest search', () => {
  expect(() => stageGuestSearch(screen, { ...vars, '61:410': false })).toThrow(/stay type/);
  expect(claimGuestSearch('verified')).toBe(false);
  vi.useFakeTimers();
  try {
    stageGuestSearch(screen, vars);
    vi.advanceTimersByTime(30 * 60_000);
    expect(claimGuestSearch('verified')).toBe(false);
    expect(sessionStorage.getItem(filterKey)).toBeNull();
  } finally {
    vi.useRealTimers();
    sessionStorage.clear();
  }
});

it('combines account filter selections with the original destination, dates and budget', () => {
  const basics = {
    ...vars,
    '61:332': false,
    '61:410': false,
    '61:511': false,
    '61:512': false,
    '61:381': '5000',
    '61:382': true,
  };
  const fields = {
    'Travel party': { 'Party type': ['Family'], Adults: ['2'], Rooms: ['1'] },
    Accommodation: { 'Stay type': ['Hotel', 'Resort'] },
    Shopping: { 'Store or market': ['Local markets', 'Farmers markets'] },
  };
  expect(searchBlockReason(screen, basics)).toContain('party type');
  expect(searchBlockReason(screen, basics, fields)).toBe('');
  const filters = { SHOPPING: fields.Shopping, ACCOMMODATION: fields.Accommodation };
  const request = searchRequest(screen, basics, { countries: [], filters }, fields);
  expect(request.builder).toMatchObject({
    party: 'Family',
    adults: 2,
    rooms: 1,
    countries: ['FR'],
    start_date: '2027-06-12',
    end_date: '2027-06-16',
    total_budget_usd: 5000,
    selections: filters,
  });
});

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

it('uses the server continent for explicit countries, not a stale open filter', () => {
  const { builder } = searchRequest(screen, vars, {
    countries: [{ code: 'FR', name: 'France', continent: 'EU' }],
    filters: {},
  });
  expect(builder.countries).toEqual(['FR']);
  expect(builder.continents).toEqual(['EU']);
});

it('sends typed child ages, minute-level times and a trimmed origin as planner fields', () => {
  const party = {
    'Party type': ['Family'],
    Adults: ['2'],
    Rooms: ['1'],
    Children: ['2'],
    Infants: ['1'],
    'Children’s ages at time of travel': ['3, 6 years'],
  };
  const times = { 'Earliest start': ['09:35'], 'Latest start': ['15:10'] };
  const request = searchRequest(
    screen,
    { ...vars, '61:5': ' Argyle, Texas ' },
    {
      countries: [],
      filters: { ACTIVITY_TIMES: { 'Earliest start': ['09:00'] } },
    },
    { 'Travel party': party, Activities: times },
  );
  expect(request.constraints).toEqual({ child_ages: [3, 6] });
  expect(request.builder).toMatchObject({
    departure_from: 'Argyle, Texas',
    adults: 2,
    children: 3,
    rooms: 1,
    party: 'Family',
    selections: { ACTIVITY_TIMES: times },
  });
  expect(request.builder.additional_preferences).not.toHaveProperty('Earliest start');
  for (const ages of ['18', '-1', '4, 5, 6']) {
    expect(
      searchBlockReason(screen, vars, {
        'Travel party': { ...party, 'Children’s ages at time of travel': [ages] },
      }),
    ).toContain('Travel party');
  }
});

it('does not carry a previous search’s family, budget, cities or times into a new POST', async () => {
  const options = {
    countries: [{ code: 'FR', name: 'France', continent: 'EU' }],
    filters: {
      ACCOMMODATION: { 'Stay type': ['Hotel'] },
      SHOPPING: { 'Store or market': ['Local markets', 'Farmers markets'] },
    },
  };
  const posts: ReturnType<typeof searchRequest>[] = [];
  vi.stubGlobal('fetch', async (_url: string, init?: RequestInit) => {
    if (init?.method !== 'POST') return Response.json(options);
    const request = JSON.parse(String(init.body));
    posts.push(request);
    return Response.json({ builder: request.builder, recommendations: [] });
  });
  try {
    const signal = new AbortController().signal;
    await submitTrip(
      screen,
      {
        ...vars,
        '61:5': 'DFW',
        '61:331': 'Family',
        '61:340': true,
        '61:339': '2',
        '61:346': true,
        '61:345': '2',
        '61:368': true,
        '61:367': '3, 6',
        '61:382': true,
        '61:381': '4500',
        destinationCountry: 'FR',
        destinationRegion: 'Île-de-France',
        destinationCities: JSON.stringify([{ name: 'Paris' }, { name: 'Versailles' }]),
      },
      signal,
      { Activities: { 'Earliest start': ['09:35'] } },
    );
    await submitTrip(
      screen,
      {
        ...vars,
        '61:5': 'Argyle, Texas',
        '61:156': false,
        '61:11': true,
        '61:10': 'Lyon',
      },
      signal,
    );
    expect(posts).toHaveLength(2);
    expect(posts[0]).toMatchObject({
      constraints: { child_ages: [3, 6] },
      builder: {
        departure_from: 'DFW',
        party: 'Family',
        adults: 2,
        children: 2,
        total_budget_usd: 4500,
        cities: ['Paris', 'Versailles'],
        selections: { ACTIVITY_TIMES: { 'Earliest start': ['09:35'] } },
      },
    });
    expect(posts[1].builder).toMatchObject({
      departure_from: 'Argyle, Texas',
      city: 'Lyon',
      party: 'Solo',
      children: 0,
    });
    expect(posts[1].constraints).toBeUndefined();
    expect(posts[1].builder.selections.ACTIVITY_TIMES).toBeUndefined();
    for (const key of ['cities', 'regions', 'total_budget_usd', 'adults'])
      expect(posts[1].builder).not.toHaveProperty(key);
  } finally {
    vi.unstubAllGlobals();
  }
});

it('blocks impossible account filters before making requests', async () => {
  const fetcher = vi.fn();
  vi.stubGlobal('fetch', fetcher);
  try {
    const signal = new AbortController().signal;
    await expect(
      submitTrip(screen, vars, signal, {
        Activities: { 'Earliest start': ['17:00'], 'Latest start': ['12:00'] },
      }),
    ).rejects.toThrow('Latest start');
    await expect(
      submitTrip(screen, vars, signal, {
        'Travel party': {
          'Party type': ['Family'],
          Adults: ['99'],
          Children: ['1'],
          Infants: ['1'],
        },
      }),
    ).rejects.toThrow('100 travelers');
    await expect(
      submitTrip(screen, { ...vars, '61:381': '0', '61:382': true }, signal),
    ).rejects.toThrow('total trip budget');
    expect(fetcher).not.toHaveBeenCalled();
  } finally {
    vi.unstubAllGlobals();
  }
});

it('shows the specific validation message from the TravelWise gateway', async () => {
  const fetcher = vi
    .fn()
    .mockResolvedValueOnce(
      Response.json({
        countries: [],
        filters: { ACCOMMODATION: { 'Stay type': ['Hotel'] } },
      }),
    )
    .mockResolvedValueOnce(Response.json({ error: 'Check Leaving from.' }, { status: 422 }));
  vi.stubGlobal('fetch', fetcher);
  try {
    await expect(submitTrip(screen, vars, new AbortController().signal)).rejects.toThrow(
      'Check Leaving from.',
    );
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
