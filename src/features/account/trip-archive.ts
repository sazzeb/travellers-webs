import { validateResult, type TripResult } from '../recommendations/search-result';
import type { Recommendation } from '../recommendations/types';
import type { SavedTrip } from './saved-trips';
import type { HistoryEntry } from './trip-history';

type Collection = 'chat' | 'saved' | 'pending';
const prefix = (user: string) => 'travelwise:explorer:' + encodeURIComponent(user) + ':';
const key = (user: string, collection: Collection, id: string) =>
  prefix(user) + collection + ':' + id;

// Complete itineraries and galleries are too large for the synchronous list store.
let database: Promise<IDBDatabase> | undefined;

function openDatabase() {
  return (database ??= new Promise<IDBDatabase>((resolve, reject) => {
    const request = indexedDB.open('travelwise-trip-details', 1);
    request.onupgradeneeded = () => request.result.createObjectStore('details');
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
  }));
}

async function access<T>(mode: IDBTransactionMode, run: (store: IDBObjectStore) => IDBRequest<T>) {
  const db = await openDatabase();
  return new Promise<T>((resolve, reject) => {
    const tx = db.transaction('details', mode);
    const request = run(tx.objectStore('details'));
    tx.oncomplete = () => resolve(request.result);
    tx.onabort = () => reject(tx.error);
  });
}

export function singleStay(
  match: Recommendation,
  source?: TripResult,
  alternative = false,
): TripResult {
  return {
    builder: source?.builder ?? { exact_matches_only: true },
    interpreted: source?.interpreted,
    notes: source?.notes,
    recommendations: alternative ? [] : [match],
    alternatives: alternative ? [match] : [],
  };
}

// Retain the displayed plans and the filters needed for Nearby, never a
// session, signed activity lookup or a supplier's private booking URL.
export async function writeArchive(
  user: string,
  collection: Collection,
  id: string,
  result?: TripResult,
) {
  const name = key(user, collection, id);
  const data =
    result &&
    JSON.stringify(
      {
        builder: result.builder,
        interpreted: { child_ages: result.interpreted?.child_ages },
        recommendations: result.recommendations,
        alternatives: result.alternatives,
        selectedStayId: result.selectedStayId,
        notes: result.notes,
        no_match_reason: result.no_match_reason,
      },
      (field, value) =>
        ['booking_url', 'activity_lookup', 'rate_url', 'rate_search'].includes(field)
          ? undefined
          : value,
    );
  if (typeof indexedDB === 'undefined') {
    if (data) localStorage.setItem(name, data);
    else localStorage.removeItem(name);
  } else if (data) await access('readwrite', (store) => store.put(data, name));
  else await access('readwrite', (store) => store.delete(name));
}

export async function readPending(user: string, id: string) {
  const name = key(user, 'pending', id);
  const raw =
    typeof indexedDB === 'undefined'
      ? localStorage.getItem(name)
      : await access('readonly', (store) => store.get(name));
  return raw ? validateResult(JSON.parse(raw)) : undefined;
}

export async function clearArchives(user: string) {
  const start = prefix(user);
  for (const name of Object.keys(localStorage))
    if (name.startsWith(start)) localStorage.removeItem(name);
  if (typeof indexedDB !== 'undefined') {
    await access('readwrite', (store) => store.delete(IDBKeyRange.bound(start, start + '\uffff')));
  }
}

function legacyStay(stay: SavedTrip): Recommendation {
  return {
    id: stay.id,
    destination: stay.destination,
    country: stay.country,
    latitude: NaN,
    longitude: NaN,
    accommodation: {
      name: stay.name,
      address: stay.address,
      website: stay.website,
      description: stay.description,
      amenities: stay.amenities,
      rating_out_of_five: stay.rating,
      photos: stay.image ? [stay.image] : [],
    },
    itinerary: stay.days.map((day, index) => ({
      day: index + 1,
      date: day.date,
      stops: day.stops.map((stop) => {
        const [start, end] = stop.info.split(' – ');
        return {
          start,
          end,
          place: { name: stop.name, photos: stop.image ? [stop.image] : [] },
        };
      }),
    })),
  };
}

export async function restoreArchive(
  user: string,
  collection: Collection,
  entry: HistoryEntry,
  current?: { id: string; result: TripResult } | null,
) {
  const name = key(user, collection, entry.id);
  let stored: TripResult | undefined;
  try {
    const data =
      typeof indexedDB === 'undefined'
        ? localStorage.getItem(name)
        : await access('readonly', (store) => store.get(name));
    if (data) stored = validateResult(JSON.parse(data));
  } catch {
    /* Old or unavailable details: use only matching data below. */
  }
  function fullDetails(result: TripResult) {
    // Upgrade older summaries while their matching search is still in this tab.
    if (!stored) void writeArchive(user, collection, entry.id, result).catch(() => {});
    return { result, limited: false };
  }
  if (collection === 'chat') {
    const result = current?.id === entry.id ? current.result : stored;
    if (result) return fullDetails(result);
  } else {
    const stay = entry.stays[0];
    for (const result of [stored, current?.result]) {
      if (!result) continue;
      const exact = result.recommendations.length > 0;
      const match = (exact ? result.recommendations : result.alternatives)?.find(
        (m) =>
          m.id === stay.id &&
          m.itinerary?.length === stay.days.length &&
          m.itinerary.every((day, i) => (day.date ?? '') === stay.days[i].date),
      );
      if (match) return fullDetails(singleStay(match, result, !exact));
    }
  }
  return {
    limited: true,
    result: {
      builder: { exact_matches_only: true as const },
      recommendations: entry.stays.map(legacyStay),
      no_match_reason: entry.reason,
    },
  };
}
