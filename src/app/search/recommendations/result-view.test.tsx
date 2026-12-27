import { act, fireEvent, render, screen, within } from '@testing-library/react';
import { afterEach, expect, it, vi } from 'vitest';
import { captureSearch, loadSearch, saveSearch } from '@/features/recommendations/search-result';
import { currentSearchesPath } from '@/features/account/sections';
import { ResultView } from './result-view';

vi.mock('next/dynamic', () => ({ default: () => () => <div>Map canvas</div> }));
vi.mock('next/navigation', () => ({
  useRouter: () => ({ push: vi.fn() }),
  useSearchParams: () => new URLSearchParams(location.search),
}));
afterEach(() => {
  vi.useRealTimers();
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
  sessionStorage.clear();
  history.replaceState({}, '', '/');
});

it('opens the returned response instead of an older search when tab storage is full', () => {
  const result = { builder: { exact_matches_only: true as const }, recommendations: [] };
  const old = saveSearch(result, 'traveler');
  vi.spyOn(Storage.prototype, 'setItem').mockImplementationOnce(() => {
    throw new DOMException('Quota exceeded', 'QuotaExceededError');
  });
  const { snapshot, stored } = captureSearch(
    {
      ...result,
      no_match_reason: 'No matching stays in the selected cities.',
    },
    'traveler',
  );
  expect(stored).toBe(false);
  expect(loadSearch(old, 'traveler')).toBeNull();
  history.replaceState({}, '', currentSearchesPath(snapshot.id));
  const view = render(<ResultView embedded scope="traveler" inMemory={snapshot} />);
  expect(screen.getByText(snapshot.result.no_match_reason!)).toBeVisible();
  view.rerender(<ResultView embedded scope="different-session" inMemory={snapshot} />);
  expect(screen.getByText('Start a new search')).toBeVisible();
});

it('never substitutes a sample or stale result', () => {
  history.replaceState({}, '', '/search/recommendations?result=unknown');
  render(<ResultView />);
  expect(screen.getByText('Start a new search')).toBeVisible();
  expect(document.querySelector('iframe')).toBeNull();
});

it('only reopens the current session’s search in the account tab and rejects stale links', () => {
  saveSearch(
    {
      builder: { exact_matches_only: true },
      recommendations: [],
      no_match_reason: 'No listings in the selected region.',
    },
    'signed-in',
  );
  history.replaceState({}, '', '/account/trips?tab=searches');
  const view = render(<ResultView scope="signed-in" embedded />);
  expect(screen.getByText('No listings in the selected region.')).toBeVisible();
  view.rerender(<ResultView scope="someone-else" embedded />);
  expect(screen.queryByText('No listings in the selected region.')).toBeNull();
  history.replaceState({}, '', '?tab=searches&result=stale');
  view.rerender(<ResultView scope="signed-in" embedded />);
  expect(screen.getByText('Start a new search')).toBeVisible();
});

it('shows a real empty response separately from a missing search', () => {
  const id = saveSearch({
    builder: { exact_matches_only: true },
    recommendations: [],
    no_match_reason: 'No stay confirmed a step-free entrance.',
  });
  history.replaceState({}, '', '?result=' + id);
  render(<ResultView />);
  expect(screen.getByText('No matching stays')).toBeVisible();
  expect(screen.getByText('No stay confirmed a step-free entrance.')).toBeVisible();
});

it('refreshes delayed tariffs even if the first response has no room list', async () => {
  vi.useFakeTimers();
  const request = vi
    .fn()
    .mockResolvedValueOnce(Response.json({}))
    .mockResolvedValueOnce(
      Response.json({
        riverside: [
          {
            name: 'Lake Queen',
            source: 'https://hotel.example/',
            rate: {
              amount: 123,
              currency: 'EUR',
              per_night: true,
              from_price: false,
            },
          },
        ],
      }),
    );
  vi.stubGlobal('fetch', request);
  const id = saveSearch({
    builder: { exact_matches_only: true },
    recommendations: [],
    alternatives: [
      {
        id: 'riverside',
        destination: 'Chicago',
        country: 'US',
        latitude: 41,
        longitude: -87,
        accommodation: { name: 'Riverside Inn', details: { room_refresh_pending: true } },
        costs: { currency: 'USD' },
        itinerary: [{ day: 1, stops: [] }],
        fit: {
          missing_stay_fields: ['reviews'],
          matched_interests: [],
          unmatched_interests: [],
          scheduled_stops: 0,
          lodging_quote_matched: false,
        },
      },
    ],
  });
  history.replaceState({}, '', '?result=' + id);
  render(<ResultView />);
  await act(async () => {
    await vi.advanceTimersByTimeAsync(20000);
  });
  expect(request).toHaveBeenCalledTimes(2);
  const details = loadSearch(id)?.alternatives?.[0].accommodation?.details;
  expect(details?.room_options?.[0].rate?.amount).toBe(123);
  expect(details?.room_refresh_pending).toBe(false);
});

