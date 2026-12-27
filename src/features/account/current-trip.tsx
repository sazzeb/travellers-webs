import { useEffect, useRef, useState, type ReactNode } from 'react';
import Link from 'next/link';
import { Icon } from '@/components/ui/icon';
import { AccommodationPhoto } from '../recommendations/accommodation-photo';
import { dateLabel, mapVisits, minutes, stopName } from '../recommendations/itinerary';
import { currentSearch, type SearchSnapshot } from '../recommendations/search-result';
import { StopForm, TimelineStop } from '../recommendations/timeline-stop';
import type { Recommendation, Visit } from '../recommendations/types';
import { activeEvents } from './active-events';
import { BookingScope, BookButton } from '../booking/checkout';
import { TravelerId } from '../recommendations/traveler-id';
import { SectionCard, SectionColumns } from './section-controls';
import type { SavedTrip } from './saved-trips';
import { restoreArchive } from './trip-archive';

import '../../../public/design/stop-details.css';

import './current-trip.scss';

function Events({
  stay,
  now,
  savedZone,
  dashboard,
}: {
  stay: Recommendation;
  now: Date;
  savedZone?: string;
  dashboard?: { compact: boolean };
}) {
  const [draft, setDraft] = useState<Recommendation>();
  const [editing, setEditing] = useState<Visit>();
  const [travel, setTravel] = useState<Record<string, number | null>>({});
  const modal = useRef<HTMLDialogElement>(null);
  const plan = draft ?? stay;
  const { day, events, date, timeZone, finished } = activeEvents(plan, now, savedZone);
  const dayTitle = day && 'Day ' + day.day + ' · ' + dateLabel(day.date);
  const title = day?.date === date ? 'Today’s itinerary' : 'Trip itinerary';
  function save(updated: Visit) {
    const itinerary = mapVisits(plan.itinerary ?? [], (stop) =>
      stop === editing ? updated : stop,
    );
    for (const day of itinerary) {
      day.stops?.sort((a, b) => (minutes(a.start) ?? Infinity) - (minutes(b.start) ?? Infinity));
    }
    setDraft({ ...plan, itinerary });
    modal.current?.close();
  }
  return (
    <BookingScope stay={plan}>
      <SectionCard
        title={dashboard ? title : 'Active trips events'}
        action={
          dashboard ? (
            <Link href="/account/trips">
              View all <Icon name="arrow" size={18} />
            </Link>
          ) : (
            <BookButton />
          )
        }
      >
        <div className="active-events" id={dashboard ? undefined : 'itinerary'} aria-live="polite">
          {dayTitle && <h3>{dayTitle}</h3>}
          <small>
            {stay.destination} · {timeZone ? 'Destination local time' : 'Device local time'}
          </small>
          {draft && (
            <div className="draft-note">
              Edits apply to this view only.{' '}
              <button
                onClick={() => {
                  setDraft(undefined);
                  setTravel({});
                }}
              >
                Reset plan
              </button>
            </div>
          )}
          <div id={dashboard ? undefined : 'timeline'}>
            {events.map(({ stop, index, tag, source }) => {
              const key = JSON.stringify([
                source.day,
                tag,
                index,
                stop.place?.id,
                stopName(stop),
                stop.start,
              ]);
              const scheduled = source.stops ?? [];
              const start = minutes(stop.start);
              const others = scheduled.filter((s) => s !== stop && minutes(s.start) !== null);
              const previous =
                start == null ? undefined : others.findLast((s) => minutes(s.start)! < start);
              const next =
                start == null ? undefined : others.find((s) => minutes(s.start)! >= start);
              return (
                <TimelineStop
                  key={key}
                  compact={dashboard?.compact}
                  id={!dashboard && index >= 0 ? 'stop-' + index : undefined}
                  match={plan}
                  stop={stop}
                  bookingDay={source.date}
                  tag={tag === 'Scheduled' ? undefined : tag.toUpperCase()}
                  date={'Day ' + source.day + ' · ' + dateLabel(source.date)}
                  previous={previous}
                  next={next}
                  travel={travel[key]}
                  onTravel={(value) => setTravel((current) => ({ ...current, [key]: value }))}
                  edit={() => {
                    setEditing(stop);
                    modal.current?.showModal();
                  }}
                />
              );
            })}
          </div>
          <dialog
            ref={modal}
            className="event-editor"
            aria-label="Edit stop"
            onClose={() => setEditing(undefined)}
          >
            <div className="tw-between">
              <h3>Edit stop</h3>
              <button onClick={() => modal.current?.close()}>Close</button>
            </div>
            {editing && <StopForm target={editing} save={save} />}
          </dialog>
          {!events.length && (
            <p>{finished ? 'This trip has ended.' : 'No more events for this day.'}</p>
          )}
        </div>
      </SectionCard>
    </BookingScope>
  );
}

export function CurrentTrip({
  now,
  user,
  scope,
  memory,
  trip,
  sidebar,
  dashboard,
}: {
  now: Date;
  user: string;
  scope: string;
  memory?: SearchSnapshot;
  trip: SavedTrip;
  sidebar?: ReactNode;
  dashboard?: { compact: boolean };
}) {
  const [stay, setStay] = useState<Recommendation>();
  useEffect(() => {
    let active = true;
    const current = memory?.scope === scope ? memory : currentSearch(scope);
    const entry = { id: trip.id, created: trip.savedAt, stays: [trip] };
    void restoreArchive(user, 'saved', entry, current).then(({ result }) => {
      if (active) setStay(result.recommendations[0] ?? result.alternatives?.[0]);
    });
    return () => {
      active = false;
    };
  }, [user, trip, scope, memory]);
  if (!stay) return <p role="status">Loading your trip…</p>;
  const events = (
    <Events stay={stay} now={now} savedZone={trip.timing?.timeZone} dashboard={dashboard} />
  );
  if (dashboard) return <TravelerId.Provider value={user}>{events}</TravelerId.Provider>;
  return (
    <>
      <section className="trip-gallery" aria-label={trip.name}>
        <AccommodationPhoto name={trip.name} photos={stay.accommodation?.photos} />
      </section>
      <TravelerId.Provider value={user}>
        <SectionColumns left={events} right={sidebar} />
      </TravelerId.Provider>
    </>
  );
}
