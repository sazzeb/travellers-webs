import { act, fireEvent, render, screen } from '@testing-library/react';
import { expect, it, vi } from 'vitest';
import { RecommendationPage } from './recommendation-page';
import { StopDetails } from './stop-details';
import {
  applyActivityUpdates,
  pendingActivities,
  applyRoomUpdates,
  datedRoomLinks,
} from './search-result';

vi.mock('next/dynamic', () => ({ default: () => () => <div>Map canvas</div> }));

it('updates saved hotel facts without room rows and tries the next property photo on errors', () => {
  const trip = {
    id: 'austin',
    destination: 'Austin',
    country: 'US',
    latitude: 30,
    longitude: -97,
    accommodation: {
      name: 'Garden Hotel',
      photos: ['https://hotel.example/old.jpg'],
      details: { room_refresh_pending: true, website_status: 'timed_out' },
    },
    itinerary: [{ day: 1, stops: [] }],
    costs: { total: 400, currency: 'USD' },
  };
  const saved = {
    builder: { exact_matches_only: true as const },
    recommendations: [],
    alternatives: [trip, { ...trip, id: 'other' }],
  };
  const updated = applyRoomUpdates(saved, {
    austin: {
      rooms: [],
      photos: ['https://hotel.example/new.jpg'],
      amenities: ['Pool'],
      rating_out_of_five: 4.5,
      website_status: 'inspected',
      booking_url: 'https://hotel.example/reserve',
      official_site: {
        sources: ['https://hotel.example/'],
        checked_at: '2026-12-20',
        rooms: [],
        services: [],
      },
    },
  });
  const [hotel, other] = updated.alternatives!;
  expect(other).toBe(saved.alternatives[1]);
  expect(hotel.costs).toBe(trip.costs);
  expect(hotel.accommodation).toMatchObject({
    rating_out_of_five: 4.5,
    amenities: ['Pool'],
    booking_url: 'https://hotel.example/reserve',
    details: { room_refresh_pending: false, website_status: 'inspected' },
  });
  render(<RecommendationPage matches={[hotel]} close={() => {}} />);
  const thumbnail = document.querySelector('#xgrid .xcard img')!;
  expect(thumbnail).toHaveAttribute('src', 'https://hotel.example/old.jpg');
  fireEvent.error(thumbnail);
  expect(thumbnail).toHaveAttribute('src', 'https://hotel.example/new.jpg');
});

