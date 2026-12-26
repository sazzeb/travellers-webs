import { useEffect, useState } from 'react';
import {
  applyActivityUpdates,
  applyRoomUpdates,
  pendingActivities,
  persistActivityUpdates,
  type SearchSnapshot,
  type TripResult,
} from './search-result';

// null stops activity polling; an empty successful response may still have pending jobs.
async function requestUpdates(
  endpoint: 'activities' | 'rooms?include_details=true',
  ids: string[],
  signal: AbortSignal,
) {
  const response = await fetch('/api/platform/api/v1/trips/search/' + endpoint, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(ids),
    signal: AbortSignal.any([signal, AbortSignal.timeout(10000)]),
  });
  if (!response.ok || signal.aborted) return null;
  const changes = await response.json();
  if (signal.aborted) return null;
  return changes && Object.keys(changes).length ? changes : undefined;
}

export function useTripUpdates(
  saved: TripResult | null | undefined,
  id: string | undefined,
  scope: string,
) {
  const [updated, setUpdated] = useState<SearchSnapshot>();
  const result = updated && updated.id === id && updated.scope === scope ? updated.result : saved;
  useEffect(() => {
    if (!saved || !id) return;
    const controller = new AbortController();
    let timer: ReturnType<typeof setTimeout>;
    let roomTimer: ReturnType<typeof setTimeout>;
    const deadline = Date.now() + 120000;
    let current = saved;
    const trips = saved.recommendations.length ? saved.recommendations : (saved.alternatives ?? []);
    let pendingRooms = trips
      .filter((trip) => trip.accommodation?.details?.room_refresh_pending)
      .slice(0, 10)
      .map((trip) => trip.id);
    const ids = trips
      .filter((trip) => {
        const details = trip.accommodation?.details;
        if (details?.room_refresh_pending || !trip.accommodation?.photos?.length) return true;
        const rooms = details?.room_options ?? details?.official_site?.rooms;
        return rooms?.length
          ? rooms.some((r) => (!r.rate && !r.rate_search) || (!r.image && !r.category_image))
          : Boolean(trip.accommodation?.room_types?.length);
      })
      .slice(0, 10)
      .map((trip) => trip.id);
    const searchId = id;
    function publish(result: TripResult) {
      current = result;
      setUpdated({ id: searchId, scope, result });
      persistActivityUpdates(searchId, result, scope);
    }

    async function refreshRooms(roomIds: string[], attempt = 0) {
      if (!roomIds.length || controller.signal.aborted) return;
      try {
        const changes = await requestUpdates(
          'rooms?include_details=true',
          roomIds,
          controller.signal,
        );
        if (!changes) return;
        publish(applyRoomUpdates(current, changes));
        pendingRooms = pendingRooms.filter((hotelId) => !changes[hotelId]);
      } catch {
        // Keep the saved listing usable offline.
      } finally {
        if (!controller.signal.aborted && pendingRooms.length && attempt < 4) {
          roomTimer = setTimeout(() => void refreshRooms(pendingRooms, attempt + 1), 8000);
        }
      }
    }

    async function refreshActivities() {
      const tokens = pendingActivities(current);
      if (!tokens.length || controller.signal.aborted || Date.now() >= deadline) return;
      try {
        const changes = await requestUpdates('activities', tokens, controller.signal);
        if (changes === null) return;
        if (changes) publish(applyActivityUpdates(current, changes));
      } catch {
        if (controller.signal.aborted) return;
      }
      timer = setTimeout(() => void refreshActivities(), 3000);
    }
    void refreshRooms(ids);
    void refreshActivities();
    return () => {
      controller.abort();
      clearTimeout(timer);
      clearTimeout(roomTimer);
    };
  }, [saved, id, scope]);
  return { result, resetUpdates: () => setUpdated(undefined) };
}
