import { isDining, locationOf, type PublishedRoom, type Recommendation, type Visit } from './types';

export type TripResult = {
  builder: {
    exact_matches_only: true;
    children?: number;
    additional_preferences?: Record<string, string[]>;
  };
  recommendations: Recommendation[];
  alternatives?: Recommendation[];
  no_match_reason?: string | null;
  notes?: string[];
};

export function validateResult(value: TripResult): TripResult {
  const valid = (r: Recommendation) =>
    r?.id &&
    r.destination &&
    r.accommodation?.name &&
    locationOf(r) &&
    r.costs &&
    Array.isArray(r.itinerary) &&
    r.itinerary.length &&
    r.itinerary.every((day) => Array.isArray(day.stops)) &&
    Array.isArray(r.fit?.missing_stay_fields);
  if (
    value?.builder?.exact_matches_only !== true ||
    !Array.isArray(value.recommendations) ||
    !value.recommendations.every(valid) ||
    (value.alternatives !== undefined &&
      (!Array.isArray(value.alternatives) || !value.alternatives.every(valid)))
  ) {
    throw new Error('Unexpected trip search response.');
  }
  return value;
}

// One tab, one current search. A stale URL must never show a different trip.
const key = 'travelwise:trip-result';
export function saveSearch(result: TripResult) {
  const id = crypto.randomUUID();
  try {
    sessionStorage.setItem(key, JSON.stringify({ id, result }));
  } catch {
    throw new Error('Your browser could not save this search. Allow tab storage and try again.');
  }
  return id;
}

export function loadSearch(id: string | null): TripResult | null {
  if (!id) return null;
  try {
    const saved = JSON.parse(sessionStorage.getItem(key) ?? 'null');
    return saved?.id === id ? validateResult(saved.result) : null;
  } catch {
    return null;
  }
}

type VenueUpdate = {
  menu?: string;
  photos?: string[];
  photo_sources?: Record<string, string>;
  price_tag?: Visit['price_tag'];
};

// A saved result can predate a website refresh. Join by property ID and exact
// room identity so a late update cannot switch the traveler's selected room.
export function applyRoomUpdates(result: TripResult, updates: Record<string, PublishedRoom[]>) {
  function update(trip: Recommendation) {
    const hotel = trip.accommodation;
    const rows = updates[trip.id];
    if (!hotel || !Array.isArray(rows) || !rows.length) return trip;
    const previous = hotel.details?.room_options ?? hotel.details?.official_site?.rooms ?? [];
    const remaining = new Map(rows.map((r) => [r.name, r]));
    const options = previous.map((room) => {
      const fresh = remaining.get(room.name);
      if (!fresh) return room;
      remaining.delete(room.name);
      return { ...room, ...fresh, rate: fresh.rate, image: fresh.image || room.image };
    });
    return {
      ...trip,
      accommodation: {
        ...hotel,
        details: {
          ...hotel.details,
          website_status:
            hotel.details?.room_refresh_pending && hotel.details.website_status === 'timed_out'
              ? undefined
              : hotel.details?.website_status,
          room_refresh_pending: false,
          room_options: [...options, ...remaining.values()],
        },
      },
    };
  }
  return {
    ...result,
    recommendations: result.recommendations.map(update),
    alternatives: result.alternatives?.map(update),
  };
}

// Booking widgets commonly hard-code today's dates and two adults. Only
// rebuild a room-specific search when the template can represent this party.
export function datedRoomLinks(trip: Recommendation, children?: number): Recommendation {
  const hotel = trip.accommodation;
  const rooms = hotel?.details?.room_options ?? hotel?.details?.official_site?.rooms;
  const first = trip.itinerary?.[0]?.date,
    last = trip.itinerary?.at(-1)?.date;
  const adults = trip.costs?.routes?.reduce((sum, r) => sum + (r.travelers ?? 0), 0);
  if (
    !hotel ||
    !rooms?.some((r) => r.rate_search) ||
    !first ||
    !last ||
    children !== 0 ||
    trip.costs?.rooms !== 1 ||
    !adults
  )
    return trip;
  const nights = (Date.parse(last) - Date.parse(first)) / 86400000;
  if (!Number.isInteger(nights) || nights < 1) return trip;
  const options = rooms.map((room) => {
    if (!room.rate_search || room.rate || (room.guests && adults > room.guests)) return room;
    try {
      const url = new URL(room.rate_search);
      if (
        url.protocol !== 'https:' ||
        url.username ||
        url.password ||
        !url.searchParams.get('productCode') ||
        !url.searchParams.get('hotelCodes')
      )
        return room;
      url.searchParams.set('dateIn', first);
      url.searchParams.set('lengthOfStayValue', String(nights));
      url.searchParams.set('product[0][adultNumber]', String(adults));
      return { ...room, rate_url: url.href };
    } catch {
      return room;
    }
  });
  return {
    ...trip,
    accommodation: { ...hotel, details: { ...hotel.details, room_options: options } },
  };
}

export function pendingActivities(result: TripResult) {
  const keys = new Set<string>();
  for (const trip of [...result.recommendations, ...(result.alternatives ?? [])]) {
    for (const day of trip.itinerary ?? []) {
      for (const stop of [
        ...(day.stops ?? []),
        ...(day.activity_ideas ?? []),
        ...(day.meal_suggestions ?? []),
        day.arrival_suggestion,
      ]) {
        if (stop?.activity_lookup) keys.add(stop.activity_lookup);
      }
    }
  }
  return Array.from(keys);
}

export function applyActivityUpdates(
  result: TripResult,
  updates: Record<string, VenueUpdate>,
): TripResult {
  function merge(stop: Visit): Visit {
    if (!stop.activity_lookup || !Object.hasOwn(updates, stop.activity_lookup)) return stop;
    const data = updates[stop.activity_lookup];
    const place: Visit['place'] =
      data.menu && stop.place && isDining(stop) && !stop.place.menu
        ? { ...stop.place, menu: data.menu }
        : stop.place;
    const photos = Array.isArray(place?.photos) ? place.photos : [];
    return {
      ...stop,
      activity_lookup: null,
      price_tag: place?.kind === 'buy' ? null : (data.price_tag ?? stop.price_tag),
      place:
        data.photos?.length && place
          ? {
              ...place,
              photos: [...new Set([...photos, ...data.photos])],
              details: {
                ...(place.details as Record<string, unknown>),
                photo_sources: data.photo_sources,
              },
            }
          : place,
    };
  }
  function updateTrip(trip: Recommendation) {
    const itinerary = trip.itinerary?.map((d) => ({
      ...d,
      stops: d.stops?.map(merge),
      activity_ideas: d.activity_ideas?.map(merge),
      meal_suggestions: d.meal_suggestions?.map(merge),
      arrival_suggestion: d.arrival_suggestion && merge(d.arrival_suggestion),
    }));
    const event = itinerary?.flatMap((d) => d.stops ?? []).find((s) => s.place?.kind === 'event');
    return {
      ...trip,
      itinerary,
      event: trip.event && event ? { ...trip.event, photos: event.place?.photos } : trip.event,
    };
  }
  return {
    ...result,
    recommendations: result.recommendations.map(updateTrip),
    alternatives: result.alternatives?.map(updateTrip),
  };
}

// A late lookup may only enrich its original snapshot, never replace another search.
export function persistActivityUpdates(id: string, result: TripResult) {
  try {
    if (loadSearch(id)) sessionStorage.setItem(key, JSON.stringify({ id, result }));
  } catch {
    /* Keep the in-memory view even if tab storage is full. */
  }
}
