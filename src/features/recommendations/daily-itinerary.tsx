import { StopEditor, useStopEditor } from './stop-editor';
import { countryName, travelerCount } from './trip-summary';
import { useEffect, useRef, useState } from 'react';
import { Icon } from '@/components/ui/icon';
import { detail } from './listing-values';
import { TimelineStop } from './timeline-stop';
import { StopDetails } from './stop-details';
import { activityLabel, type Recommendation } from './types';
import {
  dayPlan,
  minutes,
  stopName,
  dateLabel,
  timelineRows,
  dayTotals,
  refreshDraft,
} from './itinerary';
import { mapSearch } from './venue-links';
import { MealLinks, VisitPrice, StopPhoto } from './stop-content';
import { BookButton, useBookingDraft } from '../booking/checkout';
import { DailyTimelineChart } from './daily-timeline-chart';

function DaySummaryFields({ values }: { values: Record<string, unknown> }) {
  return (
    <dl>{Object.entries(values).map(([key, value]) => detail(key.replaceAll('_', ' '), value))}</dl>
  );
}

function DayBadge({ plan }: { plan: ReturnType<typeof dayPlan> }) {
  const { count, outings, stops } = plan;
  if (!stops.length && count) {
    return <span className="count">{count === 1 ? '1 idea' : count + ' ideas'}</span>;
  }
  return (
    <span className="count">
      {count !== outings && <strong>{count} total</strong>}
      {activityLabel(outings)}
    </span>
  );
}