it('interleaves optional meals with real stops and exposes usable dining links', () => {
  const itinerary = [
    {
      day: 1,
      stops: [
        { start: '10:00', end: '11:00', place: { kind: 'see', name: 'Museum' } },
        {
          start: '13:00',
          end: '14:00',
          label: 'Lunch',
          place: { kind: 'eat', name: 'Bistro', website: 'https://bistro.example/' },
        },
        { start: '16:00', end: '17:00', place: { kind: 'buy', name: 'Market' } },
        { start: '21:00', end: '22:00', place: { kind: 'event', name: 'Show' } },
      ],
      meal_suggestions: [
        {
          start: '08:00',
          end: '08:40',
          label: 'Breakfast',
          activity_lookup: 'breakfast',
          place: { id: 'a', name: 'Cafe', kind: 'drink', website: 'javascript:alert(1)' },
        },
        {
          start: '18:00',
          end: '19:00',
          label: 'Dinner',
          place: {
            id: 'b',
            name: 'Trattoria',
            kind: 'eat',
            booking_url: 'https://table.example/book',
          },
        },
      ],
    },
    {
      day: 2,
      stops: [],
      meal_searches: ['Breakfast'],
      meal_contacts: {
        Breakfast: { name: 'Cafe', url: 'https://cafe.example/', check: ['Vegan'] },
      },
    },
  ];
  const result = {
    builder: { exact_matches_only: true as const },
    recommendations: [
      {
        id: 'trip',
        country: 'DE',
        destination: 'Berlin',
        latitude: 52,
        longitude: 13,
        accommodation: { name: 'Hotel' },
        itinerary,
      },
    ],
  };
  expect(pendingActivities(result)).toEqual(['breakfast']);
  const updated = applyActivityUpdates(result, {
    breakfast: { menu: 'https://cafe.example/menu' },
  });
  expect(pendingActivities(updated)).toEqual([]);
  render(<RecommendationPage matches={updated.recommendations} close={() => {}} />);
  expect([...document.querySelectorAll('#timeline h4')].map((n) => n.textContent)).toEqual([
    'Breakfast · Cafe',
    'Museum',
    'Lunch · Bistro',
    'Market',
    'Dinner · Trattoria',
    'Show',
  ]);
  expect(document.querySelector('#timeline [aria-label="Menu for Cafe"]')).toHaveAttribute(
    'href',
    'https://cafe.example/menu',
  );
  expect(document.querySelector('#timeline [aria-label="Website for Cafe"]')).toBeNull();
  expect(document.querySelector('#timeline [aria-label="Website for Bistro"]')).toHaveAttribute(
    'href',
    'https://bistro.example/',
  );
  expect(
    document.querySelector('#timeline [aria-label="Reservations for Trattoria"]'),
  ).toHaveAttribute('href', 'https://table.example/book');
  expect(document.querySelector('#days .chosen .count strong')).toHaveTextContent('6 total');
  fireEvent.click(screen.getByRole('button', { name: 'Add breakfast' }));
  expect(document.querySelector('#days .chosen .count strong')).toHaveTextContent('6 total');
  expect(document.querySelector('#summary')).toHaveTextContent('Total recommendations6');
  expect(document.querySelectorAll('#timeline h4')).toHaveLength(6);
  expect(document.querySelector('#days .chosen')).toHaveTextContent('3 activities');
  expect(document.querySelector('#summary')).toHaveTextContent('Food & dining2');
  fireEvent.click(document.querySelectorAll('#days button')[1]);
  expect(screen.getByRole('link', { name: /Ask Cafe/ })).toHaveAttribute(
    'href',
    'https://cafe.example/',
  );
  expect(document.querySelector('.meal-search')).toHaveTextContent('Unverified');
  expect(screen.getByRole('link', { name: /Find breakfast nearby/ })).toHaveAttribute(
    'href',
    expect.stringContaining('Breakfast%20near%20Hotel'),
  );
  expect(document.querySelector('#days .chosen .count')).toHaveTextContent('0 activities');
});

it('shows three activities for six stops and separates flexible ideas from scheduled time', () => {
  const stops = ['eat', 'see', 'eat', 'buy', 'drink', 'event'].map((kind, i) => ({
    place: { kind, name: ['Breakfast', 'Museum', 'Lunch', 'Mall', 'Cafe', 'Comedy'][i] },
    start: String(10 + i) + ':00',
    end: String(10 + i) + ':45',
  }));
  render(
    <RecommendationPage
      matches={[
        {
          id: 'mixed',
          country: 'DE',
          destination: 'Berlin',
          latitude: 52,
          longitude: 13,
          accommodation: { name: 'Hotel' },
          itinerary: [
            { day: 1, stops },
            { day: 2, stops: [], activity_ideas: [stops[1], stops[3]] },
          ],
        },
      ]}
      close={() => {}}
    />,
  );
  expect(document.querySelector('#days .chosen')).toHaveTextContent('3 activities');
  expect(document.querySelectorAll('#timeline .stop')).toHaveLength(6);
  expect(document.querySelector('#summary')).toHaveTextContent('Activities & events3');
  expect(document.querySelector('#summary')).toHaveTextContent('Food & dining3');
  expect(document.querySelector('#summary')).toHaveTextContent('Included events1');
  expect(document.querySelectorAll('.xtrack i.dining')).toHaveLength(3);
  fireEvent.click(document.querySelectorAll('#days button')[1]);
  expect(document.querySelector('#days .chosen')).toHaveTextContent('2 ideas');
  expect(document.querySelectorAll('.flexible-ideas .arrival-idea')).toHaveLength(2);
  expect(document.querySelector('#summary')).toHaveTextContent('Activities & events0');
  expect(document.querySelectorAll('#timeline .stop')).toHaveLength(0);
});

