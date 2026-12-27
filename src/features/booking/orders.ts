import { destinationZone, visits } from '../account/active-events';
import { readTrips, savedTrip, setTripSaved } from '../account/saved-trips';
import { readPending, writeArchive } from '../account/trip-archive';
import { stopName } from '../recommendations/itinerary';
import { travelerCount } from '../recommendations/trip-summary';
import {
  isDining,
  type Recommendation,
  type Visit,
  type PublishedRoom,
} from '../recommendations/types';
import type { TripResult } from '../recommendations/search-result';

export type BookingItem = {
  kind: 'stay' | 'activity' | 'event' | 'dining';
  name: string;
  day: string;
  start?: string | null;
  until?: string | null;
  guests: number;
  rooms?: number | null;
  room?: string | null;
  place: string;
  cents: number | null;
};
type Mode = 'off' | 'test' | 'live';
export type BookingOrder = {
  kind: 'fund' | 'card' | 'booking' | 'esim';
  id: string;
  trip?: string;
  status:
    | 'quoted'
    | 'checkout'
    | 'processing'
    | 'confirmed'
    | 'cancelled'
    | 'refund_pending'
    | 'refunded'
    | 'failed';
  amount: number;
  reversed_cents?: number;
  created: string;
  expires: string;
  items: BookingItem[];
  reference?: string;
  method?: string;
  url?: string;
};
export type BookingHistory = {
  mode: Mode;
  balance: number;
  funded: number;
  reserved: number;
  allocated?: number;
  orders: BookingOrder[];
};
export type BookingQuote = BookingOrder & Pick<BookingHistory, 'mode' | 'balance'>;
export const inHoldingCart = (order: BookingOrder) =>
  order.kind === 'fund' && ['quoted', 'checkout', 'processing'].includes(order.status);
export const formatUsd = (cents: number) =>
  new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD' }).format(cents / 100);
export const bookingItemId = (i: BookingItem) =>
  JSON.stringify([i.kind, i.place, i.day, i.start, i.until]);

export async function bookings<T = BookingHistory>(path = '', data?: unknown): Promise<T> {
  const res = await fetch('/api/platform/api/v1/trips/bookings' + path, {
    cache: 'no-store',
    method: data ? 'POST' : 'GET',
    ...(data
      ? { headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(data) }
      : {}),
  });
  if (!res.ok) {
    if (res.status === 401) throw new Error('Sign in to continue.');
    if (res.status === 409)
      throw new Error(
        'Check availability, your wallet balance and any pending bookings before trying again.',
      );
    if (res.status === 422) throw new Error('Check the dates, selections and amount.');
    throw new Error('Could not verify checkout. Check your orders before trying again.');
  }
  return res.json();
}

const cents = (n: unknown) =>
  typeof n === 'number' && Number.isFinite(n) ? Math.round(n * 100) : 0;

export function createVisitItem(stop: Visit, day: string, guests: number): BookingItem | undefined {
  const p = stop.place;
  if (!p?.id || p.kind === 'buy') return;
  const total =
    stop.estimated_party_price_usd ??
    (typeof p.visit_price_per_person_usd === 'number'
      ? p.visit_price_per_person_usd * guests
      : undefined);
  if (total === 0 || /^free\b/i.test(stop.price_tag?.label ?? '')) return;
  // Only unambiguous USD values can supply a sandbox total. Never guess a range or currency.
  const tag = stop.price_tag;
  const label =
    tag && tag.basis !== 'Not verified' && tag.basis !== 'Menu example' ? tag.label.trim() : '';
  const price =
    /^(?:USD\s*|US\$)(\d+(?:\.\d{1,2})?)$/i.exec(label) ??
    (p.country === 'US' ? /^\$(\d+(?:\.\d{1,2})?)$/.exec(label) : null);
  const amount = cents(total ?? (price ? Number(price[1]) * guests : 0));
  if (amount <= 0 && (total != null || price || !/[1-9]/.test(label))) return;
  return {
    kind: p.kind === 'event' ? 'event' : isDining(stop) ? 'dining' : 'activity',
    name: stopName(stop),
    day,
    start: typeof stop.start === 'string' ? stop.start : undefined,
    guests,
    place: String(p.id),
    cents: amount || null,
  };
}

