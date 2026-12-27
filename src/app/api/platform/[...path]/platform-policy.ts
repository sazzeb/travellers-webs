const searchRoutes = [
  'GET /api/v1/destinations',
  'GET /api/v1/trips/search/options',
  'GET /api/v1/trips/search/locations',
  'POST /api/v1/trips/search',
  'POST /api/v1/trips/search/activities',
  'POST /api/v1/trips/search/rooms',
  'POST /api/v1/trips/search/nearby',
  'POST /api/v1/trips/search/nearby/replace',
];
const serviceRoutes = [
  'GET /api/v1/trips/support',
  'POST /api/v1/trips/support',
  'POST /api/v1/trips/support/reply',
  'POST /api/v1/trips/support/resolve',
  'GET /api/v1/trips/esim',
  'POST /api/v1/trips/esim/plans',
  'POST /api/v1/trips/esim/coverage',
  'POST /api/v1/trips/esim/quote',
  'POST /api/v1/trips/esim/purchase',
  'POST /api/v1/trips/esim/sync',
  'POST /api/v1/trips/esim/service',
  'POST /api/v1/trips/esim/install',
  'POST /api/v1/trips/esim/media',
  'POST /api/v1/trips/invitations',
  'GET /api/v1/trips/invitations',
  'POST /api/v1/trips/invitations/defaults',
  'POST /api/v1/trips/invitations/decision',
  'POST /api/v1/trips/invitations/contribute',
  'GET /api/v1/trips/bookings',
  'POST /api/v1/trips/bookings/quote',
  'POST /api/v1/trips/bookings/checkout',
  'POST /api/v1/trips/bookings/refresh',
  'GET /api/v1/trips/reminders',
  'POST /api/v1/trips/reminders',
  'POST /api/v1/trips/reminders/phone',
  'POST /api/v1/trips/reminders/verify',
  'POST /api/v1/trips/reminders/cancel',
];
const defaultRoutes = new Set([...searchRoutes, ...serviceRoutes]);

export function isPlatformRouteAllowed(
  method: string,
  pathname: string,
  configured: string | undefined,
) {
  const route = method + ' ' + pathname;
  if (configured === undefined) return defaultRoutes.has(route);
  // An explicitly empty search allowlist retains the account services only.
  if (configured === '') return serviceRoutes.includes(route);
  return configured.split(',').some((entry) => entry.trim() === route);
}

// Ranking, carrier calls and payment requests can exceed the normal lookup deadline.
export function platformTimeoutMs(pathname: string, isTripSearch: boolean) {
  return isTripSearch ||
    pathname.startsWith('/api/v1/trips/search/nearby') ||
    pathname.startsWith('/api/v1/trips/esim/') ||
    pathname.startsWith('/api/v1/trips/bookings/')
    ? 60_000
    : 12_000;
}
