import type { Recommendation } from '@/features/recommendations/types';

export const savedPrefix = (user: string) => 'travelwise:saved:' + encodeURIComponent(user) + ':';

function photo(images: unknown): string | undefined {
  return Array.isArray(images)
    ? images.find((src) => typeof src === 'string' && /^https?:\/\//i.test(src))
    : undefined;
}

// Keep just itinerary display fields, never a booking token or a complete search request.
export function savedTrip(match: Recommendation) {
  return {
    id: match.id,
    name: match.accommodation?.name ?? match.destination,
    destination: match.destination,
    country: match.country,
    image: photo(match.accommodation?.photos),
    website: /^https?:\/\//i.test(match.accommodation?.website ?? '')
      ? match.accommodation?.website
      : undefined,
    savedAt: Date.now(),
    days: (match.itinerary ?? []).map((day) => ({
      date: day.date ?? '',
      stops: (day.stops ?? []).map((stop) => ({
        name: String(stop.place?.name || stop.label || 'Stop'),
        info: [stop.start, stop.end].filter(Boolean).join(' – '),
        image: photo(stop.place?.photos),
      })),
    })),
  };
}
export type SavedTrip = ReturnType<typeof savedTrip>;

export function readTrips(user: string): SavedTrip[] {
  const list: SavedTrip[] = [];
  const prefix = savedPrefix(user);
  for (const key of Object.keys(localStorage)) {
    if (!key.startsWith(prefix)) continue;
    try {
      const trip = JSON.parse(localStorage.getItem(key) ?? 'null');
      if (trip?.id && Array.isArray(trip.days)) list.push(trip);
    } catch {
      /* Ignore a damaged entry without hiding other trips. */
    }
  }
  return list.sort((a, b) => b.savedAt - a.savedAt);
}
