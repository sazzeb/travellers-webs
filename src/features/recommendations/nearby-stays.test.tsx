import { act, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { NearbyStays } from './nearby-stays';
import { loadSearch, persistActivityUpdates, replaceStay, saveSearch } from './search-result';

function stay(id: string) {
  return {
    id,
    destination: 'Toronto',
    country: 'CA',
    latitude: 43,
    longitude: -79,
    accommodation: { name: id },
    costs: { currency: 'USD' },
    itinerary: [{ day: 1, stops: [] }],
    fit: {
      missing_stay_fields: [],
      matched_interests: [],
      unmatched_interests: [],
      scheduled_stops: 0,
      lodging_quote_matched: false,
    },
  };
}
const builder = { exact_matches_only: true as const };
const original = { builder, recommendations: [stay('One'), stay('Two')] };
const replacement = {
  builder,
  recommendations: [],
  alternatives: [stay('Three')],
  notes: ['Confirm rate'],
};

beforeEach(() => {
  // jsdom has no scrollTo for the deferred list scroll.
  vi.stubGlobal('requestAnimationFrame', vi.fn());
});

afterEach(() => {
  vi.useRealTimers();
  sessionStorage.clear();
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

it('persists only the selected replacement and retains its alternative status and notes', () => {
  const id = saveSearch(original, 'me');
  const updated = replaceStay(original, 'Two', replacement);
  expect(updated.recommendations[0]).toBe(original.recommendations[0]);
  expect(original.recommendations[1].id).toBe('Two');
  persistActivityUpdates(id, updated, 'me');
  expect(loadSearch(id, 'me')).toMatchObject({
    selectedStayId: 'Three',
    recommendations: [
      { id: 'One' },
      { id: 'Three', nearbyAlternative: true, nearbyNotes: ['Confirm rate'] },
    ],
  });
  expect(loadSearch(id, 'other')).toBeNull();
  expect(() => replaceStay(original, 'Two', original)).toThrow();
  expect(() => replaceStay(original, 'Missing', replacement)).toThrow();
});

it('shows the stay gallery, price, and shortlist without changing the trip', async () => {
  const replace = vi.fn();
  vi.stubGlobal(
    'fetch',
    vi.fn().mockResolvedValue(
      Response.json({
        nights: 3,
        rooms: 2,
        travelers: 4,
        start: '2027-05-14',
        end: '2027-05-17',
        stays: [
          {
            id: 'Three',
            name: 'Three',
            city: 'Toronto',
            miles: 1,
            photos: ['/first.jpg', '/second.jpg'],
            amenities: ['wifi', 'pool', 'gym', 'room_service'],
            total: 720,
            basis: 'published guide estimate',
          },
        ],
      }),
    ),
  );
  render(
    <NearbyStays
      match={{
        ...original.recommendations[1],
        lodging_price_basis: 'published guide estimate',
        costs: { currency: 'USD', lodging: 800 },
        itinerary: [
          { day: 1, date: '2027-05-14' },
          { day: 4, date: '2027-05-17' },
        ],
      }}
      matches={original.recommendations}
      options={{ result: original, replace }}
    />,
  );
  fireEvent.click(screen.getByText('Nearby accommodations', { selector: 'button' }));
  fireEvent.click(screen.getByText('Search'));
  fireEvent.click(await screen.findByText('View details'));
  expect(screen.getByText('May 14, 2027')).toBeVisible();
  expect(screen.getByText('May 17, 2027')).toBeVisible();
  expect(screen.getByText('Guide estimates: $80 less than Two for the same dates.')).toBeVisible();
  expect(screen.getByText('$120 × 3 nights × 2 rooms')).toBeVisible();
  expect(screen.getByText('Fees unconfirmed')).toBeVisible();
  expect(screen.getByText('room service')).toBeVisible();
  const next = screen.getByRole('button', { name: 'Next photo' });
  fireEvent.click(next);
  expect(screen.getByRole('img')).toHaveAttribute('src', '/second.jpg');
  fireEvent.click(next);
  expect(screen.getByRole('img')).toHaveAttribute('src', '/first.jpg');
  fireEvent.error(screen.getByRole('img'));
  expect(screen.getByRole('img')).toHaveAttribute('src', '/second.jpg');
  expect(next).not.toBeInTheDocument();
  fireEvent.click(screen.getByRole('button', { name: 'Shortlist Three' }));
  fireEvent.click(screen.getByRole('button', { name: 'Back to nearby results' }));
  expect(screen.getByRole('button', { name: 'Shortlist Three' })).toHaveAttribute(
    'aria-pressed',
    'true',
  );
  expect(replace).not.toHaveBeenCalled();
});

it('never presents or compares a shared allowance as a nearby hotel rate', async () => {
  const base = { city: 'Paris', photos: [], amenities: [], miles: 1, basis: 'allowance' };
  vi.stubGlobal(
    'fetch',
    vi.fn().mockResolvedValue(
      Response.json({
        nights: 2,
        rooms: 1,
        travelers: 2,
        start: '2027-05-14',
        end: '2027-05-16',
        stays: [
          { ...base, id: 'a', name: 'A', total: 206.46 },
          { ...base, id: 'b', name: 'B', total: null, published_price: '€350-820' },
          {
            ...base,
            id: 'c',
            name: 'C',
            total: null,
            published_room: {
              name: 'Suite',
              rate: { amount: 270, currency: 'EUR', per_night: true, from_price: false },
            },
          },
        ],
      }),
    ),
  );
  render(
    <NearbyStays
      match={{
        ...stay('Ritz'),
        lodging_price_basis: 'allowance',
        costs: { currency: 'USD', lodging: 206.46 },
        itinerary: [
          { day: 1, date: '2027-05-14' },
          { day: 3, date: '2027-05-16' },
        ],
      }}
      matches={original.recommendations}
      options={{ result: original, replace: vi.fn() }}
    />,
  );
  fireEvent.click(screen.getByText('Nearby accommodations', { selector: 'button' }));
  fireEvent.click(screen.getByText('Search'));
  expect(await screen.findByText('Check rates')).toBeVisible();
  expect(screen.getByText('€350-820')).toBeVisible();
  expect(screen.getByText('€270 / night')).toBeVisible();
  expect(screen.getByText('Lowest price')).toBeDisabled();
  expect(document.body).not.toHaveTextContent(/103\.23|206\.46/);
  fireEvent.click(screen.getByRole('button', { name: 'View details for A' }));
  expect(screen.getByText('Check rates')).toBeVisible();
  expect(document.body).not.toHaveTextContent(/103\.23|206\.46|same total|same estimated total/i);
});

it('disables the decision when a supplier quote expires with stay details open', async () => {
  const now = Date.parse('2027-05-01T12:00:00Z');
  vi.stubGlobal(
    'fetch',
    vi.fn().mockResolvedValue(
      Response.json({
        nights: 2,
        travelers: 1,
        rooms: 1,
        stays: [
          {
            id: 'Three',
            name: 'Three',
            miles: 2,
            photos: [],
            amenities: [],
            total: 240,
            basis: 'dated supplier quote',
            expires_at: new Date(now + 1000).toISOString(),
          },
        ],
      }),
    ),
  );
  render(
    <NearbyStays
      match={original.recommendations[1]}
      matches={original.recommendations}
      options={{ result: original, replace: vi.fn() }}
    />,
  );
  fireEvent.click(screen.getByText('Nearby accommodations', { selector: 'button' }));
  fireEvent.click(screen.getByText('Search'));
  const details = await screen.findByText('View details');
  vi.useFakeTimers({ now });
  fireEvent.click(details);
  expect(screen.getByText('Use this stay')).toBeEnabled();
  expect(screen.getByText('Fees included')).toBeVisible();
  act(() => {
    vi.advanceTimersByTime(1100);
  });
  expect(screen.getByText('Quote expired')).toBeVisible();
  expect(screen.getByText('Use this stay')).toBeDisabled();
});

it('hides stale results when the radius changes and leaves the trip intact on failed replacement', async () => {
  const replace = vi.fn();
  const request = vi
    .fn()
    .mockResolvedValueOnce(
      Response.json({
        nights: 2,
        travelers: 1,
        rooms: 1,
        stays: [
          {
            id: 'Three',
            name: 'Three',
            miles: 2,
            photos: [],
            amenities: [],
            total: 240,
            basis: 'allowance',
          },
        ],
      }),
    )
    .mockResolvedValueOnce(new Response(null, { status: 404 }));
  vi.stubGlobal('fetch', request);
  render(
    <NearbyStays
      match={original.recommendations[1]}
      matches={original.recommendations}
      options={{ result: original, replace }}
    />,
  );
  const dialog = document.querySelector('dialog')!;
  dialog.showModal = () => dialog.setAttribute('open', '');
  fireEvent.click(screen.getByText('Nearby accommodations', { selector: 'button' }));
  const range = screen.getByRole('slider');
  expect(range).toHaveValue('3');
  fireEvent.click(screen.getByText('Search'));
  await screen.findByText('Three');
  expect(JSON.parse(request.mock.calls[0][1].body)).toMatchObject({
    origin_id: 'Two',
    radius: 3,
    exclude_ids: ['One', 'Two'],
    search: { builder },
  });
  fireEvent.change(range, { target: { value: '1' } });
  expect(screen.queryByText('Three')).toBeNull();
  fireEvent.change(range, { target: { value: '3' } });
  fireEvent.click(screen.getByText('View details'));
  fireEvent.click(screen.getByText('Use this stay'));
  expect(await screen.findByRole('alert')).toHaveTextContent('unchanged');
  expect(JSON.parse(request.mock.calls[1][1].body)).toMatchObject({ stay_id: 'Three', radius: 3 });
  expect(replace).not.toHaveBeenCalled();
});
