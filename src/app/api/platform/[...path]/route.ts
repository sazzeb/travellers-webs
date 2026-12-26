import { verifiedSession } from '@/features/auth/platform-session';
import { missingTripBasics } from '@/features/design/trip-requirements';

// FastAPI validation details can contain the entire submitted trip. Return only
// local, actionable messages, never raw upstream text or the invalid input.
async function searchValidationMessage(response: Response) {
  const body = await response.json().catch(() => null);
  const detail = body?.detail;
  const error = Array.isArray(detail) ? detail[0] : undefined;
  const field = Array.isArray(error?.loc) ? error.loc[2] : undefined;
  const message = typeof detail === 'string' ? detail : String(error?.msg ?? '');
  if (field === 'departure_from' || /Unknown departure|Departure from is required/i.test(message))
    return 'Check Leaving from. Enter a recognized city and region or a three-letter airport code such as DFW.';
  if (field === 'total_budget_usd') return 'Check Budget & currency. Enter a positive total in USD.';
  if (['adults', 'rooms', 'children', 'child_ages'].includes(field) || message.includes('travelers'))
    return 'Check Travel party. Use up to 100 travelers and 1–100 rooms, with child ages from 0 to 17.';
  if (message.includes('HH:MM')) return 'In Activities, enter a single local time for each start field.';
  if (message.includes('Latest start')) return 'In Activities, set Latest start at or after Earliest start.';
  if (message.includes('shopping budget')) return 'In Shopping, select one purchase budget.';
  if (message.includes('trip budget') || message.includes('Currency'))
    return 'Check Budget & currency. Enter the total in USD.';
  if (['countries', 'continents', 'city', 'cities', 'regions'].includes(field) || /country|continent/i.test(message))
    return 'Check Origin & destination and select your destination countries again.';
  if (['start_date', 'end_date', 'days'].includes(field) || /Checkout|days does not agree|\byear\b/.test(message))
    return 'Check Dates & duration. Choose a return date within 60 nights of departure.';
  return 'Check your trip selections and try again.';
}

// Only expose explicitly configured method/path pairs from the platform API.
async function forward(request: Request, context: { params: Promise<{ path: string[] }> }) {
  const { path } = await context.params;
  const pathname = '/' + path.join('/');
  const suggestions = request.method === 'GET' && pathname === '/api/v1/destinations/suggestions';
  const publicLocations = suggestions || (request.method === 'GET' && pathname === '/api/v1/destinations/locations');
  const routes = (process.env.PLATFORM_API_ROUTES ?? 'GET /api/v1/destinations,GET /api/v1/trips/search/options,GET /api/v1/trips/search/locations,POST /api/v1/trips/search,POST /api/v1/trips/search/activities,POST /api/v1/trips/search/rooms,POST /api/v1/trips/search/nearby,POST /api/v1/trips/search/nearby/replace').split(',').map(route => route.trim());
  if (!process.env.PLATFORM_API_ROUTES) routes.push(
    'GET /api/v1/trips/bookings',
    'POST /api/v1/trips/bookings/quote',
    'POST /api/v1/trips/bookings/checkout',
    'POST /api/v1/trips/bookings/refresh',
    'GET /api/v1/trips/reminders',
    'POST /api/v1/trips/reminders',
    'POST /api/v1/trips/reminders/phone',
    'POST /api/v1/trips/reminders/verify',
    'POST /api/v1/trips/reminders/cancel',
  );
  const failure = (status: number, error: string) =>
    Response.json({ error }, { status, headers: { 'Cache-Control': 'no-store' } });

  if (!path.every(segment => /^[a-zA-Z0-9_-]+$/.test(segment)) ||
      (!publicLocations && !routes.includes(request.method + ' ' + pathname))) {
    return failure(404, 'Unknown endpoint');
  }
  const production = process.env.NODE_ENV === 'production';
  const base = process.env.PLATFORM_API_URL || (!production && 'http://127.0.0.1:8000');
  if (!base) return failure(503, 'Platform is not configured');

  // Ranking stays and building multi-day itineraries can exceed the lookup deadline.
  const isTripSearch = request.method === 'POST' && pathname === '/api/v1/trips/search';
  const timeout = AbortSignal.timeout(isTripSearch || pathname.startsWith('/api/v1/trips/search/nearby') || pathname.startsWith('/api/v1/trips/bookings/') ? 60_000 : 12_000);
  try {
    // Next can normalize a loopback URL to localhost. Compare with the browser's
    // actual Host (including port), without trusting a forwarded host.
    const incoming = new URL(request.url);
    const host = request.headers.get('host') ?? incoming.host;
    if (!['GET', 'HEAD'].includes(request.method) && request.headers.get('origin') !== incoming.protocol + '//' + host)
      return failure(403, 'Invalid origin');
    const token = publicLocations ? null : await verifiedSession();
    if (!publicLocations && !token) return failure(401, 'Sign in to continue');
    const body = request.method === 'GET' ? undefined : await request.arrayBuffer();
    if (isTripSearch) {
      let payload;
      try {
        payload = JSON.parse(new TextDecoder().decode(body));
      } catch {
        return failure(400, 'Invalid trip search.');
      }
      const missing = missingTripBasics(payload?.builder ?? {});
      if (missing.length) return failure(422, 'Still needed: ' + missing.join(', ') + '.');
    }
    const target = new URL(base);
    if (!(production ? ['https:'] : ['http:', 'https:']).includes(target.protocol) ||
        target.username || target.password || target.search || target.hash) {
      return failure(503, 'Platform is not configured');
    }
    target.pathname = target.pathname.replace(/\/$/, '') + pathname;
    if (suggestions) {
      const query = incoming.searchParams.get('q')?.trim() ?? '';
      const offset = incoming.searchParams.get('offset') ?? '0';
      if ([...query].length < 2 || query.length > 120 || !/^\d{1,7}$/.test(offset))
        return failure(400, 'Invalid place search');
      target.searchParams.set('q', query);
      target.searchParams.set('offset', offset);
    } else if (publicLocations) {
      const country = incoming.searchParams.get('country') ?? '';
      if (!/^[a-z]{2}$/i.test(country)) return failure(400, 'Invalid country');
      target.searchParams.set('country', country.toUpperCase());
    } else target.search = incoming.search;
    const headers = new Headers({ Accept: 'application/json' });
    if (token) headers.set('Authorization', 'Bearer ' + token);
    for (const name of ['content-type', 'idempotency-key']) {
      const value = request.headers.get(name);
      if (value) headers.set(name, value);
    }
    const response = await fetch(target, {
      method: request.method, headers, cache: 'no-store', redirect: 'manual',
      body,
      signal: AbortSignal.any([request.signal, timeout]),
    });
    if (!response.ok) {
      if (isTripSearch && response.status === 422)
        return failure(422, await searchValidationMessage(response));
      return failure(response.status >= 400 && response.status < 500 ? response.status : 502, 'Platform request failed');
    }
    if (response.status === 204 || response.status === 205) return new Response(null, { status: response.status });
    return Response.json(await response.json(), { status: response.status, headers: { 'Cache-Control': 'no-store' } });
  } catch {
    if (timeout.aborted) return failure(504, 'Platform request timed out');
    return failure(502, 'Platform is unavailable');
  }
}

export { forward as GET, forward as POST, forward as PUT, forward as PATCH, forward as DELETE };
