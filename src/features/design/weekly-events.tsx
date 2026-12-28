'use client';

import Image from 'next/image';
import { createContext, useContext, type CSSProperties } from 'react';
import { rateText, type Rate } from './stay-currency';
import { shuffle, useWeeklySelection, type LocalCard, type Pool } from './weekly-selection';
import './weekly-events.scss';

export const eventEndpoint = '/api/weekly-events';

export type EventListing = {
  id: string;
  name: string;
  day: string;
  time: string | null;
  type: string;
  city: string;
  country: string;
  continent: string;
  countryName: string;
  venue: string | null;
  url: string;
  photo: string;
  price: Rate;
};

const dateLabel = new Intl.DateTimeFormat('en-US', {
  weekday: 'short',
  month: 'short',
  day: 'numeric',
  timeZone: 'UTC',
});
const timeLabel = new Intl.DateTimeFormat('en-US', {
  hour: 'numeric',
  minute: '2-digit',
  timeZone: 'UTC',
});

export function selectEvents(pool: Pool & { today: string; events: EventListing[] }) {
  const today = new Date(pool.today + 'T00:00:00Z');
  const end = new Date(today);
  end.setUTCDate(today.getUTCDate() + 6 - today.getUTCDay());
  const saturday = end.toISOString().slice(0, 10);
  const eligible = pool.events.filter((event) => event.day >= pool.today && event.day <= saturday);
  if (new Set(eligible.map((event) => event.id)).size !== eligible.length)
    throw new Error('Duplicate events');
  return shuffle(eligible);
}

// Work on the shuffled, displayable cards so a missing exchange rate or broken
// photo cannot knock a whole region out while another country is repeated.
export function globalCards(eligible: LocalCard<EventListing>[], count: number) {
  const remaining = [...eligible];
  const selected: LocalCard<EventListing>[] = [];
  const countries = new Map<string, number>();
  const regions = new Map<string, number>();
  while (remaining.length && selected.length < count) {
    let best = 0;
    let bestScore = Infinity;
    remaining.forEach(({ item }, index) => {
      const score =
        (countries.get(item.country) ?? 0) * (count + 1) + (regions.get(item.continent) ?? 0);
      if (score < bestScore) {
        best = index;
        bestScore = score;
      }
    });
    const [card] = remaining.splice(best, 1);
    selected.push(card);
    const { country, continent } = card.item;
    countries.set(country, (countries.get(country) ?? 0) + 1);
    regions.set(continent, (regions.get(continent) ?? 0) + 1);
  }
  return selected;
}

function EventCard({
  event,
  price,
  onError,
}: {
  event: EventListing;
  price: Rate;
  onError: () => void;
}) {
  const day = dateLabel.format(new Date(event.day + 'T00:00:00Z'));
  const localTime = event.time
    ? timeLabel.format(new Date(event.day + 'T' + event.time + 'Z'))
    : null;
  const place =
    event.city === event.countryName ? event.city : event.city + ', ' + event.countryName;
  const details = [event.venue, localTime].filter(Boolean).join(' · ');
  return (
    <article>
      <a href={event.url} target="_blank" rel="noreferrer">
        <div className="event-photo">
          <Image
            unoptimized
            src={eventEndpoint + '?photo=' + event.photo}
            width={960}
            height={480}
            alt=""
            onError={onError}
          />
          <time dateTime={event.day}>{day}</time>
        </div>
        <div className="event-details">
          <small>{event.type}</small>
          <h3 title={event.name}>{event.name}</h3>
          <p title={place}>{place}</p>
          <p title={details}>{details}</p>
          <div className="event-tickets">
            <strong data-currency={price.currency}>{rateText(price)}</strong>
            <span>
              Tickets <b aria-hidden="true">↗</b>
            </span>
          </div>
        </div>
      </a>
    </article>
  );
}

export function useEventPool(enabled: boolean) {
  return useWeeklySelection(enabled ? eventEndpoint : null, selectEvents, (items) => items);
}

export const EventContext = createContext<ReturnType<typeof useEventPool> | null>(null);

export function WeeklyEvents({ style, layerId }: { style: CSSProperties; layerId?: string }) {
  const shared = useContext(EventContext);
  const standalone = useEventPool(!shared);
  const { cards: eligible, failed, retry, discard } = shared ?? standalone;
  const cards = eligible && globalCards(eligible, 8);
  return (
    <section
      style={style}
      className="design-layer weekly-events"
      data-design-id={layerId}
      data-design-name="Add event and cultural festival"
      aria-labelledby="weekly-events-title"
    >
      <h2 id="weekly-events-title">Add event and cultural festival</h2>
      <p>Events and festivals happening this week. Times are local to each venue.</p>
      {failed ? (
        <div role="status">
          Events are temporarily unavailable. <button onClick={retry}>Try again</button>
        </div>
      ) : cards ? (
        <div className="weekly-events-grid">
          {cards.map(({ item, price }) => (
            <EventCard key={item.id} event={item} price={price} onError={() => discard(item.id)} />
          ))}
        </div>
      ) : (
        <div role="status">Loading this week’s events…</div>
      )}
    </section>
  );
}
