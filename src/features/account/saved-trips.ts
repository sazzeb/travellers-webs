import { isRecord } from '@/lib/storage-validation';
import { useMemo, useSyncExternalStore } from 'react';
import type { Recommendation } from '@/features/recommendations/types';
import type { TripResult } from '../recommendations/search-result';
import { writeArchive } from './trip-archive';
import { cancelOnRemoval } from './reminder-api';
import { tripTiming } from './active-events';

export const savedPrefix = (user: string) => 'travelwise:saved:' + encodeURIComponent(user) + ':';
const listeners = new Set<() => void>();

export function setTripSaved(user: string, trip: SavedTrip, saved: boolean, details?: TripResult) {
  const key = savedPrefix(user) + trip.id;
  if (saved) {
    if (!isSavedTrip(trip)) throw new Error('Invalid saved trip');
    localStorage.setItem(key, JSON.stringify({ ...trip, savedAt: Date.now() }));
  } else {
    localStorage.removeItem(key);
    void cancelOnRemoval(user, trip.id);
  }
  void writeArchive(user, 'saved', trip.id, saved ? details : undefined).catch(() => {
    // The compact itinerary remains usable if the browser cannot store a gallery.
  });
  // Native storage events only reach other documents, not this tab.
  for (const refresh of listeners) refresh();
}

function photo(images: unknown): string | undefined {
  return Array.isArray(images)
    ? images.find((src) => typeof src === 'string' && /^https?:\/\//i.test(src))
    : undefined;
}

// Keep just itinerary display fields, never a booking token or a complete search request.
export function savedTrip(match: Recommendation): SavedTrip {
  return {
    id: match.id,
    name: match.accommodation?.name ?? match.destination,
    destination: match.destination,
    country: match.country,
    address: match.accommodation?.address,
    description: match.accommodation?.description,
    amenities: match.accommodation?.amenities,
    rating: match.accommodation?.rating_out_of_five,
    image: photo(match.accommodation?.photos),
    website: /^https?:\/\//i.test(match.accommodation?.website ?? '')
      ? match.accommodation?.website
      : undefined,
    savedAt: Date.now(),
    timing: tripTiming(match),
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
export type SavedTrip = {
  id: string;
  name: string;
  destination: string;
  country: string;
  image?: string;
  website?: string;
  address?: string;
  description?: string;
  amenities?: string[];
  rating?: number;
  savedAt: number;
  timing?: ReturnType<typeof tripTiming>;
  days: { date: string; stops: { name: string; info: string; image?: string }[] }[];
};

export function isSavedTrip(value: unknown): value is SavedTrip {
  return (
    isRecord(value) &&
    typeof value.id === 'string' &&
    !!value.id &&
    typeof value.name === 'string' &&
    typeof value.destination === 'string' &&
    typeof value.country === 'string' &&
    Number.isFinite(value.savedAt) &&
    (value.timing == null ||
      (isRecord(value.timing) &&
        Number.isFinite(value.timing.lastMinute) &&
        (value.timing.timeZone === undefined || typeof value.timing.timeZone === 'string'))) &&
    (value.address == null || typeof value.address === 'string') &&
    (value.description == null || typeof value.description === 'string') &&
    (value.rating == null || Number.isFinite(value.rating)) &&
    (value.amenities == null ||
      (Array.isArray(value.amenities) && value.amenities.every((a) => typeof a === 'string'))) &&
    (value.image == null || typeof value.image === 'string') &&
    (value.website == null || typeof value.website === 'string') &&
    Array.isArray(value.days) &&
    value.days.every(
      (day) =>
        isRecord(day) &&
        typeof day.date === 'string' &&
        Array.isArray(day.stops) &&
        day.stops.every(
          (stop) =>
            isRecord(stop) &&
            typeof stop.name === 'string' &&
            typeof stop.info === 'string' &&
            (stop.image == null || typeof stop.image === 'string'),
        ),
    )
  );
}

function storedTrips(user: string) {
  const records: string[] = [];
  const prefix = savedPrefix(user);
  for (let index = 0; index < localStorage.length; index++) {
    const key = localStorage.key(index);
    if (!key?.startsWith(prefix)) continue;
    const raw = localStorage.getItem(key);
    if (raw) records.push(raw);
  }
  return records;
}

function parseTrips(records: string[]) {
  const list: SavedTrip[] = [];
  for (const raw of records) {
    try {
      const trip = JSON.parse(raw);
      if (isSavedTrip(trip)) list.push(trip);
    } catch {
      /* Ignore a damaged entry without hiding other trips. */
    }
  }
  return list.sort((a, b) => b.savedAt - a.savedAt);
}

export function readTrips(user: string) {
  return parseTrips(storedTrips(user));
}

function subscribe(refresh: () => void) {
  listeners.add(refresh);
  window.addEventListener('storage', refresh);
  window.addEventListener('pageshow', refresh);
  return () => {
    listeners.delete(refresh);
    window.removeEventListener('storage', refresh);
    window.removeEventListener('pageshow', refresh);
  };
}

const empty: SavedTrip[] = [];
const serverSnapshot = () => empty;

// Read on mount as well as notifications: the Saved tab may not have been
// mounted when the recommendation changed. Keep unchanged snapshots stable.
function createTripReader(user: string) {
  let previous: string[] = [];
  let trips = empty;
  return () => {
    try {
      const records = storedTrips(user);
      if (records.length !== previous.length || records.some((raw, i) => raw !== previous[i])) {
        previous = records;
        trips = parseTrips(records);
      }
      return trips;
    } catch {
      return empty;
    }
  };
}

export function useSavedTrips(user: string) {
  const snapshot = useMemo(() => createTripReader(user), [user]);
  return useSyncExternalStore(subscribe, snapshot, serverSnapshot);
}
