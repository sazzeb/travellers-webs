import { activityCount, isDining, type Visit, type ItineraryDay } from './types';

// Include optional ideas in metadata refreshes, never in scheduled totals.
export function dayVisits(day: ItineraryDay) {
  return [
    ...(day.stops ?? []),
    ...(day.activity_ideas ?? []),
    ...(day.meal_suggestions ?? []),
    ...(day.arrival_suggestion ? [day.arrival_suggestion] : []),
  ];
}

export function mapVisits(days: ItineraryDay[], transform: (stop: Visit) => Visit): ItineraryDay[] {
  return days.map((day) => ({
    ...day,
    stops: day.stops?.map(transform),
    activity_ideas: day.activity_ideas?.map(transform),
    meal_suggestions: day.meal_suggestions?.map(transform),
    arrival_suggestion: day.arrival_suggestion && transform(day.arrival_suggestion),
  }));
}

export function refreshDraft(original: ItineraryDay[], draft?: ItineraryDay[]) {
  if (!draft) return original;
  const byId = new Map<unknown, Visit>();
  for (const day of original) {
    for (const visit of dayVisits(day)) if (visit?.place?.id) byId.set(visit.place.id, visit);
  }
  return mapVisits(draft, (visit) => {
    const fresh = visit.activity_lookup && byId.get(visit.place?.id);
    if (!fresh || fresh.activity_lookup) return visit;
    return { ...visit, place: fresh.place, price_tag: fresh.price_tag, activity_lookup: null };
  });
}

export function minutes(value: unknown) {
  const parts = typeof value === 'string' && /^(\d{1,2}):(\d{2})/.exec(value);
  return parts ? Number(parts[1]) * 60 + Number(parts[2]) : null;
}

// Use the same visible recommendations for the day strip and the timeline.
// A nearby-search link is not a recommendation; added ideas count only once.
export function dayPlan(day: ItineraryDay) {
  const { stops = [], activity_ideas: ideas = [], arrival_suggestion: arrival } = day;
  const scheduled = (idea: Visit) =>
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

export const stopName = (s: Visit) =>
  [s.label, s.place?.name].filter(Boolean).join(' · ') || 'Stop';
export const dateLabel = (date?: string | null) =>
  date
    ? new Date(date + 'T12:00:00').toLocaleDateString('en-US', {
        weekday: 'short',
        month: 'short',
        day: 'numeric',
      })
    : 'Flexible';

export function duration(stop: Visit) {
  const start = minutes(stop.start),
    end = minutes(stop.end);
  return start == null || end == null ? null : end - start + (end < start ? 1440 : 0);
}

export function timelineRows(stops: Visit[], mealIdeas: Visit[], mealSearches: string[]) {
  // Keep the actual stop index for edit and chart actions. A meal idea is not
  // part of the route, time or cost until the traveler adds it.
  const rows = [
    ...stops.map((s, i) => ({ s, i, time: minutes(s.start) ?? 1440 })),
    ...mealIdeas.map((s) => ({ s, i: -1, time: minutes(s.start) ?? 1440 })),
    ...mealSearches
      .filter((label) => !stops.some((s) => s.label === label))
      .map((label) => ({
        s: { label } as Visit,
        i: -2,
        time: label === 'Breakfast' ? 480 : label === 'Lunch' ? 780 : 1140,
      })),
  ].sort((a, b) => a.time - b.time);
  return rows;
}

export function dayTotals(stops: Visit[]) {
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
  return { events, total, cost };
}
