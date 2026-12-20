import { useEffect, useRef, useState } from 'react';
import { Icon } from '@/components/ui/icon';
import { detail } from './listing-values';
import { StopDetails } from './stop-details';
import {
  activityCount,
  activityLabel,
  isDining,
  type Recommendation,
  type ItineraryDay,
} from './types';

function Fields({ values }: { values: Record<string, unknown> }) {
  return (
    <dl>{Object.entries(values).map(([key, value]) => detail(key.replaceAll('_', ' '), value))}</dl>
  );
}

function minutes(value: unknown) {
  const parts = typeof value === 'string' && /^(\d{1,2}):(\d{2})/.exec(value);
  return parts ? Number(parts[1]) * 60 + Number(parts[2]) : null;
}

type Stop = NonNullable<ItineraryDay['stops']>[number];
// Use the same visible recommendations for the day strip and the timeline.
// A nearby-search link is not a recommendation; added ideas count only once.
function dayPlan(day: ItineraryDay) {
  const { stops = [], activity_ideas: ideas = [], arrival_suggestion: arrival } = day;
  const scheduled = (idea: Stop) =>
    stops.some(
      (s) =>
        s === idea ||
        (idea.place && s.place === idea.place) ||
        (idea.place?.id && idea.place.id === s.place?.id),
    );
  const suggestion = arrival && !scheduled(arrival) ? arrival : undefined;
  const mealIdeas = (day.meal_suggestions ?? []).filter(
    (idea) => !scheduled(idea) && !stops.some((s) => isDining(s) && s.label === idea.label),
  );
  const count = stops.length + ideas.length + mealIdeas.length + Number(!!suggestion);
  const outings = activityCount(day);
  return { day: day.day, date: day.date, stops, ideas, mealIdeas, suggestion, count, outings };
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
const stopName = (s: Stop) => [s.label, s.place?.name].filter(Boolean).join(' · ') || 'Stop';
const dateLabel = (date?: string | null) =>
  date
    ? new Date(date + 'T12:00:00').toLocaleDateString('en-US', {
        weekday: 'short',
        month: 'short',
        day: 'numeric',
      })
    : 'Flexible';
function duration(stop: Stop) {
  const start = minutes(stop.start),
    end = minutes(stop.end);
  return start == null || end == null ? null : end - start + (end < start ? 1440 : 0);
}
function price(stop: Stop) {
  if (stop.place?.kind === 'buy') return null;
  return (
    stop.price_tag?.label ??
    (typeof stop.estimated_party_price_usd === 'number'
      ? 'USD ' + stop.estimated_party_price_usd
      : 'Price unavailable')
  );
}
function mapSearch(query: string) {
  return 'https://www.google.com/maps/search/?api=1&query=' + encodeURIComponent(query);
}

function MealLinks({ stop }: { stop: Stop }) {
  const p = stop.place;
  if (!p || !isDining(stop)) return null;
  const links = new Map<string, string>();
  for (const [label, url] of [
    ['Menu', p.menu],
    ['Reservations', p.booking_url],
    ['Website', p.website],
  ] as const) {
    if (typeof url !== 'string' || !/^https?:\/\//i.test(url.trim())) continue;
    try {
      const parsed = new URL(url);
      if (!parsed.username && !parsed.password && !links.has(parsed.href))
        links.set(parsed.href, label);
    } catch {
      /* Ignore malformed guide URLs. */
    }
  }
  const address = [p.name, p.address, p.city, p.country].filter(Boolean).join(', ');
  if (address) links.set(mapSearch(address), 'Map');
  return (
    <div className="meal-links">
      {[...links].map(([url, label]) => (
        <a
          key={url}
          href={url}
          target="_blank"
          rel="noopener noreferrer"
          aria-label={label + ' for ' + String(p.name)}
        >
          {label} ↗
        </a>
      ))}
    </div>
  );
}

function VisitPrice({ stop }: { stop: Stop }) {
  const label = price(stop);
  if (!label) return null;
  const tag = stop.price_tag;
  const source = tag?.source;
  const basis =
    tag?.basis ??
    (typeof stop.estimated_party_price_usd === 'number' ? 'Party estimate' : 'Not verified');
  return (
    <div className="visit-price">
      <b>{label}</b>
      {source && /^https?:\/\//i.test(source) ? (
        <a href={source} target="_blank" rel="noreferrer">
          {basis} · View source ↗
        </a>
      ) : (
        <small>{basis}</small>
      )}
    </div>
  );
}
export function StopPhoto({ stop, compact = false }: { stop: Stop; compact?: boolean }) {
  const [failed, setFailed] = useState<string[]>([]);
  const src =
    Array.isArray(stop.place?.photos) &&
    stop.place.photos.find(
      (u: unknown) => typeof u === 'string' && /^https?:\/\//i.test(u) && !failed.includes(u),
    );
  const skip = () => setFailed((prev) => [...prev, src]);
  return src ? (
    <img
      key={src}
      src={src}
      referrerPolicy="no-referrer"
      loading="lazy"
      alt={String(stop.place?.name || 'Activity')}
      onError={skip}
      onLoad={(e) => {
        if (e.currentTarget.naturalWidth < 100 || e.currentTarget.naturalHeight < 80) skip();
      }}
    />
  ) : compact ? null : (
    <span className="venue-icon">
      <Icon name={stop.place?.kind === 'event' ? 'calendar' : 'pin'} />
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
  const [draft, setDraft] = useState<ItineraryDay[]>();
  const [zoom, setZoom] = useState(100);
  const [editing, setEditing] = useState<number | null>(null);
  const [mealIndex, setMealIndex] = useState<number>();
  const [travelTimes, setTravelTimes] = useState<Record<string, number | null>>({});
  const [query, setQuery] = useState('');
  const modal = useRef<HTMLDialogElement>(null);
  // A draft owns timing and labels; the server still owns venue evidence.
  const original = match.itinerary ?? [];
  const byId = new Map<unknown, Stop>();
  if (draft) {
    for (const day of original) {
      for (const s of [
        ...(day.stops ?? []),
        ...(day.activity_ideas ?? []),
        ...(day.meal_suggestions ?? []),
        day.arrival_suggestion,
      ]) {
        if (s?.place?.id) byId.set(s.place.id, s);
      }
    }
  }
  function refreshStop(s: Stop): Stop {
    const fresh = s.activity_lookup && byId.get(s.place?.id);
    if (!fresh || fresh.activity_lookup) return s;
    return { ...s, place: fresh.place, price_tag: fresh.price_tag, activity_lookup: null };
  }
  const days =
    draft?.map((d) => ({
      ...d,
      stops: d.stops?.map(refreshStop),
      activity_ideas: d.activity_ideas?.map(refreshStop),
      meal_suggestions: d.meal_suggestions?.map(refreshStop),
      arrival_suggestion: d.arrival_suggestion && refreshStop(d.arrival_suggestion),
    })) ?? original;
  const strip = useRef<HTMLDivElement>(null);
  const guests = match.costs?.routes?.reduce((sum, r) => sum + (r.travelers ?? 0), 0);
  const country = /^[A-Z]{2}$/.test(match.country)
    ? new Intl.DisplayNames(['en'], { type: 'region' }).of(match.country)
    : match.country;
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
  // Keep the actual stop index for edit and chart actions. A meal idea is not
  // part of the route, time or cost until the traveler adds it.
  const rows = [
    ...stops.map((s, i) => ({ s, i, time: minutes(s.start) ?? 1440 })),
    ...mealIdeas.map((s) => ({ s, i: -1, time: minutes(s.start) ?? 1440 })),
    ...mealSearches
      .filter((label) => !stops.some((s) => s.label === label))
      .map((label) => ({
        s: { label } as Stop,
        i: -2,
        time: label === 'Breakfast' ? 480 : label === 'Lunch' ? 780 : 1140,
      })),
  ].sort((a, b) => a.time - b.time);
  const candidates = (match.itinerary ?? [])
    .flatMap((d) => d.stops ?? [])
    .filter((s) => stopName(s).toLowerCase().includes(query.toLowerCase()));
  const events = stops.filter((s) => s.place?.kind === 'event').length;
  const total = stops.reduce((sum, s) => sum + (duration(s) ?? 0), 0);
  const chargeable = stops.filter((s) => s.place?.kind !== 'buy');
  const allPriced =
    chargeable.length > 0 &&
    chargeable.every((s) => typeof s.estimated_party_price_usd === 'number');
  const cost = allPriced
    ? 'USD ' +
      chargeable.reduce((sum, s) => sum + Number(s.estimated_party_price_usd), 0).toFixed(2)
    : chargeable.length
      ? 'Incomplete'
      : '—';
  function change(next: Stop[]) {
    setDraft(
      days.map((d, i) =>
        i === active
          ? {
              ...d,
              stops: next.sort((a, b) => (minutes(a.start) ?? 1440) - (minutes(b.start) ?? 1440)),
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
                const { place, start, end } = s;
                const travelKey = JSON.stringify([day, place?.id ?? place?.name ?? s.label, i]);
                const previous = optional
                  ? stops.findLast((v) => (minutes(v.start) ?? 1440) < (minutes(start) ?? 0))
                  : stops[i - 1];
                const next = optional
                  ? stops.find((v) => (minutes(v.start) ?? 1440) >= (minutes(start) ?? 0))
                  : stops[i + 1];
                return (
                  <div
                    key={active + '-' + i + '-' + stopName(s)}
                    className={
                      'slot' + (optional ? ' meal-idea' : '') + (isDining(s) ? ' dining-stop' : '')
                    }
                  >
                    <div className="rail">
                      <time>{String(start ?? 'Flexible')}</time>
                    </div>
                    <div className="stop">
                      {optional ? (
                        <div>
                          <StopPhoto stop={s} />
                        </div>
                      ) : (
                        <button aria-label={'View ' + stopName(s)} onClick={() => focusStop(i)}>
                          <StopPhoto stop={s} />
                        </button>
                      )}
                      <div className="body">
                        <div className="row">
                          <span className="tag">
                            {optional
                              ? 'MEAL IDEA'
                              : isDining(s)
                                ? 'FOOD & DINING'
                                : place?.kind === 'event'
                                  ? 'EVENT'
                                  : 'ACTIVITY'}{' '}
                            {duration(s) != null ? ' · ' + duration(s) + ' min' : ''}
                          </span>
                          {!optional && <button onClick={() => edit(i)}>Edit</button>}
                        </div>
                        <h4>{stopName(s)}</h4>
                        <div className="trail">
                          {[
                            place?.address,
                            end ? 'Until ' + String(end) : '',
                            isDining(s) && s.hours_status === 'confirm_with_venue'
                              ? 'Confirm hours'
                              : '',
                          ]
                            .filter(Boolean)
                            .join(' · ')}
                        </div>
                        <MealLinks stop={s} />
                        <div className="row">
                          <VisitPrice stop={s} />
                          {optional ? (
                            <button className="pill" onClick={() => change([...stops, s])}>
                              Add {s.label?.toLowerCase()}
                            </button>
                          ) : (
                            <button className="pill" onClick={() => focusStop(i)}>
                              View details
                            </button>
                          )}
                        </div>
                      </div>
                      <StopDetails
                        stop={s}
                        guests={guests}
                        area={[match.destination, country].filter(Boolean).join(', ')}
                        schedule={{
                          date: 'Day ' + day + ' · ' + dateLabel(date),
                          previous,
                          next,
                          origin:
                            typeof s.from_name === 'string'
                              ? s.from_name
                              : s.from_id === match.id
                                ? match.accommodation?.name
                                : undefined,
                          travel: travelTimes[travelKey],
                          onTravel: (value) =>
                            setTravelTimes((current) => ({ ...current, [travelKey]: value })),
                          editTime: () => edit(i, optional ? s : undefined),
                        }}
                      />
                    </div>
                  </div>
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
              <form
                key={editingMeal ? stopName(editingMeal) : editing}
                onSubmit={(e) => {
                  e.preventDefault();
                  const data = new FormData(e.currentTarget);
                  const updated: Stop = {
                    ...target,
                    label: String(data.get('label')),
                    start: String(data.get('start')),
                    end: String(data.get('end')),
                  };
                  if (updated.end !== target?.end) delete updated.leave;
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
              >
                <label className="field">
                  Label
                  <input
                    name="label"
                    required
                    defaultValue={target?.label ?? String(target?.place?.name ?? '')}
                  />
                </label>
                <label className="field">
                  Start
                  <input
                    type="time"
                    required
                    name="start"
                    defaultValue={String(target?.start ?? '')}
                  />
                </label>
                <label className="field">
                  End
                  <input type="time" required name="end" defaultValue={String(target?.end ?? '')} />
                </label>
                <button className="cta wide">Save stop</button>
                {target && !editingMeal && (
                  <button
                    type="button"
                    className="link"
                    onClick={() => change(stops.filter((_, i) => i !== editing))}
                  >
                    Remove stop
                  </button>
                )}
              </form>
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

export function Zoom({ zoom, setZoom }: { zoom: number; setZoom: (z: number) => void }) {
  return (
    <div className="xzoom">
      <button disabled={zoom <= 100} onClick={() => setZoom(zoom - 25)}>
        −
      </button>
      <button onClick={() => setZoom(100)}>{zoom}%</button>
      <button disabled={zoom >= 250} onClick={() => setZoom(zoom + 25)}>
        +
      </button>
    </div>
  );
}
