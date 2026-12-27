import tzLookup from '@photostructure/tz-lookup';
import { dayPlan, minutes } from '../recommendations/itinerary';
import {
  locationOf,
  type ItineraryDay,
  type Recommendation,
  type Visit,
} from '../recommendations/types';

export function destinationZone(stay: Recommendation) {
  const point = locationOf(stay);
  if (!point) return undefined;
  try {
    const zone = tzLookup(point[1], point[0]);
    return new Intl.DateTimeFormat('en', { timeZone: zone }).resolvedOptions().timeZone;
  } catch {
    // Older devices may not have the destination's time zone yet.
    return undefined;
  }
}

export function visits(source: ItineraryDay) {
  const { stops, mealIdeas, suggestion, ideas } = dayPlan(source);
  return [
    ...stops.map((stop, index) => ({ stop, index, tag: 'Scheduled' })),
    ...(suggestion ? [{ stop: suggestion, index: -1, tag: 'Optional · After check-in' }] : []),
    ...mealIdeas.map((stop) => ({ stop, index: -1, tag: 'Meal idea' })),
    ...ideas.map((stop) => ({ stop, index: -1, tag: 'Activity idea' })),
  ].map((event) => ({ ...event, source }));
}

// The planner appends "(+1d)" when a stop starts or ends after midnight.
function tripMinute(value: unknown) {
  const minute = minutes(value);
  if (minute === null) return null;
  const offset = String(value).match(/\(\+(\d+)d\)$/);
  return minute + Number(offset?.[1] ?? 0) * 1440;
}

function endMinute(stop: Visit) {
  const start = tripMinute(stop.start);
  const end = tripMinute(stop.end);
  if (end === null) return 1439;
  return start !== null && end < start ? end + 1440 : end;
}

export function tripTiming(stay: Recommendation) {
  const last = stay.itinerary?.at(-1);
  const lastMinute = Math.max(
    1440,
    ...(last ? visits(last).map(({ stop }) => endMinute(stop)) : []),
  );
  return { timeZone: destinationZone(stay), lastMinute };
}

function tripClock(
  now: Date,
  timeZone?: string,
): { date: string; minute: number; timeZone?: string } {
  let calendar: Intl.DateTimeFormat;
  try {
    calendar = new Intl.DateTimeFormat('sv-SE', {
      timeZone,
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
    });
  } catch (error) {
    // Summary-only trips may carry a zone this device doesn't recognize.
    if (timeZone) return tripClock(now);
    throw error;
  }
  // Keep the previous itinerary day at 00:00, but never extend an event's end minute.
  const date = calendar.format(now.getTime() - 60000);
  const clock = new Intl.DateTimeFormat('en-GB', {
    timeZone,
    hour: '2-digit',
    minute: '2-digit',
    hourCycle: 'h23',
  });
  const minute = (minutes(clock.format(now)) ?? 0) + (calendar.format(now) === date ? 0 : 1440);
  return { date, minute, timeZone };
}

export function tripStatus(
  lastDate: string | undefined,
  timing: ReturnType<typeof tripTiming> | undefined,
  now: Date,
) {
  const { date, minute } = tripClock(now, timing?.timeZone);
  if (!lastDate || !Number.isFinite(Date.parse(lastDate))) return { date, ended: false };
  // Count calendar days, not elapsed hours: daylight saving can change a day's length.
  const days = (Date.parse(date) - Date.parse(lastDate)) / 86400000;
  return { date, ended: days * 1440 + minute > (timing?.lastMinute ?? 1440) };
}

export function activeEvents(stay: Recommendation, now: Date, savedZone?: string) {
  const { date, minute, timeZone } = tripClock(now, destinationZone(stay) ?? savedZone);
  const days = stay.itinerary ?? [];
  const first = days[0];
  const day =
    first && (!first.date || first.date > date) ? first : days.find((d) => d.date === date);
  const events = day
    ? visits(day)
        .filter(({ stop }) => day.date !== date || endMinute(stop) >= minute)
        .sort(
          (a, b) => (tripMinute(a.stop.start) ?? Infinity) - (tripMinute(b.stop.start) ?? Infinity),
        )
    : [];
  // An overnight visit can still be under way after the next day has loaded.
  const previous = days.find((d) => d.date && Date.parse(date) - Date.parse(d.date) === 86400000);
  if (previous)
    events.unshift(
      ...visits(previous)
        .filter(({ stop }) => endMinute(stop) >= minute + 1440)
        .map((event) => ({ ...event, index: -1 })),
    );
  const lastDate = days.at(-1)?.date;
  return { day, events, date, timeZone, finished: !!lastDate && lastDate < date && !events.length };
}
