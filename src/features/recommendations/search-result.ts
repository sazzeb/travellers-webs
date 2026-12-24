import {
  isDining,
  locationOf,
  type HotelSite,
  type PublishedRoom,
  type Recommendation,
  type Visit,
} from './types';

export type TripResult = {
  interpreted?: { child_ages?: number[] };
  selectedStayId?: string;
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

export function replaceStay(result: TripResult, originId: string, replacement: TripResult) {
  const list = result.recommendations.length ? 'recommendations' : 'alternatives';
  const stays = result[list] ?? [];
  const next = replacement.recommendations[0] ?? replacement.alternatives?.[0];
  if (!next || !stays.some(s => s.id === originId) || stays.some(s => s.id === next.id))
    throw new Error('This stay could not replace the selected trip.');
  return {
    ...result,
    selectedStayId: next.id,
    [list]: stays.map(stay => stay.id !== originId ? stay : {
      ...next, nearbyAlternative: !replacement.recommendations.length, nearbyNotes: replacement.notes,
    }),
  };
}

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
export type SearchSnapshot = { id: string; scope: string; result: TripResult };

export function captureSearch(result: TripResult, scope: string) {
  const snapshot: SearchSnapshot = { id: crypto.randomUUID(), result, scope };
  try {
    sessionStorage.setItem(key, JSON.stringify(snapshot));
    return { snapshot, stored: true };
  } catch {
    // A large itinerary may exceed the tab quota. Never reopen an older
    // response as the latest search when that happens.
    try { sessionStorage.removeItem(key); } catch { /* Storage disabled. */ }
    return { snapshot, stored: false };
  }
}

export function saveSearch(result: TripResult, scope = '') {
  const { snapshot, stored } = captureSearch(result, scope);
  if (!stored)
    throw new Error('Your browser could not save this search. Allow tab storage and try again.');
  return snapshot.id;
}

export function currentSearch(scope: string): { id: string; result: TripResult } | null {
  try {
    const saved = JSON.parse(sessionStorage.getItem(key) ?? 'null');
    if (!saved?.id || saved.scope !== scope) return null;
    return { id: saved.id, result: validateResult(saved.result) };
  } catch {
    return null;
  }
}

export function loadSearch(id: string | null, scope = ''): TripResult | null {
  const saved = id && currentSearch(scope);
  return saved && saved.id === id ? saved.result : null;
}

type VenueUpdate = {
  menu?: string;
  photos?: string[];
  photo_sources?: Record<string, string>;
  price_tag?: Visit['price_tag'];
};

type StayUpdate = {
  rooms: PublishedRoom[];
  photos?: string[];
  room_types?: string[];
  amenities?: string[];
  rating_out_of_five?: number | null;
  booking_url?: string | null;
  official_site?: HotelSite | null;
  website_status?: string | null;
};

// A saved result can predate a website refresh. Join by property ID and exact
// room identity so a late update cannot switch the traveler's selected room.
export function applyRoomUpdates(
  result: TripResult,
  updates: Record<string, PublishedRoom[] | StayUpdate>,
) {
  function update(trip: Recommendation) {
    const hotel = trip.accommodation;
    const value = updates[trip.id];
    const fresh = Array.isArray(value) ? { rooms: value } : value;
    if (!hotel || !Array.isArray(fresh?.rooms)) return trip;
    const rows = fresh.rooms;
    const previous = hotel.details?.room_options ?? hotel.details?.official_site?.rooms ?? [];
    const identity = (r: PublishedRoom) => JSON.stringify([r.name, r.guests]);
    const remaining = new Map(rows.map((r) => [identity(r), r]));
    const options = previous.map((room) => {
      const fresh = remaining.get(identity(room));
      if (!fresh) return room;
      remaining.delete(identity(room));
      return { ...room, ...fresh, rate: fresh.rate, image: fresh.image || room.image };
    });
    const accommodation = {
      ...hotel,
      photos: [...new Set([...(hotel.photos ?? []), ...(fresh.photos ?? [])])],
      amenities: [...new Set([...(hotel.amenities ?? []), ...(fresh.amenities ?? [])])],
      room_types: [...new Set([...(hotel.room_types ?? []), ...(fresh.room_types ?? [])])],
      rating_out_of_five: hotel.rating_out_of_five ?? fresh.rating_out_of_five ?? undefined,
      booking_url: hotel.booking_url ?? fresh.booking_url ?? undefined,
      details: {
        ...hotel.details,
        official_site: fresh.official_site ?? hotel.details?.official_site,
        website_status:
          fresh.website_status ??
          (hotel.details?.room_refresh_pending && hotel.details.website_status === 'timed_out'
            ? undefined
            : hotel.details?.website_status),
        room_refresh_pending: false,
        room_options: [...options, ...remaining.values()],
      },
    };
    const resolved = new Set([
      accommodation.photos.length >= 2 && 'multiple_photos',
      accommodation.room_types.length > 0 && 'room_types',
      accommodation.amenities.length > 0 && 'amenities',
      accommodation.rating_out_of_five != null && 'rating_out_of_five',
      accommodation.booking_url && 'booking_url',
    ]);
    return {
      ...trip,
      accommodation,
      fit: trip.fit && {
        ...trip.fit,
        missing_stay_fields: trip.fit.missing_stay_fields.filter((field) => !resolved.has(field)),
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
export function persistActivityUpdates(id: string, result: TripResult, scope = '') {
  try {
    if (loadSearch(id, scope)) sessionStorage.setItem(key, JSON.stringify({ id, result, scope }));
  } catch {
    /* Keep the in-memory view even if tab storage is full. */
  }
}
