import { act, fireEvent, render, screen, within } from '@testing-library/react';
import { afterEach, expect, it, vi } from 'vitest';
import { loadSearch, saveSearch } from '@/features/recommendations/search-result';
import { ResultView } from './result-view';

vi.mock('next/dynamic', () => ({ default: () => () => <div>Map canvas</div> }));
vi.mock('next/navigation', () => ({
  useRouter: () => ({ push: vi.fn() }),
  useSearchParams: () => new URLSearchParams(location.search),
}));
afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
  sessionStorage.clear();
  history.replaceState({}, '', '/');
});

it('never substitutes a sample or stale result', () => {
  history.replaceState({}, '', '/search/recommendations?result=unknown');
  render(<ResultView />);
  expect(screen.getByText('Start a new search')).toBeVisible();
  expect(document.querySelector('iframe')).toBeNull();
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
  const request = vi.fn()
    .mockResolvedValueOnce(Response.json({}))
    .mockResolvedValueOnce(Response.json({
      riverside: [{ name: 'Lake Queen', source: 'https://hotel.example/', rate: {
        amount: 123, currency: 'EUR', per_night: true, from_price: false,
      } }],
    }));
  vi.stubGlobal('fetch', request);
  const id = saveSearch({
    builder: { exact_matches_only: true },
    recommendations: [],
    alternatives: [{
      id: 'riverside', destination: 'Chicago', country: 'US', latitude: 41, longitude: -87,
      accommodation: { name: 'Riverside Inn', details: { room_refresh_pending: true } },
      costs: { currency: 'USD' },
      itinerary: [{ day: 1, stops: [] }],
      fit: {
        missing_stay_fields: ['reviews'], matched_interests: [], unmatched_interests: [],
        scheduled_stops: 0, lodging_quote_matched: false,
      },
    }],
  });
  history.replaceState({}, '', '?result=' + id);
  render(<ResultView />);
  await act(async () => { await vi.advanceTimersByTimeAsync(20000); });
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
