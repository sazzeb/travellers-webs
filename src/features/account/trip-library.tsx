import { useEffect, useState } from 'react';
import { Icon } from '@/components/ui/icon';
import { currentSearch, type SearchSnapshot } from '../recommendations/search-result';
import type { SavedTrip } from './saved-trips';
import {
  historyEntry,
  readHistory,
  recordSearch,
  tripTitle,
  type HistoryEntry,
} from './trip-history';
import { ResultView } from '@/app/search/recommendations/result-view';
import { TravelerId } from '../recommendations/traveler-id';
import { restoreArchive, writeArchive } from './trip-archive';
import { SectionCard } from './section-controls';

function loadHistory(user: string, scope: string, memory?: SearchSnapshot) {
  const current = memory?.scope === scope ? memory : currentSearch(scope);
  let entries: HistoryEntry[] = [];
  try {
    entries = readHistory(user);
  } catch {
    /* The current search can still be shown without persistent storage. */
  }
  const pending =
    current && !entries.some((entry) => entry.id === current.id)
      ? historyEntry(current.id, current.result)
      : undefined;
  return { entries: pending ? [pending, ...entries] : entries, pending, current };
}

function travelDates(stay?: SavedTrip) {
  const start = stay?.days[0]?.date;
  const end = stay?.days.at(-1)?.date;
  return start && end && start !== end ? start + ' – ' + end : start;
}

export function TripLibrary({
  user,
  scope,
  memory,
  collection,
  trips,
  query,
  entryId,
  open,
}: {
  user: string;
  scope: string;
  memory?: SearchSnapshot;
  collection: 'chat' | 'saved' | 'past';
  trips: SavedTrip[];
  query: string;
  entryId: string | null;
  open: (id?: string) => void;
}) {
  const chat = collection === 'chat';
  const past = collection === 'past';
  const [history] = useState(() => (chat ? loadHistory(user, scope, memory) : undefined));
  const [error, setError] = useState('');
  useEffect(() => {
    // Bring over the search already open in a tab from before Search chat existed.
    const pending = history?.pending;
    if (!pending) return;
    const timer = window.setTimeout(() => {
      try {
        recordSearch(user, pending);
        if (history.current)
          void writeArchive(user, 'chat', pending.id, history.current.result).catch(() =>
            setError('Full search details could not be stored.'),
          );
      } catch {
        setError('This search is only available in this tab. Check your browser storage.');
      }
    }, 0);
    return () => window.clearTimeout(timer);
  }, [history, user]);
  const title = chat ? 'Search chat' : past ? 'Past trips' : 'Saved';
  const entries: HistoryEntry[] = history
    ? history.entries
    : trips.map((t) => ({ id: t.id, created: t.savedAt, stays: [t] }));
  const entry = entries.find((item) => item.id === entryId);
  const search = query.toLowerCase();
  const matches = entries.filter(
    (item) =>
      !search ||
      [
        item.destination,
        item.reason,
        ...item.stays.flatMap((t) => [
          tripTitle(t),
          t.destination,
          t.country,
          ...t.days.flatMap((d) => d.stops.map((s) => s.name)),
        ]),
      ]
        .join(' ')
        .toLowerCase()
        .includes(search),
  );
  if (!entry)
    return (
      <SectionCard title={title}>
        {error && <p role="alert">{error}</p>}
        {!matches.length && (
          <p>
            {query
              ? 'No matching trips.'
              : chat
                ? 'Your searches will appear here after you search for a trip.'
                : past
                  ? 'Saved trips will appear here after their final day.'
                  : 'Select Save on a recommendation to keep it here.'}
          </p>
        )}
        {matches.length > 0 && (
          <ul className="trip-library">
            {matches.map((item) => {
              const stay = item.stays[0];
              return (
                <li key={item.id}>
                  <button type="button" onClick={() => open(item.id)}>
                    {stay?.image ? (
                      <img src={stay.image} alt="" loading="lazy" referrerPolicy="no-referrer" />
                    ) : (
                      <span>
                        <Icon name={chat ? 'search' : 'suitcase'} />
                      </span>
                    )}
                    <div>
                      <strong>
                        {stay
                          ? tripTitle(stay)
                          : (item.destination || 'Trip search') + ' → No matching stays'}
                      </strong>
                      <small>
                        {past
                          ? travelDates(stay)
                          : new Date(item.created).toLocaleString(undefined, {
                              dateStyle: 'medium',
                              timeStyle: 'short',
                            })}
                        {item.stays.length > 1 && ' · ' + item.stays.length + ' stays'}
                        {!past && travelDates(stay) && ' · Trip: ' + travelDates(stay)}
                      </small>
                    </div>
                    <Icon name="arrow" />
                  </button>
                </li>
              );
            })}
          </ul>
        )}
      </SectionCard>
    );

  return (
    <TravelerId.Provider value={user}>
      <LibraryDetail
        user={user}
        scope={scope}
        entry={entry}
        chat={chat}
        backLabel={'Back to ' + title}
        memory={memory}
        close={() => open()}
      />
    </TravelerId.Provider>
  );
}

// The parent keys each opened record separately. Saving or removing another
// stay must not restart the Explorer or switch to the latest search.
function LibraryDetail({
  user,
  scope,
  entry,
  chat,
  backLabel,
  memory,
  close,
}: {
  user: string;
  scope: string;
  entry: HistoryEntry;
  chat: boolean;
  backLabel: string;
  memory?: SearchSnapshot;
  close: () => void;
}) {
  const [initial] = useState(entry);
  const [details, setDetails] = useState<Awaited<ReturnType<typeof restoreArchive>>>();
  useEffect(() => {
    let active = true;
    const current = memory?.scope === scope ? memory : currentSearch(scope);
    void restoreArchive(user, chat ? 'chat' : 'saved', initial, current).then((value) => {
      if (active) setDetails(value);
    });
    return () => {
      active = false;
    };
  }, [user, scope, initial, chat, memory]);
  if (!details) return <p role="status">Loading your trip…</p>;
  return (
    <ResultView
      scope={scope}
      embedded
      archive={{ ...details, id: initial.id, single: !chat, backLabel, close }}
    />
  );
}