export function DailyItinerary({
  match,
  matches,
  select,
}: {
  match: Recommendation;
  matches: Recommendation[];
  select: (index: number) => void;
}) {
  const [active, setActive] = useState(0);
  const { draft, setDraft } = useBookingDraft();

  const [travelTimes, setTravelTimes] = useState<Record<string, number | null>>({});
  // A draft owns timing and labels; the server still owns venue evidence.
  const days = refreshDraft(match.itinerary ?? [], draft);
  const strip = useRef<HTMLDivElement>(null);
  const guests = travelerCount(match);
  const country = countryName(match.country);
  useEffect(() => {
    const list = strip.current;
    const button = list?.children[active] as HTMLElement | undefined;
    if (!list || !button) return;
    const left = button.offsetLeft - 6;
    const right = left + button.offsetWidth + 12;
    if (left < list.scrollLeft) list.scrollLeft = left;
    else if (right > list.scrollLeft + list.clientWidth) list.scrollLeft = right - list.clientWidth;
  }, [active]);
  const plans = days.map(dayPlan);
  const { day, date, stops, ideas, mealIdeas, suggestion, outings, count } =
    plans[active] ?? dayPlan({ day: 1 });
  const { meal_searches: mealSearches = [] } = days[active] ?? {};
  const meals = stops.length - outings;
  const rows = timelineRows(stops, mealIdeas, mealSearches);
  const { events, total, cost } = dayTotals(stops);
  const editor = useStopEditor(days, active, stops);
  const { edit, change } = editor;
  const timelineRef = useRef<HTMLDivElement>(null);
  function focusStop(i: number) {
    const el = timelineRef.current?.querySelectorAll<HTMLButtonElement>(
      '.slot:not(.meal-idea) [data-venue-toggle]',
    )[i];
    if (el) {
      if (el.getAttribute('aria-expanded') !== 'true') el.click();
      el.scrollIntoView({ block: 'center' });
    }
  }
  return (
    <>
      <div id="planner" role="region" aria-label="Daily itinerary">
        <div className="row">
          <h2>Activities & events</h2>
          <div className="dest">
            <Icon name="pin" />
            <span aria-hidden="true">
              {[match.destination, country].filter(Boolean).join(', ')}
            </span>
            <Icon name="chevron" />
            <select
              id="dest"
              aria-label="View destination plan"
              value={matches.indexOf(match)}
              onChange={(e) => select(Number(e.target.value))}
            >
              {matches.map((m, i) => (
                <option key={m.id} value={i}>
                  {m.destination} · {m.accommodation?.name || m.country}
                </option>
              ))}
            </select>
          </div>
        </div>
        <div id="note">
          {[
            'Suggested local times',
            guests ? guests + (guests === 1 ? ' traveler' : ' travelers') : null,
            match.costs?.currency,
          ]
            .filter(Boolean)
            .join(' · ')}
        </div>
        <div id="dailyLink">
          <a href="#xdaily">
            <Icon name="chart" />
            View daily chart →
          </a>
        </div>
        <div className="day-strip">
          <div id="days" ref={strip}>
            {plans.map((d, i) => (
              <button
                key={i}
                className={i === active ? 'chosen' : ''}
                aria-pressed={i === active}
                onClick={() => setActive(i)}
              >
                <div>
                  <b>Day {d.day}</b>
                  {dateLabel(d.date)}
                </div>
                <DayBadge plan={d} />
              </button>
            ))}
          </div>
          <button
            className="add-day"
            onClick={() => {
              setDraft([...days, { day: days.length + 1, stops: [] }]);
              setActive(days.length);
            }}
          >
            <Icon name="plus" />
            Add day
          </button>
        </div>
        {draft && (
          <div className="row small">
            Local edits only · Original prices and dates unchanged. Switching stays resets edits.
            <button
              className="link"
              onClick={() => {
                setDraft(undefined);
                setTravelTimes({});
                setActive(0);
              }}
            >
              Reset plan
            </button>
          </div>
        )}
        <div className="schedule">
          <div>
            <div className="row">
              <h3 id="dayTitle">
                Day {day} · {dateLabel(date)}
              </h3>
              <div className="flex">
                <button className="pill" onClick={() => edit(null)}>
                  <Icon name="search" />
                  Search activities
                </button>
                <button className="cta" onClick={() => edit(-1)}>
                  <Icon name="plus" />
                  Add a stop
                </button>
              </div>
            </div>
            <div id="timeline" ref={timelineRef}>
              {suggestion && (
                <div className="arrival-idea">
                  <StopPhoto stop={suggestion} />
                  <div>
                    <span className="tag">OPTIONAL · AFTER CHECK-IN</span>
                    <h4>
                      {suggestion.place?.kind === 'eat' ? 'Dinner · ' : ''}
                      {String(suggestion.place?.name)}
                    </h4>
                    <MealLinks stop={suggestion} />
                    <p>
                      {String(suggestion.start)} – {String(suggestion.end)} · Outside your selected
                      start times. Confirm availability with the venue.
                    </p>
                    <div className="row">
                      <VisitPrice stop={suggestion} />
                      <BookButton stop={suggestion} day={date} />
                      <button className="pill" onClick={() => change([...stops, suggestion])}>
                        Add to day
                      </button>
                    </div>
                  </div>
                </div>
              )}
              {rows.map(({ s, i }) => {
                if (i === -2) {
                  const contact = days[active]?.meal_contacts?.[s.label ?? ''];
                  const query =
                    s.label +
                    ' near ' +
                    [match.accommodation?.name, match.destination, country]
                      .filter(Boolean)
                      .join(', ');
                  return (
                    <div key={s.label} className="slot meal-search">
                      <span>
                        {s.label}
                        {contact && /^https?:\/\//i.test(contact.url) && (
                          <small>
                            {' · Unverified · '}
                            <a href={contact.url} target="_blank" rel="noopener noreferrer">
                              Ask {contact.name} ↗
                            </a>
                            {' about ' + contact.check.join(', ')}
                          </small>
                        )}
                      </span>
                      <a href={mapSearch(query)} target="_blank" rel="noopener noreferrer">
                        Find {s.label?.toLowerCase()} nearby ↗
                      </a>
                    </div>
                  );
                }
                const optional = i === -1;
                const { place, start } = s;
                const travelKey = JSON.stringify([day, place?.id ?? place?.name ?? s.label, i]);
                const previous = optional
                  ? stops.findLast((v) => (minutes(v.start) ?? 1440) < (minutes(start) ?? 0))
                  : stops[i - 1];
                const next = optional
                  ? stops.find((v) => (minutes(v.start) ?? 1440) >= (minutes(start) ?? 0))
                  : stops[i + 1];
                return (
                  <TimelineStop
                    key={active + '-' + i + '-' + stopName(s)}
                    match={match}
                    stop={s}
                    bookingDay={date}
                    date={'Day ' + day + ' · ' + dateLabel(date)}
                    previous={previous}
                    next={next}
                    travel={travelTimes[travelKey]}
                    onTravel={(value) =>
                      setTravelTimes((current) => ({ ...current, [travelKey]: value }))
                    }
                    edit={() => edit(i, optional ? s : undefined)}
                    addMeal={optional ? () => change([...stops, s]) : undefined}
                  />
                );
              })}
              {ideas.length > 0 && (
                <section className="flexible-ideas">
                  <h4>Flexible activities</h4>
                  <p>
                    These didn’t fit your schedule. Check opening hours before changing your plans.
                  </p>
                  {ideas.map((idea, i) => (
                    <div className="arrival-idea" key={String(idea.place?.id ?? i)}>
                      <StopPhoto stop={idea} />
                      <div>
                        <span className="tag">NOT SCHEDULED</span>
                        <h4>{stopName(idea)}</h4>
                        <VisitPrice stop={idea} />
                        <BookButton stop={idea} day={date} />
                      </div>
                      <StopDetails
                        stop={idea}
                        guests={guests}
                        area={[match.destination, country].filter(Boolean).join(', ')}
                      />
                    </div>
                  ))}
                </section>
              )}
              {!rows.length && !suggestion && !ideas.length && (
                <p>No stops scheduled for this day.</p>
              )}
            </div>
          </div>
          <div className="lineup">
            <h3 className="flex">
              <Icon name="calendar" />
              Day at a glance
            </h3>
            <div id="summary" className="summary cost">
              {Object.entries({
                'Total recommendations': count,
                'Scheduled time': total ? Math.floor(total / 60) + 'h ' + (total % 60) + 'm' : '—',
                'Activities & events': outings,
                ...(events ? { 'Included events': events } : {}),
                'Food & dining': meals,
                ...(mealIdeas.length ? { 'Optional meals': mealIdeas.length } : {}),
                ...(suggestion ? { 'After check-in idea': 1 } : {}),
                ...(ideas.length ? { 'Flexible ideas': ideas.length } : {}),
                'Estimated party cost': cost,
              }).map(([k, v]) => (
                <div className="row" key={k}>
                  <span>{k}</span>
                  <b>{v}</b>
                </div>
              ))}
            </div>
            {match.event && (
              <details>
                <summary>Event information</summary>
                <DaySummaryFields
                  values={{ event: match.event, event_data_status: match.event_data_status }}
                />
              </details>
            )}
          </div>
        </div>
        <StopEditor editor={editor} original={match.itinerary ?? []} />
      </div>
      <DailyTimelineChart
        destination={match.destination}
        days={days}
        active={active}
        selectDay={setActive}
        plan={plans[active] ?? dayPlan({ day: 1 })}
        total={total}
        focusStop={focusStop}
      />
    </>
  );
}
