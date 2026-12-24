import { fireEvent, render, screen } from '@testing-library/react';
import { afterEach, expect, it, vi } from 'vitest';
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

afterEach(() => {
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
