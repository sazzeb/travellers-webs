import { currencyFormatter } from '@/lib/currency';
import { type Recommendation, type PublishedRoom } from './types';

export function roomCards(hotel: NonNullable<Recommendation['accommodation']>): PublishedRoom[] {
  const cards = hotel.details?.room_options ?? hotel.details?.official_site?.rooms ?? [];
  const names = new Set(cards.map((r) => r.name.trim().toLowerCase()));
  const extra = (hotel.room_types ?? []).filter((name) => !names.has(name.trim().toLowerCase()));
  const source =
    [
      hotel.quote ? undefined : hotel.booking_url,
      hotel.details?.website_status === 'unverified_property' ? undefined : hotel.website,
    ].find((url) => url && /^https?:\/\//i.test(url)) || '#stayQuote';
  return [...cards, ...extra.map((name) => ({ name, source }))];
}

export function roomPrice({ rate, rate_url }: PublishedRoom) {
  if (!rate && rate_url) return 'Check rate for dates';
  if (!rate) return 'Check rate';
  const amount = currencyFormatter(rate.currency, 2).format(rate.amount);
  return (rate.from_price ? 'From ' : '') + amount + (rate.per_night ? ' / night' : '');
}

export function RoomRateLink({
  room,
  className,
  close,
}: {
  room: PublishedRoom;
  className?: string;
  close?: () => void;
}) {
  const href = room.rate_url || room.link || room.source;
  const local = href === '#stayQuote';
  return (
    <a
      className={className}
      href={href}
      target={local ? undefined : '_blank'}
      rel="noreferrer"
      onClick={local ? close : undefined}
    >
      {roomPrice(room)} {local ? '↓' : '↗'}
    </a>
  );
}
