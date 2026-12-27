import { useState, useEffect } from 'react';
import { empty, type Planner, type Section } from './planner';
import { useSavedTrips, type SavedTrip } from './saved-trips';
import { tripStatus, tripTiming } from './active-events';
import { restoreArchive } from './trip-archive';
import { plannerKey, restorePlanner } from './planner-storage';

// Older summaries don't have the destination zone. Only read their full
// itineraries near the final date, when the zone or an overnight stop matters.
function useLegacyTiming(user: string, trips: SavedTrip[], today: string) {
  const [timing, setTiming] = useState(new Map<SavedTrip, SavedTrip['timing']>());
  useEffect(() => {
    let active = true;
    const nearby = trips.filter(
      (trip) =>
        !trip.timing &&
        Math.abs(Date.parse(trip.days.at(-1)?.date ?? '') - Date.parse(today)) <= 2 * 86400000,
    );
    if (!nearby.length) return;
    void Promise.all(
      nearby.map(async (trip) => {
        const entry = { id: trip.id, stays: [trip], created: trip.savedAt };
        const { result } = await restoreArchive(user, 'saved', entry);
        const stay = result.recommendations[0] ?? result.alternatives?.[0];
        return [trip, stay && tripTiming(stay)] as const;
      }),
    ).then((entries) => {
      if (active) setTiming(new Map(entries));
    });
    return () => {
      active = false;
    };
  }, [user, trips, today]);
  return timing;
}

export function usePlanner(userId: string, section: Section) {
  const key = plannerKey(userId);
  const [data, setData] = useState(empty);
  const trips = useSavedTrips(userId);
  const [now, setNow] = useState<Date>();
  const today = now ? new Intl.DateTimeFormat('sv-SE').format(now) : '';
  const legacy = useLegacyTiming(userId, trips, today);
  const [message, setMessage] = useState('');
  useEffect(() => {
    let timer: number;
    function sync() {
      window.clearTimeout(timer);
      const time = new Date();
      setNow(time);
      timer = window.setTimeout(sync, 60000 - (time.getTime() % 60000));
    }
    function load() {
      sync();
      try {
        setData(restorePlanner(localStorage.getItem(key)));
      } catch {
        setMessage('Could not load all of your saved data on this device.');
      }
    }
    const initial = window.setTimeout(load, 0);
    document.addEventListener('visibilitychange', sync);
    window.addEventListener('pageshow', sync);
    window.addEventListener('storage', load);
    return () => {
      window.clearTimeout(initial);
      window.clearTimeout(timer);
      document.removeEventListener('visibilitychange', sync);
      window.removeEventListener('pageshow', sync);
      window.removeEventListener('storage', load);
    };
  }, [userId, key, section]);
  function edit(patch: Partial<Planner>) {
    const next = { ...data, ...patch };
    setData(next);
    try {
      localStorage.setItem(key, JSON.stringify(next));
      setMessage('');
    } catch {
      setMessage('Storage unavailable. Changes will not persist.');
    }
  }
  const currentTrips: SavedTrip[] = [];
  const pastTrips: SavedTrip[] = [];
  const localDates = new Map<SavedTrip, string>();
  for (const item of trips) {
    const status = now && tripStatus(item.days.at(-1)?.date, item.timing ?? legacy.get(item), now);
    localDates.set(item, status?.date ?? today);
    (status?.ended ? pastTrips : currentTrips).push(item);
  }
  pastTrips.sort((a, b) => b.days.at(-1)!.date.localeCompare(a.days.at(-1)!.date));
  const trip =
    currentTrips.find((t) => t.id === data.featured) ??
    currentTrips.find((t) => t.days.some((d) => d.date === localDates.get(t))) ??
    currentTrips
      .filter((t) => t.days[0]?.date > localDates.get(t)!)
      .sort((a, b) => a.days[0].date.localeCompare(b.days[0].date))[0] ??
    currentTrips[0];

  const tripDate = localDates.get(trip) ?? today;
  return { data, trips, currentTrips, pastTrips, trip, tripDate, now, today, message, edit };
}
