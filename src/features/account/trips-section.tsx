import type { PanelProps } from './section-props';
import Link from 'next/link';
import { SectionCard, SettingsRow, SectionColumns } from './section-controls';
import { useSearchParams } from 'next/navigation';
import { AccountTripSearch } from './trip-search';
import { currentSearchesPath } from './sections';
import {
  captureSearch,
  type SearchSnapshot,
  type TripResult,
} from '../recommendations/search-result';
import { ResultView } from '@/app/search/recommendations/result-view';
import { TravelerId } from '../recommendations/traveler-id';
import { useEffect, useState, useRef, type ReactNode } from 'react';
import { Icon } from '@/components/ui/icon';
import { plannerAmount } from './planner';
import { TripLibrary } from './trip-library';
import { CurrentTrip } from './current-trip';
import { SharedEntries } from './shared-trip';
import { PaymentPanel } from '../booking/payment-panel';

export function TripsSection({
  account,
  data,
  edit,
  trip,
  trips,
  pastTrips,
  now,
  children,
  panel,
}: PanelProps & { panel: ReactNode }) {
  const params = useSearchParams();
  const requestedTab = params.get('tab');
  const resultId = params.get('result');
  const searchTab = requestedTab === 'search';
  const searchesTab = requestedTab === 'searches';
  const library = requestedTab === 'chat' || requestedTab === 'saved' || requestedTab === 'past';
  const entryId = params.get('entry');
  function openEntry(id?: string, collection = requestedTab) {
    const url = '/account/trips?tab=' + collection + (id ? '&entry=' + encodeURIComponent(id) : '');
    window.history.pushState(null, '', url);
    window.scrollTo({ top: 0, behavior: 'instant' });
  }
  const searchesButton = useRef<HTMLButtonElement>(null);
  const [inMemory, setInMemory] = useState<SearchSnapshot>();
  function showResults(result: TripResult) {
    const { snapshot, stored } = captureSearch(result, account.scope ?? '');
    setInMemory(stored ? undefined : snapshot);
    window.history.pushState(null, '', currentSearchesPath(snapshot.id));
  }
  useEffect(() => {
    if (!searchesTab || !resultId) return;
    const button = searchesButton.current;
    button?.focus({ preventScroll: true });
    window.scrollTo({ top: 0, behavior: 'instant' });
  }, [searchesTab, resultId]);
  const tab = searchTab
    ? 'Search new trips'
    : searchesTab
      ? 'Current searches'
      : requestedTab === 'chat'
        ? 'Search chat'
        : requestedTab === 'saved'
          ? 'Saved'
          : requestedTab === 'past'
            ? 'Past trips'
            : requestedTab === 'booking'
              ? 'Plan & booking'
              : 'Current trips';
  function leaveSearch() {
    if (requestedTab) window.history.pushState(null, '', '/account/trips');
  }
  const [query, setQuery] = useState('');
  const amount = plannerAmount(data.hidden);
  const crew = (
    <SectionCard title="Travel crew" action={<Link href="/account/friends">Manage ↗</Link>}>
      <SettingsRow
        icon="friends"
        title={data.friends.length + ' companions'}
        info={data.friends.map((f) => f.name).join(', ')}
      />
    </SectionCard>
  );
  const names = [
    'Search new trips',
    'Current searches',
    'Search chat',
    'Current trips',
    'Saved',
    'Plan & booking',
    'Past trips',
  ];
  const results = trips.filter((item) =>
    [
      item.name,
      item.destination,
      item.country,
      ...item.days.flatMap((d) => d.stops.map((s) => s.name)),
    ]
      .join(' ')
      .toLowerCase()
      .includes(query.toLowerCase()),
  );
  const saved = (
    <SectionCard
      title={query ? 'Search results' : tab}
      action={<Link href="/account/trips?tab=search">+ Plan trip</Link>}
    >
      {results.map((item) => (
        <SettingsRow key={item.id} title={item.destination} info={item.name} icon="suitcase">
          <button
            className="account-control"
            onClick={() => {
              setQuery('');
              if (pastTrips.includes(item)) return openEntry(item.id, 'past');
              edit({ featured: item.id });
              leaveSearch();
            }}
          >
            View
          </button>
        </SettingsRow>
      ))}
      {!results.length && (
        <p>{query ? 'No matching saved trips.' : 'Save a search as a trip to keep it here.'}</p>
      )}
    </SectionCard>
  );
  const sidebar = (
    <>
      <SectionCard title="Trip details">
        <SettingsRow
          title={trip?.destination || 'No current trip'}
          info={trip?.name}
          icon="calendar"
        />
        <SettingsRow title="Trip spending" info={amount(data.spent)} icon="wallet">
          <Link href="/account/wallet">Wallet</Link>
        </SettingsRow>
        <SettingsRow
          title="Trip reminders"
          info="Email and text reminders for activities"
          icon="bell"
        >
          <Link href="/account/notifications">Edit</Link>
        </SettingsRow>
      </SectionCard>
      {crew}
    </>
  );
  return (
    <>
      <form
        className="account-find"
        role="search"
        onSubmit={(e) => {
          e.preventDefault();
          if (library) {
            if (entryId) openEntry();
          } else leaveSearch();
          setQuery(String(new FormData(e.currentTarget).get('search')).trim());
        }}
      >
        <Icon name="search" />
        <input
          name="search"
          key={tab}
          type="search"
          aria-label="Search your trips"
          placeholder="Search trips, stays, activities or destinations"
          onChange={(e) => {
            if (!e.target.value) setQuery('');
          }}
        />
        <button className="tw-btn">Search</button>
      </form>
      <div className="account-segments">
        {names.map((label) => (
          <button
            key={label}
            ref={label === 'Current searches' ? searchesButton : undefined}
            aria-pressed={tab === label}
            onClick={() => {
              setQuery('');
              if (label === 'Search new trips') {
                if (!searchTab) window.history.pushState(null, '', '/account/trips?tab=search');
              } else if (label === 'Search chat' || label === 'Saved' || label === 'Past trips') {
                const key = label === 'Saved' ? 'saved' : label === 'Past trips' ? 'past' : 'chat';
                if (key !== requestedTab || entryId)
                  window.history.pushState(null, '', '/account/trips?tab=' + key);
              } else if (label === 'Current searches') {
                if (!searchesTab) window.history.pushState(null, '', currentSearchesPath());
              } else if (label === 'Plan & booking') {
                if (requestedTab !== 'booking')
                  window.history.pushState(null, '', '/account/trips?tab=booking');
              } else leaveSearch();
            }}
          >
            {label}
          </button>
        ))}
      </div>
      {!entryId && (searchesTab || requestedTab === 'saved' || tab === 'Current trips') && (
        <SharedEntries
          query={query}
          kind={searchesTab ? 'search' : requestedTab === 'saved' ? 'save' : 'activity'}
        />
      )}
      {searchTab ? (
        <AccountTripSearch
          scope={account.scope ?? ''}
          dark={data.dark}
          interests={data.interests}
          tripBasics={data.tripBasics}
          onResult={showResults}
        />
      ) : library ? (
        <TripLibrary
          key={tab + ':' + (entryId ?? '')}
          user={account.id}
          scope={account.scope ?? ''}
          memory={inMemory}
          collection={requestedTab}
          trips={requestedTab === 'past' ? pastTrips : trips}
          query={query}
          entryId={entryId}
          open={openEntry}
        />
      ) : searchesTab ? (
        <TravelerId.Provider value={account.id}>
          <ResultView scope={account.scope} embedded inMemory={inMemory} />
        </TravelerId.Provider>
      ) : tab !== 'Current trips' || query ? (
        <SectionColumns
          left={
            <>
              {tab === 'Plan & booking' && <PaymentPanel user={account.id} hidden={data.hidden} />}
              {saved}
            </>
          }
          right={sidebar}
        />
      ) : trip ? (
        <CurrentTrip
          now={now}
          key={JSON.stringify([account.id, trip.id, trip.savedAt])}
          user={account.id}
          scope={account.scope ?? ''}
          memory={inMemory}
          trip={trip}
          sidebar={
            <>
              {panel}
              {sidebar}
            </>
          }
        />
      ) : pastTrips.length ? (
        <SectionCard title="Active trips events">
          <p>
            No current trips. Your completed itineraries are in{' '}
            <Link href="/account/trips?tab=past">Past trips</Link>.
          </p>
          <Link className="tw-btn" href="/account/trips?tab=search">
            Plan a trip
          </Link>
        </SectionCard>
      ) : (
        <SectionColumns
          left={
            <>
              {children}
              <SectionCard title="Active trips events">
                <p>Save a stay to see your upcoming activities here.</p>
              </SectionCard>
              {panel}
            </>
          }
          right={sidebar}
        />
      )}
    </>
  );
}