it('merges late photos and prices by lookup and retries a failed event image', () => {
  const visit = {
    activity_lookup: 'ticket',
    place: { kind: 'event', name: 'Jazz night', photos: ['https://venue.example/old.jpg'] },
  };
  const result = {
    builder: { exact_matches_only: true as const },
    recommendations: [],
    alternatives: [
      {
        id: 'a',
        destination: 'Berlin',
        country: 'DE',
        latitude: 52,
        longitude: 13,
        accommodation: { name: 'Hotel' },
        event: { name: 'Jazz night' },
        itinerary: [
          {
            day: 1,
            stops: [visit],
            arrival_suggestion: {
              activity_lookup: 'dinner',
              place: { kind: 'eat', name: 'Dining' },
            },
          },
        ],
      },
    ],
  };
  const updated = applyActivityUpdates(result, {
    ticket: {
      photos: ['https://venue.example/show.jpg'],
      price_tag: { basis: 'Ticket offer', label: 'EUR 19.00' },
    },
    dinner: { photos: ['https://venue.example/bistro.jpg'] },
  });
  expect(pendingActivities(updated)).toEqual([]);
  expect(pendingActivities(result)).toEqual(['ticket', 'dinner']);
  render(<RecommendationPage matches={updated.alternatives!} close={() => {}} />);
  expect(document.querySelector('.arrival-idea img')).toHaveAttribute(
    'src',
    'https://venue.example/bistro.jpg',
  );
  expect(document.querySelector('.stop .visit-price')).toHaveTextContent('EUR 19.00');
  fireEvent.error(document.querySelector('.stop img')!);
  expect(document.querySelector('.stop img')).toHaveAttribute(
    'src',
    'https://venue.example/show.jpg',
  );
});

it('uses a current quote link, and retires it when the quote expires', () => {
  vi.useFakeTimers();
  try {
    const stay = {
      id: 'quoted',
      destination: 'Example',
      country: 'FR',
      latitude: 45,
      longitude: 2,
      costs: { currency: 'USD', rooms: 1, lodging: 240.25 },
      accommodation: {
        name: 'Quoted property',
        reviews: ['Quiet rooms'],
        rating_out_of_five: 4.5,
        room_types: ['Double'],
        photos: ['https://example.org/1.jpg', 'https://example.org/2.jpg'],
        quote: {
          expires_at: new Date(Date.now() + 1000).toISOString(),
          total_usd_including_fees: 240.25,
          booking_url: 'https://example.org/quote',
        },
      },
      fit: {
        matched_interests: [],
        unmatched_interests: [],
        scheduled_stops: 1,
        missing_stay_fields: [],
        lodging_quote_matched: true,
      },
    };
    render(<RecommendationPage matches={[stay]} close={() => {}} />);
    expect(screen.getByText('Quiet rooms')).toBeVisible();
    expect(screen.getByRole('button', { name: 'Double' })).toBeVisible();
    expect(document.querySelector('.desktop-meta')).toHaveTextContent('4.5 / 5');
    expect(document.querySelector('.mobile-meta')).toHaveTextContent('4.5 / 5');
    expect(screen.getByRole('link', { name: /View booking options/ })).toHaveAttribute(
      'href',
      'https://example.org/quote',
    );
    act(() => {
      vi.advanceTimersByTime(1100);
    });
    expect(document.querySelector('#rate')).toHaveTextContent('Quote expired');
    expect(screen.queryByRole('link', { name: /View booking options/ })).toBeNull();
  } finally {
    vi.useRealTimers();
  }
});

it('keeps the country allowance out of the hotel rate and labels the guide range separately', () => {
  const stay = {
    id: 'ritz',
    destination: 'Paris',
    country: 'FR',
    latitude: 48.86797,
    longitude: 2.32889,
    accommodation: { name: 'Hôtel Ritz', published_price: '€650-8,500' },
    lodging_price_basis: 'allowance',
    costs: { currency: 'USD', nightly_allowance_per_unit: 103.23, lodging: 206.46 },
  };
  render(<RecommendationPage matches={[stay]} close={() => {}} />);
  expect(document.querySelector('#rate')).toHaveTextContent('Check rates');
  expect(document.querySelector('#stayQuote')).toHaveTextContent('Guide price: €650-8,500');
  expect(document.querySelector('#bill')).toHaveTextContent('Lodging allowance');
  expect(document.body).not.toHaveTextContent('103.23');
});

