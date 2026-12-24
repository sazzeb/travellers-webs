'use client';

import { useEffect, useMemo, useState, useSyncExternalStore } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import { RecommendationPage } from '@/features/recommendations/recommendation-page';
import { ExplorerFrame } from '@/features/recommendations/explorer-frame';
import {
  applyActivityUpdates,
  applyRoomUpdates,
  datedRoomLinks,
  currentSearch,
  pendingActivities,
  persistActivityUpdates,
  replaceStay,
  type SearchSnapshot,
  type TripResult,
} from '@/features/recommendations/search-result';

// A search snapshot lives only in the submitting tab, never in server HTML.
const subscribe = () => () => {};
const client = () => true;
const server = () => false;

export function ResultView({ scope = '', embedded = false, inMemory }: {
  scope?: string;
  embedded?: boolean;
  inMemory?: SearchSnapshot;
}) {
  const router = useRouter();
  const requested = useSearchParams().get('result');
  const hydrated = useSyncExternalStore(subscribe, client, server);
  const snapshot = useMemo(() => {
    if (!hydrated) return undefined;
    const current = inMemory?.scope === scope ? inMemory : currentSearch(scope);
    return (embedded && requested === null) || current?.id === requested ? current : null;
  }, [hydrated, scope, embedded, requested, inMemory]);
  const id = snapshot?.id;
  const [revision, setRevision] = useState<SearchSnapshot>();
  const saved = revision && revision.id === id && revision.scope === scope
    ? revision.result : snapshot === undefined ? undefined : snapshot?.result ?? null;
  const [updated, setUpdated] = useState<{ id: string; result: TripResult }>();
  const result = updated && updated.id === id ? updated.result : saved;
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
    const refreshRooms = (roomIds: string[], attempt: number) => {
      if (!roomIds.length || controller.signal.aborted) return;
      void fetch('/api/platform/api/v1/trips/search/rooms?include_details=true', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(roomIds),
        signal: AbortSignal.any([controller.signal, AbortSignal.timeout(10000)]),
      })
        .then(async (response) => {
          if (!response.ok) return;
          const changes = await response.json();
          if (controller.signal.aborted || !changes || !Object.keys(changes).length) return;
          current = applyRoomUpdates(current, changes);
          pendingRooms = pendingRooms.filter((hotelId) => !changes[hotelId]);
          setUpdated({ id, result: current });
          persistActivityUpdates(id, current, scope);
        })
        .catch(() => {
          /* The saved listing is still usable offline. */
        })
        .finally(() => {
          if (!controller.signal.aborted && pendingRooms.length && attempt < 4) {
            roomTimer = setTimeout(() => refreshRooms(pendingRooms, attempt + 1), 8000);
          }
        });
    };
    refreshRooms(ids, 0);
    async function refresh(searchId: string) {
      const tokens = pendingActivities(current);
      if (!tokens.length || controller.signal.aborted || Date.now() >= deadline) return;
      try {
        const response = await fetch('/api/platform/api/v1/trips/search/activities', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(tokens),
          signal: AbortSignal.any([controller.signal, AbortSignal.timeout(10000)]),
        });
        if (!response.ok) return;
        const changes = await response.json();
        if (controller.signal.aborted) return;
        if (Object.keys(changes).length) {
          current = applyActivityUpdates(current, changes);
          setUpdated({ id: searchId, result: current });
          persistActivityUpdates(searchId, current, scope);
        }
      } catch {
        if (controller.signal.aborted) return;
      }
      timer = setTimeout(() => refresh(searchId), 3000);
    }
    void refresh(id);
    return () => {
      controller.abort();
      clearTimeout(timer);
      clearTimeout(roomTimer);
    };
  }, [saved, id, scope]);
  if (result === undefined) return <p role="status">Loading your trip…</p>;
  const exact = Boolean(result?.recommendations.length);
  const matches =
    result &&
    (exact ? result.recommendations : result.alternatives)?.map((trip) =>
      datedRoomLinks(trip, result.builder.children),
    );
  const unverified = Object.entries(result?.builder.additional_preferences ?? {}).map(
    ([name, values]) => name + ': ' + values.join(', '),
  );
  const close = () => {
    if (embedded) return router.push('/account/trips?tab=search');
    if (
      document.referrer &&
      new URL(document.referrer).origin === location.origin &&
      new URL(document.referrer).pathname === '/search'
    )
      history.back();
    else router.push('/search');
  };
  if (!matches?.length)
    return (
      <article className="container section">
        <div>
          <span className="eyebrow">TravelWise · Search Trip</span>
          <h1>{result ? 'No matching stays' : 'Start a new search'}</h1>
          <p>
            {result
              ? (result.no_match_reason ??
                'No stays met your requirements with enough information to plan a visit. Try another destination or adjust your filters.')
              : 'This search is unavailable in this tab.'}
          </p>
          {unverified.length > 0 && <p>Not verified: {unverified.join('; ')}</p>}
          {result?.notes?.length ? (
            <details>
              <summary>Search details</summary>
              {result.notes.map((note) => (
                <p key={note}>{note}</p>
              ))}
            </details>
          ) : null}
          <button className="button" onClick={close}>
            {embedded && !result ? 'Search new trips' : 'Back to filters'}
          </button>
        </div>
      </article>
    );
  return (
    <ExplorerFrame key={id} destinationCount={embedded ? matches.length : undefined}>
      <RecommendationPage
        nearby={embedded && result && id ? {
          result,
          replace(origin, replacement) {
            const changed = replaceStay(result, origin, replacement);
            persistActivityUpdates(id, changed, scope);
            setUpdated(undefined);
            setRevision({ id, scope, result: changed });
          },
        } : undefined}
        matches={matches}
        close={close}
        alternative={!exact}
        unverified={unverified}
        notes={result?.notes}
      />
    </ExplorerFrame>
  );
}
