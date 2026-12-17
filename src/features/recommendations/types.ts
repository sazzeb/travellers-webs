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
  origin_airport?: string;
  destination_airport?: string;
  outbound_date?: string;
  return_date?: string;
  round_trip_per_person_usd?: number;
  flight_offer?: { outbound: FlightLeg; inbound?: FlightLeg; group_round_trip_usd?: number };
};
export type ItineraryDay = Record<string, unknown> & {
  day: number;
  date?: string | null;
  stops?: (Record<string, unknown> & { label?: string; place?: Record<string, unknown> })[];
};
export type Recommendation = {
  id: string;
  destination: string;
  country: string;
  latitude: number;
  longitude: number;
  accommodation?: {
    name: string;
    address?: string;
    booking_url?: string;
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
  };
  event?: Record<string, unknown> | null;
  event_data_status?: string;
  group_activity_idea?: string;
  rainy_day_idea?: string | null;
  itinerary?: ItineraryDay[];
};
export function locationOf(match: Recommendation): [number, number] | undefined {
  const positions = [
    [match.accommodation?.lon, match.accommodation?.lat],
    [match.longitude, match.latitude],
  ];
  for (const [lon, lat] of positions) {
    if (
      typeof lon === 'number' &&
      typeof lat === 'number' &&
      Math.abs(lon) <= 180 &&
      Math.abs(lat) <= 90
    )
      return [lon, lat];
  }
}
