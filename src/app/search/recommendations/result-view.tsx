'use client';

import { useTripUpdates } from '@/features/recommendations/use-trip-updates';
import { useContext, useEffect, useMemo, useState, useSyncExternalStore } from 'react';
import { TravelerId } from '@/features/recommendations/traveler-id';
import { historyEntry, recordSearch } from '@/features/account/trip-history';
import { writeArchive } from '@/features/account/trip-archive';
import { useRouter, useSearchParams } from 'next/navigation';
import { RecommendationPage } from '@/features/recommendations/recommendation-page';
import { ExplorerFrame } from '@/features/recommendations/explorer-frame';
import {
  datedRoomLinks,
  currentSearch,
  persistActivityUpdates,
  replaceStay,
  type SearchSnapshot,
  type TripResult,
} from '@/features/recommendations/search-result';

// A search snapshot lives only in the submitting tab, never in server HTML.
const subscribe = () => () => {};
const client = () => true;
const server = () => false;

export function ResultView({
  scope = '',
  embedded = false,
  inMemory,
  archive,
}: {
  scope?: string;
  embedded?: boolean;
  inMemory?: SearchSnapshot;
  archive?: {
    id: string;
    result: TripResult;
    single: boolean;
    backLabel: string;
    limited: boolean;
    close: () => void;
  };
}) {
  const router = useRouter();
  const requested = useSearchParams().get('result');
  const hydrated = useSyncExternalStore(subscribe, client, server);
  const snapshot = useMemo(() => {
    if (!hydrated) return undefined;
    if (archive) return { id: 'archive:' + archive.id, result: archive.result };
    const current = inMemory?.scope === scope ? inMemory : currentSearch(scope);
    return (embedded && requested === null) || current?.id === requested ? current : null;
  }, [hydrated, scope, embedded, requested, inMemory, archive]);
  const id = snapshot?.id;
  const [revision, setRevision] = useState<SearchSnapshot>();
  const saved =
    revision && revision.id === id && revision.scope === scope
      ? revision.result
      : snapshot === undefined
        ? undefined
        : (snapshot?.result ?? null);
  const { result, resetUpdates } = useTripUpdates(saved, id, scope);
  const traveler = useContext(TravelerId);
  useEffect(() => {
    if (archive || !traveler || !id || !result) return;
    try {
      recordSearch(traveler, historyEntry(id, result));
      void writeArchive(traveler, 'chat', id, result).catch(() => {
        // The summary and current tab still work if storage is restricted.
      });
    } catch {
      // The current search remains available in its tab if device storage is full.
    }
  }, [traveler, id, result, archive]);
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
  const backLabel = archive?.backLabel ?? 'Back to filters';
  const close = () => {
    if (archive) return archive.close();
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
            {embedded && !result ? 'Search new trips' : backLabel}
          </button>
        </div>
      </article>
    );
  return (
    <ExplorerFrame
      key={id}
      back={archive ? { label: backLabel, onClick: archive.close } : undefined}
      single={archive?.single}
      destinationCount={embedded ? matches.length : undefined}
    >
      <RecommendationPage
        single={archive?.single}
        backLabel={backLabel}
        nearby={
          embedded && result && id && !archive?.limited
            ? {
                result,
                replace(origin, replacement) {
                  const changed = replaceStay(result, origin, replacement);
                  if (!archive) persistActivityUpdates(id, changed, scope);
                  resetUpdates();
                  setRevision({ id, scope, result: changed });
                },
              }
            : undefined
        }
        matches={matches}
        close={close}
        alternative={!exact}
        unverified={unverified}
        notes={result?.notes}
      />
    </ExplorerFrame>
  );
}
