import { countryName, travelerCount } from './trip-summary';
import { useEffect, useRef, useState } from 'react';
import { Icon } from '@/components/ui/icon';
import { detail } from './listing-values';
import { TimelineStop, StopForm } from './timeline-stop';
import { StopDetails } from './stop-details';
import { activityLabel, isDining, type Recommendation, type ItineraryDay } from './types';

import {
  dayPlan,
  minutes,
  stopName,
  dateLabel,
  duration,
  timelineRows,
  dayTotals,
  refreshDraft,
} from './itinerary';
import { mapSearch } from './venue-links';
import { price, MealLinks, VisitPrice, StopPhoto } from './stop-content';
import { Zoom } from './zoom';
import { BookButton, useBookingDraft } from '../booking/checkout';
function Fields({ values }: { values: Record<string, unknown> }) {
  return (
    <dl>{Object.entries(values).map(([key, value]) => detail(key.replaceAll('_', ' '), value))}</dl>
  );
}

type Stop = NonNullable<ItineraryDay['stops']>[number];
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
  const [zoom, setZoom] = useState(100);
  const [editing, setEditing] = useState<number | null>(null);
  const [mealIndex, setMealIndex] = useState<number>();
  const [travelTimes, setTravelTimes] = useState<Record<string, number | null>>({});
  const [query, setQuery] = useState('');
  const modal = useRef<HTMLDialogElement>(null);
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
  const { meal_suggestions: suggestedMeals = [], meal_searches: mealSearches = [] } =
    days[active] ?? {};
  const meals = stops.length - outings;
  const rows = timelineRows(stops, mealIdeas, mealSearches);
  const candidates = (match.itinerary ?? [])
    .flatMap((d) => d.stops ?? [])
    .filter((s) => stopName(s).toLowerCase().includes(query.toLowerCase()));
  const { events, total, cost } = dayTotals(stops);
  function change(next: Stop[]) {
    setDraft(
      days.map((d, i) =>
        i === active
          ? {
              ...d,
              stops: [...next].sort(
                (a, b) => (minutes(a.start) ?? 1440) - (minutes(b.start) ?? 1440),
              ),
            }
          : d,
      ),
    );
    modal.current?.close();
  }
  function edit(index: number | null, meal?: Stop) {
    setQuery('');
    setMealIndex(meal ? suggestedMeals.indexOf(meal) : undefined);
    setEditing(index);
    modal.current?.showModal();
  }
  const editingMeal = mealIndex == null ? undefined : suggestedMeals[mealIndex];
  const target = editingMeal ?? (editing != null ? stops[editing] : undefined);
  const slots = stops.flatMap((s, i) => {
    const start = minutes(s.start),
      length = duration(s);
    return start == null || length == null ? [] : [{ s, i, start, length }];
  });
  const end = Math.max(1440, ...slots.map((slot) => slot.start + slot.length));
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
                <Fields
                  values={{ event: match.event, event_data_status: match.event_data_status }}
                />
              </details>
            )}
          </div>
        </div>
        <dialog ref={modal} id="modal" aria-label="Plan activities">
          <div className="row">
            <h2>{editing === null ? 'Search activities' : target ? 'Edit stop' : 'Add a stop'}</h2>
            <button onClick={() => modal.current?.close()}>Close</button>
          </div>
          <div id="content">
            {editing === null ? (
              <>
                <p>Activities from this itinerary</p>
                <input
                  id="query"
                  type="search"
                  aria-label="Find an activity"
                  value={query}
                  onChange={(e) => setQuery(e.target.value)}
                />
                {candidates.map((s, i) => (
                  <div className="row result activity-option" key={i}>
                    <StopPhoto stop={s} />
                    <div>
                      {stopName(s)}
                      <MealLinks stop={s} />
                      <VisitPrice stop={s} />
                    </div>
                    <button className="pill" onClick={() => change([...stops, s])}>
                      Add
                    </button>
                  </div>
                ))}
                {!candidates.length && <p>No matching activities.</p>}
              </>
            ) : (
              <StopForm
                key={editingMeal ? stopName(editingMeal) : editing}
                target={target}
                remove={
                  target && !editingMeal
                    ? () => change(stops.filter((_, i) => i !== editing))
                    : undefined
                }
                save={(updated) => {
                  if (editingMeal) {
                    setDraft(
                      days.map((d, index) =>
                        index !== active
                          ? d
                          : {
                              ...d,
                              meal_suggestions: d.meal_suggestions?.map((m, index) =>
                                index === mealIndex ? updated : m,
                              ),
                            },
                      ),
                    );
                    modal.current?.close();
                    return;
                  }
                  change(
                    target
                      ? stops.map((s, i) => (i === editing ? updated : s))
                      : [...stops, updated],
                  );
                }}
              />
            )}
          </div>
        </dialog>
      </div>
      <div className="daily-chart">
        <section id="xdaily">
          <div id="dailyTabs">
            <a href="#xcompare">Trip scores</a>
            <a href="#xdaily">Daily timeline</a>
          </div>
          <div className="row">
            <div>
              <div className="eyebrow">DAILY TIMELINE</div>
              <h2>
                {match.destination} · Day {day}
              </h2>
              <div className="small">
                {activityLabel(outings)} · {meals} dining {meals === 1 ? 'stop' : 'stops'} · {total}{' '}
                min scheduled
              </div>
            </div>
            <div className="flex">
              <div className="xmode" id="xdates">
                {days.map((d, i) => (
                  <button key={i} aria-pressed={active === i} onClick={() => setActive(i)}>
                    Day {d.day}
                  </button>
                ))}
              </div>
              <Zoom zoom={zoom} setZoom={setZoom} />
            </div>
          </div>
          <div className="xpanel">
            <div className="xscroll">
              <div id="xdplot" className="xplot" style={{ width: zoom + '%' }}>
                <div className="xline xhead">
                  <span>Local time</span>
                  <div className="xtrack last">
                    {[0, 6, 12, 18].map((t) => (
                      <b key={t} style={{ left: (t * 6000) / end + '%' }}>
                        {t}:00
                      </b>
                    ))}
                  </div>
                  <span>Price info</span>
                </div>
                {slots.map(({ s, i, start, length }) => (
                  <button key={i} className="xline" onClick={() => focusStop(i)}>
                    <span className="xtitle">
                      {stopName(s)}
                      <small>{String(s.start)}</small>
                    </span>
                    <div className="xtrack">
                      <i
                        className={
                          s.place?.kind === 'event' ? 'event' : isDining(s) ? 'dining' : ''
                        }
                        style={{
                          left: (start * 100) / end + '%',
                          width: (length * 100) / end + '%',
                        }}
                      />
                    </div>
                    <span className="timeline-price" title={price(s) ?? undefined}>
                      {price(s)}
                    </span>
                  </button>
                ))}
                {!slots.length && (
                  <a className="pill" href="#planner">
                    Plan a stop ↑
                  </a>
                )}
              </div>
            </div>
            <div className="xkey">
              <b>Activity</b>
              <b>Event</b>
              <b className="dining">Food &amp; dining</b> Select a stop for details.
            </div>
          </div>
        </section>
      </div>
    </>
  );
}