it('labels review-only results and missing evidence', () => {
  const id = saveSearch({
    builder: { exact_matches_only: true },
    recommendations: [],
    alternatives: [
      {
        id: 'stay',
        destination: 'Chicago',
        country: 'US',
        latitude: 41,
        longitude: -87,
        accommodation: { name: 'Riverside Inn' },
        costs: { currency: 'USD' },
        itinerary: [{ day: 1, stops: [{ label: 'Visit', place: { name: 'Museum' } }] }],
        fit: {
          missing_stay_fields: ['reviews'],
          matched_interests: [],
          unmatched_interests: ['hiking'],
          scheduled_stops: 1,
          lodging_quote_matched: false,
        },
      },
    ],
  });
  history.replaceState({}, '', '?result=' + id);
  render(<ResultView />);
  const frame = screen.getByTitle(/TravelWise Explorer/) as HTMLIFrameElement;
  expect(frame).toHaveAttribute('src', '/search/recommendations/frame');
  const doc = frame.contentDocument!;
  doc.open();
  doc.write('<body class="web"></body>');
  doc.close();
  fireEvent.load(frame);
  const explorer = within(doc.body);
  expect(explorer.getByText(/No exact match/)).toBeVisible();
  expect(explorer.getByText(/Not supplied: reviews/)).toBeInTheDocument();
  expect(explorer.getByText(/not confirmed: hiking/)).toBeInTheDocument();
  expect(explorer.getByRole('heading', { name: 'Riverside Inn' })).toBeVisible();
});

it('isolates a saved search from a later login in the same tab', () => {
  const result = { builder: { exact_matches_only: true as const }, recommendations: [] };
  const id = saveSearch(result, 'first');
  expect(loadSearch(id, 'first')).toEqual(result);
  expect(loadSearch(id, 'second')).toBeNull();
  expect(loadSearch(id)).toBeNull();
});

it('keeps the live recommendation mounted when expanding Current searches', () => {
  const stay = {
    id: 'one',
    destination: 'Toronto',
    country: 'CA',
    latitude: 43,
    longitude: -79,
    accommodation: {
      name: 'Test stay',
      regions: ['Toronto', 'Ontario', 'Canada'],
      lat: 43.61,
      lon: -79.3,
      photos: ['/stay.jpg'],
    },
    itinerary: [{ day: 1, stops: [] }],
    costs: { currency: 'CAD' },
    fit: {
      missing_stay_fields: [],
      matched_interests: [],
      unmatched_interests: [],
      scheduled_stops: 0,
      lodging_quote_matched: false,
    },
  };
  const other = {
    ...stay,
    id: 'two',
    accommodation: { name: 'Second stay', photos: ['/other.jpg'] },
  };
  saveSearch({ builder: { exact_matches_only: true }, recommendations: [stay, other] }, 'me');
  history.replaceState({}, '', '/account/trips?tab=searches');
  render(<ResultView scope="me" embedded />);
  const panel = screen.getByRole('region', { name: 'Current recommendation' });
  const frame = within(panel).getByTitle(/TravelWise Explorer/) as HTMLIFrameElement;
  const doc = frame.contentDocument!;
  doc.open();
  doc.write('<body class="web"></body>');
  doc.close();
  fireEvent.load(frame);
  expect(doc.body).toHaveClass('account-explorer');
  expect(within(panel).getByRole('navigation')).toHaveTextContent(
    'StayActivities & eventsTimelineMapCompare2 destinations',
  );
  expect(doc.querySelector('.crumb')).toHaveTextContent('StaysCanadaOntarioToronto');
  expect(doc.querySelector('#spot a')).toHaveAttribute(
    'href',
    'https://www.google.com/maps/dir/?api=1&destination=43.61%2C-79.3',
  );
  fireEvent.click(screen.getByRole('button', { name: 'Expand recommendation' }));
  expect(panel).toHaveAttribute('data-expanded', 'true');
  fireEvent.keyDown(doc.body, { key: 'Escape' });
  expect(panel).toHaveAttribute('data-expanded', 'false');
  expect(frame.contentDocument).toBe(doc);
  fireEvent.change(doc.querySelector('#dest')!, { target: { value: '1' } });
  expect(doc.querySelector('#spot')).toHaveTextContent('not the exact property');
  expect(doc.querySelector('#spot a')).toHaveAttribute(
    'href',
    'https://www.google.com/maps/dir/?api=1&destination=Second%20stay%2C%20Toronto%2C%20CA',
  );
});
