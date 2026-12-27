import { describe, expect, it } from 'vitest';
import { isPlatformRouteAllowed, platformTimeoutMs } from './platform-policy';

describe('platform forwarding policy', () => {
  const search = '/api/v1/trips/search';
  const bookings = '/api/v1/trips/bookings';

  it('allows only exact method and path pairs, never the payment webhook', () => {
    expect(isPlatformRouteAllowed('POST', search, undefined)).toBe(true);
    expect(isPlatformRouteAllowed('GET', search, undefined)).toBe(false);
    expect(isPlatformRouteAllowed('POST', bookings + '/checkout', undefined)).toBe(true);
    expect(isPlatformRouteAllowed('POST', bookings + '/webhook', undefined)).toBe(false);
  });

  it('uses an explicit list instead of adding it to the defaults', () => {
    const routes = 'GET /custom, POST ' + search + ' ';
    expect(isPlatformRouteAllowed('POST', search, routes)).toBe(true);
    expect(isPlatformRouteAllowed('GET', '/custom', routes)).toBe(true);
    expect(isPlatformRouteAllowed('GET', bookings, routes)).toBe(false);
  });

  it('preserves the empty configuration behavior for account services', () => {
    expect(isPlatformRouteAllowed('POST', search, '')).toBe(false);
    expect(isPlatformRouteAllowed('GET', bookings, '')).toBe(true);
  });

  it('keeps slow provider operations separate from short account lookups', () => {
    expect(platformTimeoutMs(search, true)).toBe(60_000);
    expect(platformTimeoutMs(search + '/nearby/replace', false)).toBe(60_000);
    expect(platformTimeoutMs(bookings + '/checkout', false)).toBe(60_000);
    expect(platformTimeoutMs(bookings, false)).toBe(12_000);
  });
});
