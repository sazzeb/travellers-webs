import type { PublishedRoom } from './types';

export type NearbyStay = {
  id: string;
  name: string;
  city: string;
  address?: string;
  description?: string;
  amenities: string[];
  stay_type?: string;
  photos: string[];
  miles: number;
  rating_out_of_five?: number;
  reviews: number;
  published_price?: string;
  published_room?: PublishedRoom | null;
  total: number | null;
  basis: string;
  expires_at?: string;
  source: string;
  attribution: string;
};
export type NearbyResults = {
  radius: number;
  nights: number;
  travelers: number;
  rooms: number;
  start?: string;
  end?: string;
  stays: NearbyStay[];
};

export const miles = (n: number) => n + (n === 1 ? ' mile' : ' miles');
export const quoted = (s: NearbyStay) => s.basis === 'dated supplier quote';
export const expired = (s: NearbyStay) =>
  quoted(s) && !(Date.parse(s.expires_at ?? '') > Date.now());
// Older nearby responses included a numeric trip allowance even without a property rate.
export const propertyTotal = (s: NearbyStay) =>
  (quoted(s) || s.basis === 'published guide estimate') && !expired(s) ? s.total : null;
export const distance = (s: NearbyStay) =>
  s.miles < 0.05 ? '< 0.1 miles' : miles(Number(s.miles.toFixed(1)));

export function stayDate(value?: string) {
  if (!value) return 'Flexible';
  const date = new Date(value.slice(0, 10) + 'T12:00:00Z');
  return Number.isNaN(+date)
    ? value
    : date.toLocaleDateString('en-US', {
        month: 'short',
        day: 'numeric',
        year: 'numeric',
        timeZone: 'UTC',
      });
}
