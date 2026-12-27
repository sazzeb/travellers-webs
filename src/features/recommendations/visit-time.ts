import { text } from './venue-links';
import type { Visit } from './types';

export function parseScheduleMinutes(value: unknown) {
  const m = /^(\d{1,2}):([0-5]\d)(?: \(\+(\d+)d\))?$/.exec(text(value));
  return m ? Number(m[1]) * 60 + Number(m[2]) + Number(m[3] ?? 0) * 1440 : null;
}

export function formatClockTime(t: number) {
  const local = ((t % 1440) + 1440) % 1440;
  const h = Math.floor(local / 60);
  return (
    (h % 12 || 12) +
    ':' +
    String(local % 60).padStart(2, '0') +
    (h < 12 ? ' AM' : ' PM') +
    (t < 0 ? ' · prev day' : t >= 1440 ? ' · next day' : '')
  );
}

export function formatDuration(t: number) {
  return [Math.floor(t / 60) ? Math.floor(t / 60) + 'h' : '', t % 60 || !t ? (t % 60) + 'm' : '']
    .filter(Boolean)
    .join(' ');
}

export function visitTimeRange(stop: Visit) {
  const start = parseScheduleMinutes(stop.start);
  let end = parseScheduleMinutes(stop.end);
  if (start != null && end != null && end < start) end += 1440;
  return { start, end };
}

export function formatScheduleGap(t: number) {
  return !t ? 'No gap' : formatDuration(Math.abs(t)) + (t < 0 ? ' overlap' : ' available');
}
