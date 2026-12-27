export type FlightLeg = {
  origin: string;
  destination: string;
  airlines: string[];
  stops: number;
  departure_local?: string;
  arrival_local?: string;
  duration_minutes?: number;
};
export type Route = {
  from: string;
  to: string;
  mode: string;
  travelers?: number;
  group_round_trip_usd?: number | null;
  flight_search_url?: string;
  origin_airport?: string;
  destination_airport?: string;
  outbound_date?: string;
  return_date?: string;
  round_trip_per_person_usd?: number;
  flight_offer?: { outbound: FlightLeg; inbound?: FlightLeg; group_round_trip_usd?: number };
};
export type Visit = Record<string, unknown> & {
  activity_lookup?: string | null;
  label?: string;
  place?: Record<string, unknown>;
  price_tag?: { label: string; basis: string; source?: string | null } | null;
};
export type ItineraryDay = Record<string, unknown> & {
  day: number;
  date?: string | null;
  stops?: Visit[];
  activity_count?: number;
  activity_ideas?: Visit[];
  meal_suggestions?: Visit[];
  meal_searches?: string[];
  meal_contacts?: Record<string, { name: string; url: string; check: string[] }>;
  arrival_suggestion?: Visit | null;
};

export function isDining(stop: Visit) {
  return stop.place?.kind === 'eat' || stop.place?.kind === 'drink';
}

// Recompute from the current timeline so edits and older saved trips also work.
export function activityCount(day: ItineraryDay) {
  return day.stops?.filter((stop) => !isDining(stop)).length ?? 0;
}

export function activityLabel(count: number) {
  return count + (count === 1 ? ' activity' : ' activities');
}
export type PublishedRoom = {
  name: string;
  source: string;
  link?: string;
  rate_search?: string;
  rate_url?: string;
  image?: string;
  category_image?: string;
  category_name?: string;
  description?: string;
  guests?: number;
  rate?: { amount: number; currency: string; per_night: boolean; from_price: boolean };
};
export type HotelSite = {
  cached_at?: string;
  reviewed_at?: string;
  offers?: { name: string; link: string }[];
  rooms: PublishedRoom[];
  services: { name: string; image?: string; link: string }[];
  sources: string[];
  checked_at: string;
  rating?: { score: number; scale: number; count: number; kind: string; source: string };
};
export type Recommendation = {
  nearbyAlternative?: boolean;
  nearbyNotes?: string[];
  id: string;
  destination: string;
  country: string;
  latitude: number;
  longitude: number;
  fit?: {
    matched_interests: string[];
    unmatched_interests: string[];
    scheduled_stops: number;
    scheduled_activities?: number;
    missing_stay_fields: string[];
    stay_search_url?: string;
    lodging_quote_matched: boolean;
  };
  experience?: { score: number; components: Record<string, number> };
  preference_review?: Record<string, string[]>;
  flags?: string[];
  unconfirmed_preferences?: string[];
  accommodation?: {
    name: string;
    address?: string;
    regions?: string[];
    phone?: string;
    hours?: string;
    checkin?: string;
    checkout?: string;
    published_price?: string;
    booking_policies?: Record<string, unknown>;
    booking_url?: string;
    website?: string;
    quote?: { expires_at: string; total_usd_including_fees: number; booking_url: string };
    reviews?: string[];
    room_types?: string[];
    details?: Record<string, unknown> & {
      official_site?: HotelSite;
      room_options?: PublishedRoom[];
      room_refresh_pending?: boolean;
      website_status?: string;
    };
    description?: string;
    stay_type?: string;
    rating_out_of_five?: number;
    photos?: string[];
    amenities?: string[];
    lat?: number;
    lon?: number;
  };
  lodging_price_basis?: string;
  costs?: {
    routes?: Route[];
    nightly_allowance_per_unit?: number;
    rooms?: number;
    lodging?: number;
    currency: string;
    total?: number | null;
    transport?: number | null;
    meals?: number;
    activities?: number;
    event_tickets_usd?: number;
    shopping_allowance_usd?: number;
    remaining_usd?: number | null;
  };
  event?: Record<string, unknown> | null;
  event_data_status?: string;
  group_activity_idea?: string;
  rainy_day_idea?: string | null;
  itinerary?: ItineraryDay[];
};

function coordinates(lon?: number, lat?: number): [number, number] | undefined {
  if (
    typeof lon === 'number' &&
    typeof lat === 'number' &&
    Math.abs(lon) <= 180 &&
    Math.abs(lat) <= 90
  )
    return [lon, lat];
}

export function stayLocation(match: Recommendation) {
  return coordinates(match.accommodation?.lon, match.accommodation?.lat);
}

export function locationOf(match: Recommendation) {
  return stayLocation(match) ?? coordinates(match.longitude, match.latitude);
}
