import type { TripResult } from '../recommendations/search-result';
import { isSavedTrip, savedTrip, type SavedTrip } from './saved-trips';
import codes from './country-codes.json';

export type HistoryEntry = {
  id: string;
  created: number;
  stays: SavedTrip[];
  reason?: string;
  destination?: string;
};

const prefix = (user: string) => 'travelwise:search-chat:' + encodeURIComponent(user) + ':';

// Use the same GeoNames ISO-3 codes as the destination picker.
function countryCode(country: string) {
  const code = country.toUpperCase();
  return Object.hasOwn(codes, code) ? codes[code as keyof typeof codes] : country;
}

export function tripTitle(trip: SavedTrip) {
  const city = trip.destination.split(/\/| \(|, /)[0].trim();
  return city + (trip.country ? ' (' + countryCode(trip.country) + ')' : '') + ' → ' + trip.name;
}

export function historyEntry(id: string, result: TripResult): HistoryEntry {
  const matches = result.recommendations.length
    ? result.recommendations
    : (result.alternatives ?? []);
  const stays = matches.map(savedTrip);
  const selected = stays.findIndex((s) => s.id === result.selectedStayId);
  if (selected > 0) stays.unshift(...stays.splice(selected, 1));
  const { city, cities, countries, destination_choices } = result.builder;
  const requested =
    destination_choices?.map((p) => p.city || p.region).join(', ') ||
    cities?.join(', ') ||
    city ||
    countries?.map(countryCode).join(', ');
  return {
    id,
    created: Date.now(),
    stays,
    destination: requested,
    reason: stays.length ? undefined : result.no_match_reason || 'No matching stays',
  };
}

// Keep only display information, not the original request, session or booking links.
export function recordSearch(user: string, entry: HistoryEntry) {
  const key = prefix(user) + entry.id;
  const raw = localStorage.getItem(key);
  if (raw) {
    try {
      const previous = JSON.parse(raw);
      if (Number.isFinite(previous.created)) entry = { ...entry, created: previous.created };
    } catch {
      /* Replace this damaged entry. */
    }
  }
  localStorage.setItem(key, JSON.stringify(entry));
}

export function readHistory(user: string) {
  const entries: HistoryEntry[] = [];
  const start = prefix(user);
  for (const key of Object.keys(localStorage)) {
    if (!key.startsWith(start)) continue;
    try {
      const entry = JSON.parse(localStorage.getItem(key) ?? 'null');
      if (
        entry?.id === key.slice(start.length) &&
        Number.isFinite(entry.created) &&
        Array.isArray(entry.stays) &&
        entry.stays.every(isSavedTrip) &&
        (entry.reason == null || typeof entry.reason === 'string') &&
        (entry.destination == null || typeof entry.destination === 'string')
      )
        entries.push(entry);
    } catch {
      /* Ignore a single damaged entry. */
    }
  }
  return entries.sort((a, b) => b.created - a.created);
}

export function clearHistory(user: string) {
  const start = prefix(user);
  for (const key of Object.keys(localStorage))
    if (key.startsWith(start)) localStorage.removeItem(key);
}