export function getBookableItems(stay: Recommendation, now = new Date(), room?: PublishedRoom) {
  const days = stay.itinerary ?? [];
  const start = days[0]?.date,
    end = days.findLast((d) => d.date)?.date;
  const guests = travelerCount(stay) || 1;
  const timeZone = destinationZone(stay);
  const today = new Intl.DateTimeFormat('sv-SE', { timeZone }).format(now);
  const clock = new Intl.DateTimeFormat('en-GB', {
    timeZone,
    hour: '2-digit',
    minute: '2-digit',
    hourCycle: 'h23',
  }).format(now);
  const items = new Map<string, BookingItem>();
  const quote = stay.accommodation?.quote;
  const units = stay.costs?.rooms || 1;
  const roomRate = room?.rate;
  const nights = start && end ? (Date.parse(end) - Date.parse(start)) / 86400000 : 0;
  const rate =
    quote && stay.fit?.lodging_quote_matched && Date.parse(quote.expires_at) > now.getTime()
      ? quote.total_usd_including_fees
      : !quote && roomRate
        ? roomRate.currency === 'USD' && roomRate.per_night && !roomRate.from_price
          ? roomRate.amount * nights * units
          : undefined
        : !quote &&
            stay.lodging_price_basis === 'published guide estimate' &&
            stay.costs?.currency === 'USD'
          ? stay.costs.lodging
          : undefined;
  const pricedRoom = !quote && roomRate && roomRate.amount > 0;
  if (
    start &&
    end &&
    end > start &&
    start >= today &&
    stay.accommodation &&
    (cents(rate) > 0 || pricedRoom)
  ) {
    const item: BookingItem = {
      kind: 'stay',
      place: stay.id,
      name: stay.accommodation.name,
      day: start,
      until: end,
      guests,
      rooms: units,
      room: pricedRoom ? room?.name : undefined,
      cents: cents(rate) || null,
    };
    items.set(bookingItemId(item), item);
  }
  for (const day of days) {
    if (!day.date || day.date < today) continue;
    for (const { stop } of visits(day)) {
      const item = createVisitItem(stop, day.date, guests);
      if (
        !item ||
        (day.date === today && item.start && item.start.length === 5 && item.start <= clock)
      )
        continue;
      items.set(bookingItemId(item), item);
    }
  }
  return [...items.values()];
}

const prefix = (user: string) => 'travelwise:pending-booking:' + encodeURIComponent(user) + ':';

export async function stageBooking(user: string, order: BookingOrder, result: TripResult) {
  await writeArchive(user, 'pending', order.id, result);
  localStorage.setItem(prefix(user) + order.id, String(Date.now()));
}

export async function syncSaved(user: string, orders: BookingOrder[]) {
  const marker = prefix(user);
  for (const key of Object.keys(localStorage).filter((key) => key.startsWith(marker))) {
    const id = key.slice(marker.length);
    const order = orders.find((o) => o.id === id);
    if (order?.status === 'confirmed' && order.kind === 'booking') {
      if (!readTrips(user).some((t) => t.id === order.trip)) {
        const details = await readPending(user, id);
        const stay = details?.recommendations[0] ?? details?.alternatives?.[0];
        if (!stay || stay.id !== order.trip)
          throw new Error(
            'Booking confirmed. Could not restore the recommendation on this device.',
          );
        setTripSaved(user, savedTrip(stay), true, details);
      }
    } else if (
      order
        ? !['cancelled', 'refunded', 'failed'].includes(order.status)
        : Date.now() - Number(localStorage.getItem(key)) < 86400000
    )
      continue;
    await writeArchive(user, 'pending', id);
    localStorage.removeItem(key);
  }
}

export function pendingBookings(user: string) {
  try {
    return Object.keys(localStorage).some((k) => k.startsWith(prefix(user)));
  } catch {
    return false;
  }
}
