import { destinationZone, visits } from './active-events';
import { stopName } from '../recommendations/itinerary';
import type { Recommendation } from '../recommendations/types';
import { text } from '../recommendations/venue-links';

type Channels = { email: boolean; sms: boolean };
export type ReminderStatus = {
  available: Channels;
  last4: string | null;
  trips: (Channels & { trip_id: string; title: string; next_at: string })[];
};

export async function reminders<T = ReminderStatus>(path = '', body?: unknown): Promise<T> {
  const response = await fetch('/api/platform/api/v1/trips/reminders' + path, {
    method: body ? 'POST' : 'GET',
    cache: 'no-store',
    ...(body
      ? { headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) }
      : {}),
  });
  if (!response.ok) {
    if (response.status === 429) throw new Error('Too many attempts. Try again in 10 minutes.');
    if (path === '/verify' && response.status === 400)
      throw new Error('Invalid or expired verification code.');
    if (response.status === 422)
      throw new Error(
        path === '/phone'
          ? 'Enter an international phone number with its country code.'
          : 'Check the trip dates and times. At least one reminder must still be in the future.',
      );
    if (response.status === 409)
      throw new Error('Check the available channels and verify your phone for SMS.');
    throw new Error('Could not reach activity reminders. Please try again.');
  }
  return response.json();
}

const clean = (s: string) => s.replace(/\s+/g, ' ').trim().slice(0, 220);

export function reminderPlan(stay: Recommendation, channels: Channels) {
  const zone = destinationZone(stay);
  if (!zone)
    throw new Error(
      'This stay has no destination time zone. Save a new recommendation with location details.',
    );
  const events = (stay.itinerary ?? []).flatMap((day) =>
    day.date
      ? visits(day).map(({ stop, tag }) => {
          const place = stop.place;
          const address = [
            text(place?.address),
            text(place?.city) || stay.destination,
            stay.country,
          ]
            .filter(Boolean)
            .join(', ');
          const name = stopName(stop);
          return {
            day: day.date,
            start: text(stop.start) || null,
            end: text(stop.end) || null,
            name: clean(tag === 'Scheduled' ? name : tag + ': ' + name),
            address: clean(
              place?.address ? address : [text(place?.name) || name, address].join(', '),
            ),
            lat: typeof place?.lat === 'number' ? place.lat : undefined,
            lon: typeof place?.lon === 'number' ? place.lon : undefined,
          };
        })
      : [],
  );
  if (!events.length) throw new Error('Choose a trip with dated activities first.');
  return {
    trip_id: stay.id,
    title: clean([stay.destination, stay.accommodation?.name].filter(Boolean).join(' · ')),
    zone,
    events,
    ...channels,
  };
}

const marker = (user: string, trip: string) =>
  'travelwise:reminder:' + encodeURIComponent(user) + ':' + trip;

export function rememberSchedule(user: string, trip: string, enabled: boolean) {
  try {
    if (enabled) localStorage.setItem(marker(user, trip), '1');
    else localStorage.removeItem(marker(user, trip));
  } catch {
    /* The account schedule is still available on the server. */
  }
}

export async function cancelOnRemoval(user: string, trip: string) {
  if (user === 'guest') return;
  try {
    await reminders('/cancel', { trip_id: trip });
    rememberSchedule(user, trip, false);
  } catch {
    if (localStorage.getItem(marker(user, trip)))
      window.alert(
        'Your reminders may still be active. Cancel them in Notifications when you are online.',
      );
  }
}
