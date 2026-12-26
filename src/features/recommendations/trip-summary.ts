import type { Recommendation } from './types';

export function travelerCount(trip: Recommendation) {
  return trip.costs?.routes?.reduce((total, route) => total + (route.travelers ?? 0), 0);
}

export function countryName(country: string) {
  return /^[A-Z]{2}$/.test(country)
    ? new Intl.DisplayNames(['en'], { type: 'region' }).of(country)
    : country;
}
