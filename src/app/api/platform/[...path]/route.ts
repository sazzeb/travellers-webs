import { platformBaseUrl, platformTarget } from '@/lib/platform-url';
import { isPlatformRouteAllowed, platformTimeoutMs } from './platform-policy';
import { verifiedSession } from '@/features/auth/platform-session';
import { missingTripBasics } from '@/features/design/trip-requirements';
import { searchValidationMessage } from './search-validation';

// Only expose explicitly configured method/path pairs from the platform API.
async function forward(request: Request, context: { params: Promise<{ path: string[] }> }) {
  const { path } = await context.params;
  const pathname = '/' + path.join('/');
  const suggestions = request.method === 'GET' && pathname === '/api/v1/destinations/suggestions';
  const publicLocations =
    suggestions || (request.method === 'GET' && pathname === '/api/v1/destinations/locations');
  const failure = (status: number, error: string) =>
    Response.json({ error }, { status, headers: { 'Cache-Control': 'no-store' } });

  if (
    !path.every((segment) => /^[a-zA-Z0-9_-]+$/.test(segment)) ||
    (!publicLocations &&
      !isPlatformRouteAllowed(request.method, pathname, process.env.PLATFORM_API_ROUTES))
  ) {
    return failure(404, 'Unknown endpoint');
  }
  const base = platformBaseUrl();
  if (!base) return failure(503, 'Platform is not configured');

  const isTripSearch = request.method === 'POST' && pathname === '/api/v1/trips/search';
  const timeout = AbortSignal.timeout(platformTimeoutMs(pathname, isTripSearch));
  try {
    // Next can normalize a loopback URL to localhost. Compare with the browser's
    // actual Host (including port), without trusting a forwarded host.
    const incoming = new URL(request.url);
    const host = request.headers.get('host') ?? incoming.host;
    if (
      !['GET', 'HEAD'].includes(request.method) &&
      request.headers.get('origin') !== incoming.protocol + '//' + host
    )
      return failure(403, 'Invalid origin');
    const support = pathname.startsWith('/api/v1/trips/support');
    const token = publicLocations
      ? null
      : await verifiedSession(support ? (request.headers.get('x-traveler-id') ?? '') : undefined);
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
    const target = platformTarget(base, pathname);
    if (!target) return failure(503, 'Platform is not configured');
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
      method: request.method,
      headers,
      cache: 'no-store',
      redirect: 'manual',
      body,
      signal: AbortSignal.any([request.signal, timeout]),
    });
    if (!response.ok) {
      if (isTripSearch && response.status === 422)
        return failure(422, await searchValidationMessage(response));
      return failure(
        response.status >= 400 && response.status < 500 ? response.status : 502,
        'Platform request failed',
      );
    }
    if (response.status === 204 || response.status === 205)
      return new Response(null, { status: response.status });
    return Response.json(await response.json(), {
      status: response.status,
      headers: { 'Cache-Control': 'no-store' },
    });
  } catch {
    if (timeout.aborted) return failure(504, 'Platform request timed out');
    return failure(502, 'Platform is unavailable');
  }
}

export { forward as GET, forward as POST, forward as PUT, forward as PATCH, forward as DELETE };
