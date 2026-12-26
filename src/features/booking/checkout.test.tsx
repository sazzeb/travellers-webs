import { afterEach, expect, it, vi } from 'vitest';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { readTrips, setTripSaved, savedTrip } from '../account/saved-trips';
import { singleStay } from '../account/trip-archive';
import { TravelerId } from '../recommendations/traveler-id';
import { BookButton, BookingScope, Checkout } from './checkout';
import { bookable, stageBooking, syncSaved, type Order } from './orders';

const show = {
  place: { kind: 'event', id: 'theatre', name: 'Theatre' },
  start: '11:25',
  end: '12:25',
  estimated_party_price_usd: 32.57,
};
const day = '2099-01-01';
const stay = {
  id: 'a',
  destination: 'Houston',
  country: 'US',
  latitude: 29.76,
  longitude: -95.37,
  accommodation: { name: 'Hotel', booking_url: 'https://example.org/secret' },
  lodging_price_basis: 'published guide estimate',
  costs: {
    currency: 'USD',
    rooms: 1,
    lodging: 125.05,
    routes: [{ from: 'Dallas', to: 'Houston', mode: 'drive', travelers: 2 }],
  },
  itinerary: [
    {
      day: 1,
      date: day,
      stops: [
        show,
        { place: { name: 'Park', id: 'park' }, estimated_party_price_usd: 0 },
        { place: { name: 'Cafe', id: 'cafe' } },
      ],
    },
    {
      day: 2,
      date: '2099-01-02',
      stops: [{ place: { id: 'museum', name: 'Museum', visit_price_per_person_usd: 8 } }],
    },
  ],
  fit: {
    missing_stay_fields: [],
    matched_interests: [],
    unmatched_interests: [],
    scheduled_stops: 4,
    lodging_quote_matched: false,
  },
};

afterEach(() => {
  vi.restoreAllMocks();
});
const click = async (name: string | RegExp) =>
  fireEvent.click(await screen.findByRole('button', { name }));

function mockApi(status = 'confirmed') {
  let quote: Order;
  return vi.spyOn(globalThis, 'fetch').mockImplementation(async (path, opts) => {
    const request = JSON.parse(String(opts?.body ?? '{}'));
    const state = { mode: 'demo', orders: [], balance: 20000 };
    if (String(path).endsWith('/quote')) {
      quote = {
        ...request,
        id: 'order',
        items: request.items ?? [],
        amount:
          request.amount ??
          request.items?.reduce((n: number, i: { cents: number }) => n + i.cents, 0) ??
          0,
      };
      return Response.json({ ...state, ...quote, expires: '2099-01-01T02:00Z' });
    }
    if (String(path).endsWith('/checkout'))
      return Response.json({ ...quote, status, reference: 'SIM-123' });
    return Response.json(state);
  });
}

function renderTrip() {
  render(
    <TravelerId.Provider value="u">
      <BookingScope stay={stay}>
        <BookButton />
        <BookButton stop={show} day={day} />
      </BookingScope>
    </TravelerId.Provider>,
  );
}

it('only offers priced, upcoming inventory and never charges a budget or expired quote', () => {
  expect(bookable(stay).map((i) => i.cents)).toEqual([12505, 3257, 1600]);
  expect(bookable({ ...stay, lodging_price_basis: 'allowance' }).map((i) => i.kind)).toEqual([
    'event',
    'activity',
  ]);
  expect(
    bookable({
      ...stay,
      accommodation: {
        ...stay.accommodation,
        quote: { expires_at: '2020-01-01', total_usd_including_fees: 200, booking_url: 'private' },
      },
    }),
  ).toHaveLength(2);
  expect(bookable(stay, new Date('2099-01-03T20:00Z'))).toEqual([]);
});

it('books all eligible items from an unsaved recommendation, saves once after confirmation', async () => {
  const api = mockApi();
  renderTrip();
  await click('Book trip');
  await click(/Select all/);
  await click('Review booking');
  expect(readTrips('u')).toHaveLength(0);
  fireEvent.click(await screen.findByLabelText(/Wallet ·/));
  await click(/Simulate payment · \$173.62/);
  await waitFor(() => expect(readTrips('u')).toHaveLength(1));
  expect(JSON.parse(String(api.mock.calls.at(-1)?.[1]?.body))).toEqual({
    id: 'order',
    method: 'wallet',
  });
  expect(JSON.stringify(localStorage)).not.toContain('secret');
  expect(readTrips('other')).toHaveLength(0);
});

it('selects just the clicked event and does not save on cancellation', async () => {
  const api = mockApi('cancelled');
  renderTrip();
  await click('Book Theatre');
  expect(await screen.findAllByRole('checkbox', { checked: true })).toHaveLength(1);
  await click('Review booking');
  fireEvent.click(await screen.findByLabelText('Apple Pay'));
  await click(/Simulate payment · \$32.57/);
  await screen.findByText('Order: cancelled');
  expect(JSON.parse(String(api.mock.calls[1][1]?.body)).items).toHaveLength(1);
  expect(readTrips('u')).toHaveLength(0);
});

it('recovers a hosted checkout only on confirmed status and preserves previous saves', async () => {
  const order: Order = {
    id: 'x',
    status: 'checkout',
    kind: 'booking',
    amount: 100,
    trip: stay.id,
    items: [],
    created: day,
  };
  await stageBooking('u', order, singleStay(stay));
  await syncSaved('u', [order]);
  expect(readTrips('u')).toHaveLength(0);
  await syncSaved('u', [{ ...order, status: 'confirmed' }]);
  expect(readTrips('u')[0].id).toBe('a');
  setTripSaved('u', { ...savedTrip(stay), name: 'Already saved' }, true);
  await stageBooking('u', order, singleStay(stay));
  await syncSaved('u', [{ ...order, status: 'confirmed' }]);
  expect(readTrips('u')[0].name).toBe('Already saved');
});

it('reviews a wallet deposit in cents and sends no card data', async () => {
  const api = mockApi();
  render(<Checkout user="u" kind="fund" close={() => {}} />);
  fireEvent.change(await screen.findByLabelText('Amount (USD)'), { target: { value: '30.31' } });
  await click('Review deposit');
  fireEvent.click(await screen.findByLabelText('Google Pay'));
  await click(/Simulate payment/);
  await screen.findByText(/added to your booking balance/);
  expect(JSON.parse(String(api.mock.calls[1][1]?.body))).toEqual({ kind: 'fund', amount: 3031 });
  expect(JSON.parse(String(api.mock.calls[2][1]?.body))).toEqual({ id: 'order', method: 'google' });
});

it('uses the chosen room for the full stay and requests a fresh quote for ambiguous prices', () => {
  const room = {
    name: 'King',
    source: 'Hotel',
    rate: { amount: 123.45, currency: 'USD', per_night: true, from_price: false },
  };
  const plan = {
    ...stay,
    costs: { ...stay.costs, rooms: 2 },
    itinerary: [
      {
        day: 1,
        date: day,
        stops: [
          {
            place: { id: 'spa', name: 'Spa' },
            price_tag: { label: '$60–295', basis: 'Guide price' },
          },
        ],
      },
      { day: 2, date: '2099-01-03', stops: [] },
    ],
  };
  const items = bookable(plan, new Date('2098-12-25'), room);
  expect(items[0]).toMatchObject({ room: 'King', rooms: 2, cents: 49380 });
  expect(items[1]).toMatchObject({ name: 'Spa', cents: null });
});