it('keeps the original stay, booking, planner and map layout when changing properties', () => {
  const first = {
    id: 'a',
    destination: 'Funchal',
    country: 'Portugal',
    latitude: 32.65,
    longitude: -16.9,
    accommodation: {
      name: 'Terrace Inn',
      room_types: ['Balcony double'],
      amenities: ['Breakfast'],
      booking_url: 'https://example.com/stay',
    },
    lodging_price_basis: 'published guide estimate',
    costs: { currency: 'EUR', nightly_allowance_per_unit: 120 },
  };
  render(
    <RecommendationPage
      matches={[
        first,
        { ...first, id: 'b', accommodation: { name: 'Garden House' }, costs: undefined },
      ]}
      close={() => {}}
    />,
  );
  const property = screen.getByRole('region', { name: 'Terrace Inn' });
  const map = screen.getByRole('region', { name: 'Recommendation map' });
  expect(screen.getByRole('region', { name: 'Flight information' })).toBeInTheDocument();
  expect(property.compareDocumentPosition(map) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
  expect(screen.getByRole('link', { name: /View location/ })).toHaveAttribute('href', '#location');
  expect(document.querySelector('.layout article #tabs')).toHaveTextContent(
    'OverviewAmenitiesRoomsPoliciesLocationReviewsExtras',
  );
  expect(document.querySelector('.layout aside #bill')).toBeInTheDocument();
  expect(screen.getByRole('button', { name: 'Balcony double' })).toBeVisible();
  expect(document.querySelector('#rate')).toHaveTextContent('EUR 120');
  fireEvent.change(screen.getByRole('combobox'), { target: { value: '1' } });
  expect(screen.getByRole('heading', { name: 'Garden House' })).toBeVisible();
  expect(screen.queryByText('Balcony double')).not.toBeInTheDocument();
  expect(screen.queryByRole('complementary')).not.toBeInTheDocument();
});

it('keeps venue and schedule controls without day notes, extra suggestions or JSON export', () => {
  const matches = Array.from({ length: 10 }, (_, i) => ({
    id: String(i),
    destination: 'City ' + i,
    country: 'France',
    latitude: 45,
    longitude: 2,
    itinerary: [
      {
        day: 1,
        morning: 'Walk',
        stops: [
          {
            label: 'Visit',
            start: '09:00',
            end: '11:30',
            travel_minutes: 0,
            end_time_estimated: false,
            place: { name: 'Museum ' + i, booking_url: 'https://example.com/book/' + i },
          },
        ],
        return_to_stay: { arrive: '19:30' },
        extra_day_note: 'Bring your pass',
      },
    ],
    group_activity_idea: 'Cooking class',
    rainy_day_idea: 'Gallery tour',
  }));
  render(<RecommendationPage matches={matches} close={() => {}} />);
  fireEvent.change(screen.getByRole('combobox'), { target: { value: '9' } });
  expect(screen.getByRole('heading', { name: 'Visit · Museum 9' })).toBeVisible();
  fireEvent.click(screen.getByText('Venue and booking details'));
  expect(screen.getByRole('link', { name: 'Review booking' })).toHaveAttribute(
    'href',
    'https://example.com/book/9',
  );
  expect(screen.getByText('Check price')).toBeVisible();
  fireEvent.click(screen.getByRole('button', { name: 'Travel & schedule' }));
  expect(screen.getByRole('spinbutton', { name: 'Travel time in minutes' })).toHaveValue(0);
  expect(screen.getByText('End visit')).toBeVisible();
  expect(screen.getByText('2h 30m visit')).toBeVisible();
  fireEvent.click(screen.getByRole('button', { name: 'Increase travel time' }));
  expect(screen.getByText('8:55 AM')).toBeVisible();
  for (const value of [
    'Day notes & return to stay',
    'More for your day',
    'Bring your pass',
    'Cooking class',
    'Gallery tour',
  ]) {
    expect(screen.queryByText(value)).not.toBeInTheDocument();
  }
  expect(screen.queryByText(/Download all .* recommendations/)).not.toBeInTheDocument();
});

it('previews party pricing, maps and credits without treating a guide price as a quote', () => {
  const place = {
    name: 'Gallery',
    kind: 'see',
    lat: 52,
    lon: 13,
    booking_url: 'https://gallery.example/book',
    website: 'javascript:alert(1)',
    details: { photo_credits: ['https://example.com/credit'] },
  };
  const { rerender } = render(
    <StopDetails
      area="Berlin"
      guests={2}
      stop={{ place: { ...place, visit_price_per_person_usd: 42 } }}
    />,
  );
  const toggle = screen.getByRole('button', { name: 'Venue and booking details' });
  fireEvent.click(toggle);
  expect(screen.getByText('$84')).toBeVisible();
  expect(screen.getByText('$42 × 2 travelers · Estimated total')).toBeVisible();
  expect(screen.getByRole('link', { name: 'Search map' })).toHaveAttribute(
    'href',
    'https://www.google.com/maps/search/?api=1&query=52%2C%2013',
  );
  expect(screen.queryByRole('link', { name: 'Website' })).toBeNull();
  fireEvent.click(screen.getByText('Source & photo credits'));
  expect(screen.getByRole('link', { name: 'Photo reference 1' })).toHaveAttribute(
    'href',
    'https://example.com/credit',
  );
  rerender(
    <StopDetails
      area="Berlin"
      guests={2}
      stop={{ place, price_tag: { label: 'From €8', basis: 'Guide price' } }}
    />,
  );
  expect(screen.getByText('From €8')).toBeVisible();
  expect(screen.queryByText(/Estimated total/)).toBeNull();
  rerender(<StopDetails area="Berlin" stop={{ place, estimated_party_price_usd: 0 }} />);
  expect(screen.getByText('Free entry')).toBeVisible();
  rerender(
    <StopDetails
      area="Berlin"
      stop={{ place: { ...place, kind: 'buy' }, estimated_party_price_usd: 0 }}
    />,
  );
  expect(screen.queryByText('Free entry')).toBeNull();
  expect(screen.queryByText('Check price')).toBeNull();
  fireEvent.click(toggle);
  expect(toggle).toHaveAttribute('aria-expanded', 'false');
  expect(screen.queryByRole('link', { name: 'Search map' })).toBeNull();
});

it('recalculates local departure, visit and next-stop times without changing the stop', () => {
  const editTime = vi.fn();
  const onTravel = vi.fn();
  const schedule = {
    date: 'Day 1',
    next: { start: '02:00', label: 'Concert' },
    travel: undefined,
    onTravel,
    editTime,
  };
  const stop = { start: '00:10', end: '01:30' };
  const { rerender } = render(<StopDetails area="Berlin" stop={stop} schedule={schedule} />);
  fireEvent.click(screen.getByRole('button', { name: 'Travel & schedule' }));
  expect(screen.getByText('Set travel time')).toBeVisible();
  fireEvent.change(screen.getByRole('spinbutton'), { target: { value: '20' } });
  expect(onTravel).toHaveBeenCalledWith(20);
  rerender(<StopDetails area="Berlin" stop={stop} schedule={{ ...schedule, travel: 20 }} />);
  expect(screen.getByText('11:50 PM · prev day')).toBeVisible();
  expect(screen.getByText('2:00 AM · 30m available before travel')).toBeVisible();
  fireEvent.click(screen.getByRole('button', { name: 'Edit time' }));
  expect(editTime).toHaveBeenCalledOnce();
  rerender(
    <StopDetails
      area="Berlin"
      stop={{ start: '23:30', end: '01:00' }}
      schedule={{ ...schedule, next: undefined }}
    />,
  );
  expect(screen.getByText('1:00 AM · next day')).toBeVisible();
  expect(screen.getByText('1h 30m visit')).toBeVisible();
  expect(screen.getByText('Last stop of the day')).toBeVisible();
});

it('uses dated room selectors and joins new rates by property and room, not by list order', () => {
  const source = 'https://hotel.example/rooms';
  const trip = {
    id: 'hotel',
    destination: 'Hamburg',
    country: 'DE',
    latitude: 53,
    longitude: 10,
    costs: {
      currency: 'USD',
      rooms: 1,
      routes: [{ from: 'Denton', to: 'Hamburg', mode: 'drive', travelers: 1 }],
    },
    itinerary: [
      { day: 1, date: '2026-12-24', stops: [] },
      { day: 8, date: '2026-12-31', stops: [] },
    ],
    accommodation: {
      name: 'Hotel',
      room_types: ['Garden Queen', 'Lake King', 'Twin'],
      details: {
        official_site: {
          sources: [source],
          checked_at: '2026-12-19',
          services: [],
          rooms: [
            { name: 'Garden Queen', source, image: source + '/queen.jpg' },
            { name: 'Lake King', source },
          ],
        },
      },
    },
  };
  const saved = { builder: { exact_matches_only: true as const }, recommendations: [trip] };
  const updated = applyRoomUpdates(saved, {
    hotel: [
      {
        name: 'Lake King',
        source,
        rate: { amount: 135, currency: 'EUR', per_night: true, from_price: true },
        image: source + '/lake.jpg',
      },
      {
        name: 'Garden Queen',
        source,
        rate_search: 'https://reserve.example/select?productCode=Q&hotelCodes=H',
      },
    ],
  }).recommendations[0];
  const match = datedRoomLinks(updated, 0);
  expect(datedRoomLinks(updated, 1)).toBe(updated);
  render(<RecommendationPage matches={[match]} close={() => {}} />);
  const cards = document.querySelectorAll('#choices .site-room');
  expect(cards).toHaveLength(3);
  expect(cards[0].querySelector('img')).toHaveAttribute('src', source + '/queen.jpg');
  const link = new URL(cards[0].querySelector('a')!.href);
  expect(Object.fromEntries(link.searchParams)).toEqual({
    productCode: 'Q',
    hotelCodes: 'H',
    dateIn: '2026-12-24',
    lengthOfStayValue: '7',
    'product[0][adultNumber]': '1',
  });
  expect(cards[1]).toHaveTextContent('From €135 / night');
  expect(cards[1].querySelector('img')).toHaveAttribute('src', source + '/lake.jpg');
  fireEvent.click(cards[1].querySelector('.row button')!);
  expect(document.querySelector('.room-reference')).toHaveTextContent('From €135 / night');
  expect(cards[2]).toHaveTextContent('Twin');
  expect(cards[2]).not.toHaveTextContent('€135');
});

it('uses published room and service cards without turning a starting price into a quote', () => {
  const source = 'https://hotel.example/rooms';
  const stay = {
    id: 'a',
    destination: 'Iseo',
    country: 'IT',
    latitude: 45,
    longitude: 10,
    costs: { currency: 'USD', nightly_allowance_per_unit: 185 },
    accommodation: {
      name: 'Hotel',
      photos: Array.from({ length: 7 }, (_, i) => source + '/' + i + '.jpg'),
      room_types: ['Double', 'Triple'],
      published_price: 'Stale guide rate',
      details: {
        official_site: {
          sources: [source],
          checked_at: '2026-12-18T12:00:00Z',
          rooms: [
            {
              name: 'Double',
              source,
              image: source + '/double.jpg',
              rate: { amount: 130, currency: 'EUR', from_price: true, per_night: false },
            },
            { name: 'Triple', source },
          ],
          services: [{ name: 'Breakfast', image: source + '/breakfast.jpg', link: source }],
          rating: { score: 9.2, scale: 10, count: 21, kind: 'reviews', source },
        },
      },
    },
  };
  render(<RecommendationPage matches={[stay]} close={() => {}} />);
  expect(screen.getByText('All 7 photos')).toBeVisible();
  expect(document.querySelectorAll('#choices .room')).toHaveLength(2);
  expect(document.querySelector('#choices')).toHaveTextContent('From €130 ↗');
  expect(document.querySelector('#choices')).not.toHaveTextContent('/ night');
  expect(screen.queryByText('Stale guide rate')).toBeNull();
  expect(document.querySelector('#reviews')).toHaveTextContent('9.2 / 10 · 21 reviews');
  expect(screen.getByRole('img', { name: 'Breakfast' })).toHaveAttribute(
    'src',
    source + '/breakfast.jpg',
  );
  fireEvent.click(screen.getByRole('button', { name: 'Choose' }));
  expect(document.querySelector('.room-reference')).toHaveTextContent('Triple');
  expect(document.querySelector('.room-reference')).toHaveTextContent('Check rate');
  expect(document.querySelector('#rate')).toHaveTextContent('Check rates');
});

it('keeps evening suggestions optional and links non-shopping prices to their sources', () => {
  const source = 'https://venue.example/menu';
  const visit = {
    start: '18:00',
    end: '18:50',
    place: { name: 'Cafe', kind: 'eat' },
    price_tag: { label: 'Soup · EUR 7.50', basis: 'Menu example', source },
  };
  render(
    <RecommendationPage
      matches={[
        {
          id: 'trip',
          destination: 'Berlin',
          country: 'DE',
          latitude: 52,
          longitude: 13,
          accommodation: { name: 'Hotel' },
          itinerary: [
            { day: 1, stops: [], arrival_suggestion: visit },
            {
              day: 2,
              stops: [{ start: '10:00', end: '11:00', place: { name: 'Mall', kind: 'buy' } }],
            },
          ],
        },
      ]}
      close={() => {}}
    />,
  );
  expect(document.querySelector('#days .chosen')).toHaveTextContent('1 idea');
  expect(document.querySelector('.arrival-idea .visit-price a')).toHaveAttribute('href', source);
  fireEvent.click(screen.getByRole('button', { name: 'Add to day' }));
  expect(document.querySelector('#days .chosen .count strong')).toHaveTextContent('1 total');
  expect(document.querySelector('#days .chosen')).toHaveTextContent('0 activities');
  expect(document.querySelector('#summary')).toHaveTextContent('Food & dining1');
  expect(document.querySelector('#timeline .visit-price')).toHaveTextContent('Soup · EUR 7.50');
  expect(document.querySelector('#summary')).toHaveTextContent('Incomplete');
  fireEvent.click(document.querySelectorAll('#days button')[1]);
  expect(document.querySelector('#days .chosen')).toHaveTextContent('1 activity');
  expect(document.querySelector('#timeline .visit-price')).toBeNull();
  expect(document.querySelector('#timeline')).not.toHaveTextContent('Price unavailable');
});

it('shows three room previews, retains the chosen room, and labels shared galleries', () => {
  const source = 'https://example.org/rooms';
  const rooms = ['Garden', 'Lake', 'Studio', 'Junior suite'].map((name, i) => ({
    name,
    source,
    ...(i === 3
      ? { category_name: 'Suites', category_image: source + '/suites.jpg' }
      : { image: source + '/' + i + '.jpg' }),
    rate: { amount: 103 + i, currency: 'EUR', per_night: true, from_price: false },
  }));
  render(
    <RecommendationPage
      matches={[
        {
          id: 'first',
          destination: 'Berlin',
          country: 'DE',
          latitude: 52,
          longitude: 13,
          accommodation: {
            name: 'Hotel',
            details: {
              official_site: {
                rooms,
                services: [],
                sources: [source],
                checked_at: '2026-12-19T12:00:00Z',
              },
            },
          },
          costs: {
            currency: 'USD',
            routes: [{ from: 'Denton', to: 'Berlin', mode: 'drive', travelers: 1 }],
          },
          itinerary: [{ day: 1, stops: [{ label: 'Visit' }] }],
        },
      ]}
      close={() => {}}
    />,
  );
  expect(document.querySelectorAll('.site-room:not([hidden])')).toHaveLength(3);
  fireEvent.click(screen.getByRole('button', { name: 'Show all 4 rooms' }));
  expect(document.querySelectorAll('.site-room:not([hidden])')).toHaveLength(4);
  expect(document.querySelector('.site-room:last-child')).toHaveTextContent(
    'Suites · shared gallery',
  );
  fireEvent.click(document.querySelector('.site-room:last-child .row button')!);
  fireEvent.click(screen.getByRole('button', { name: 'Show fewer rooms' }));
  expect(document.querySelector('.site-room.selected')).toBeVisible();
  expect(document.querySelector('.room-reference')).toHaveTextContent('€106 / night');
  expect(document.querySelector('#note')).toHaveTextContent(
    'Suggested local times · 1 traveler · USD',
  );
  expect(document.querySelector('#days .count')).toHaveTextContent(/^1 activity$/);
  fireEvent.click(screen.getByRole('button', { name: 'Add day' }));
  expect(document.querySelector('#days .chosen')).toHaveTextContent('Day 2');
  fireEvent.click(screen.getByRole('button', { name: 'Reset plan' }));
  expect(document.querySelectorAll('#days button')).toHaveLength(1);
});
