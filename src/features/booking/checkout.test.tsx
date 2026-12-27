import { afterEach, expect, it, vi } from 'vitest';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { readTrips, setTripSaved, savedTrip } from '../account/saved-trips';
import { singleStay } from '../account/trip-archive';
import { TravelerId } from '../recommendations/traveler-id';
import { BookButton, BookingScope } from './checkout';
import { Checkout } from './checkout-dialog';
import { getBookableItems, stageBooking, syncSaved, type BookingOrder } from './orders';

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

function mockApi(status = 'confirmed', mode = 'test') {
  let quote: BookingOrder;
  return vi.spyOn(globalThis, 'fetch').mockImplementation(async (path, opts) => {
    const request = JSON.parse(String(opts?.body ?? '{}'));
    if (path === '/api/budget-rates')
      return Response.json({
        EUR: { rate: 0.8, date: '2026-12-24' },
        JPY: { rate: 150, date: '2026-12-24' },
      });
    const state = { mode, orders: [], balance: 20000 };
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
  expect(getBookableItems(stay).map((i) => i.cents)).toEqual([12505, 3257, 1600]);
  expect(
    getBookableItems({ ...stay, lodging_price_basis: 'allowance' }).map((i) => i.kind),
  ).toEqual(['event', 'activity']);
  expect(
    getBookableItems({
      ...stay,
      accommodation: {
        ...stay.accommodation,
        quote: { expires_at: '2020-01-01', total_usd_including_fees: 200, booking_url: 'private' },
      },
    }),
  ).toHaveLength(2);
  expect(getBookableItems(stay, new Date('2099-01-03T20:00Z'))).toEqual([]);
});

it('books all eligible items from an unsaved recommendation, saves once after confirmation', async () => {
  const api = mockApi();
  renderTrip();
  await click('Book trip');
  await click(/Select all/);
  await click('Review booking');
  expect(readTrips('u')).toHaveLength(0);
  fireEvent.click(await screen.findByLabelText(/Wallet ·/));
  await click(/Pay from wallet · \$173.62/);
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
  await click('Continue to Stripe');
  await screen.findByText('Order: cancelled');
  expect(JSON.parse(String(api.mock.calls[1][1]?.body)).items).toHaveLength(1);
  expect(readTrips('u')).toHaveLength(0);
});

it('recovers a hosted checkout only on confirmed status and preserves previous saves', async () => {
  const order: BookingOrder = {
    id: 'x',
    status: 'checkout',
    kind: 'booking',
    amount: 100,
    trip: stay.id,
    items: [],
    created: day,
    expires: day,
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

it('blocks payments when Stripe is not configured', async () => {
  const api = mockApi('confirmed', 'off');
  render(<Checkout user="u" kind="fund" close={() => {}} />);
  expect(await screen.findByText(/Stripe checkout is not connected/)).toBeVisible();
  expect(screen.queryByText('Make payment now')).toBeNull();
  expect(api).toHaveBeenCalledTimes(1);
});

it('sends only the order ID and Stripe method for a sandbox deposit', async () => {
  const api = mockApi();
  render(<Checkout user="u" kind="fund" close={() => {}} />);
  expect(await screen.findByRole('heading', { name: 'Add a budget' })).toBeVisible();
  expect(screen.getByText('Make payment now')).toBeDisabled();
  fireEvent.change(await screen.findByLabelText('Amount (USD)'), { target: { value: '30.31' } });
  expect(await screen.findByLabelText('Card, Apple Pay or Google Pay')).toBeChecked();
  await click('Make payment now');
  await screen.findByText(/added to your booking balance/);
  expect(
    api.mock.calls
      .filter(([, opts]) => opts?.body)
      .map(([, opts]) => JSON.parse(String(opts?.body))),
  ).toEqual([
    { kind: 'fund', amount: 3031 },
    { id: 'order', method: 'stripe' },
  ]);
});

it('shows the rate and charges exactly the displayed USD equivalent through hosted checkout', async () => {
  const api = mockApi('processing', 'live');
  render(<Checkout user="u" kind="fund" close={() => {}} />);
  await screen.findByRole('option', { name: 'EUR' });
  await click('$100');
  fireEvent.change(screen.getByLabelText('Currency'), { target: { value: 'EUR' } });
  expect(screen.getByText(/1 USD = 0.8 EUR/)).toBeVisible();
  expect(screen.getByText('$125.00')).toBeVisible();
  await click('Make payment now');
  await screen.findByText('Order: processing');
  expect(screen.queryByText(/added to your booking balance/)).toBeNull();
  expect(
    api.mock.calls
      .filter(([, opts]) => opts?.body)
      .map(([, opts]) => JSON.parse(String(opts?.body))),
  ).toEqual([
    { kind: 'fund', amount: 12500 },
    { id: 'order', method: 'stripe' },
  ]);
});

it('rejects invalid amounts and holds a converted budget without charging', async () => {
  const api = mockApi();
  render(<Checkout user="u" kind="fund" close={() => {}} />);
  await screen.findByRole('option', { name: 'JPY' });
  fireEvent.change(screen.getByLabelText('Currency'), { target: { value: 'JPY' } });
  const input = screen.getByLabelText('Amount (JPY)');
  for (const value of ['0', '100', '150.1', '1000000']) {
    fireEvent.change(input, { target: { value } });
    expect(screen.getByText('Make payment now')).toBeDisabled();
  }
  fireEvent.change(input, { target: { value: '1500' } });
  await click('Add to holding cart');
  await screen.findByRole('heading', { name: 'Holding cart' });
  expect(
    api.mock.calls
      .filter(([, opts]) => opts?.body)
      .map(([, opts]) => JSON.parse(String(opts?.body))),
  ).toEqual([{ kind: 'fund', amount: 1000 }]);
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
  const items = getBookableItems(plan, new Date('2098-12-25'), room);
  expect(items[0]).toMatchObject({ room: 'King', rooms: 2, cents: 49380 });
  expect(items[1]).toMatchObject({ name: 'Spa', cents: null });
});
