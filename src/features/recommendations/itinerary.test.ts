import { expect, it } from 'vitest';
import { dayPlan, dayTotals, dayVisits, refreshDraft, timelineRows } from './itinerary';
import type { ItineraryDay } from './types';

it('refreshes venue evidence without overwriting traveler edits in any visit group', () => {
  const visit = {
    place: { id: 'cafe' },
    activity_lookup: 'lookup',
    label: 'My label',
    start: '08:00',
  };
  const draft: ItineraryDay[] = [
    {
      day: 1,
      stops: [visit],
      activity_ideas: [visit],
      meal_suggestions: [visit],
      arrival_suggestion: visit,
    },
  ];
  const fresh = { place: { id: 'cafe', photos: ['photo'] }, label: 'Server label', start: '09:00' };
  const [day] = refreshDraft([{ day: 1, stops: [fresh] }], draft);
  expect(dayVisits(day)).toHaveLength(4);
  for (const updated of dayVisits(day))
    expect(updated).toEqual({ ...visit, place: fresh.place, activity_lookup: null });
  expect(visit.activity_lookup).toBe('lookup');
});

it('keeps unscheduled meals out of overnight time and cost totals', () => {
  const stop = { start: '23:45', end: '00:30', estimated_party_price_usd: 15 };
  const meal = { label: 'Dinner', start: '19:00', estimated_party_price_usd: 40 };
  const plan = dayPlan({
    day: 1,
    stops: [stop],
    meal_suggestions: [meal],
    arrival_suggestion: stop,
  });
  expect(plan.count).toBe(2);
  expect(timelineRows(plan.stops, plan.mealIdeas, []).map((row) => row.i)).toEqual([-1, 0]);
  expect(dayTotals(plan.stops)).toMatchObject({ total: 45, cost: 'USD 15.00' });
});
