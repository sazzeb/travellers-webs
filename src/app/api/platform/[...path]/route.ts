import { verifiedSession } from '@/features/auth/platform-session';

// Only expose explicitly configured method/path pairs from the platform API.
async function forward(request: Request, context: { params: Promise<{ path: string[] }> }) {
  const { path } = await context.params;
  const pathname = '/' + path.join('/');
  const routes = (process.env.PLATFORM_API_ROUTES ?? 'GET /api/v1/destinations,GET /api/v1/trips/search/options,POST /api/v1/trips/search').split(',').map(route => route.trim());
  const failure = (status: number, error: string) =>
    Response.json({ error }, { status, headers: { 'Cache-Control': 'no-store' } });

  if (!path.every(segment => /^[a-zA-Z0-9_-]+$/.test(segment)) ||
      !routes.includes(request.method + ' ' + pathname)) {
    return failure(404, 'Unknown endpoint');
  }
  const production = process.env.NODE_ENV === 'production';
  const base = process.env.PLATFORM_API_URL || (!production && 'http://127.0.0.1:8000');
  if (!base) return failure(503, 'Platform is not configured');

  const timeout = AbortSignal.timeout(12000);
  try {
    if (!['GET', 'HEAD'].includes(request.method) && request.headers.get('origin') !== new URL(request.url).origin)
      return failure(403, 'Invalid origin');
    const token = await verifiedSession();
    if (!token) return failure(401, 'Sign in to continue');
    const target = new URL(base);
    if (!(production ? ['https:'] : ['http:', 'https:']).includes(target.protocol) ||
        target.username || target.password || target.search || target.hash) {
      return failure(503, 'Platform is not configured');
    }
    target.pathname = target.pathname.replace(/\/$/, '') + pathname;
    target.search = new URL(request.url).search;
    const headers = new Headers({ Accept: 'application/json' });
    headers.set('Authorization', 'Bearer ' + token);
    for (const name of ['content-type', 'idempotency-key']) {
      const value = request.headers.get(name);
      if (value) headers.set(name, value);
    }
    const response = await fetch(target, {
      method: request.method, headers, cache: 'no-store', redirect: 'manual',
      body: request.method === 'GET' ? undefined : await request.arrayBuffer(),
      signal: AbortSignal.any([request.signal, timeout]),
    });
    if (!response.ok) {
      return failure(response.status >= 400 && response.status < 500 ? response.status : 502, 'Platform request failed');
    }
    if (response.status === 204 || response.status === 205) return new Response(null, { status: response.status });
    return Response.json(await response.json(), { status: response.status, headers: { 'Cache-Control': 'no-store' } });
  } catch {
    return failure(timeout.aborted ? 504 : 502, 'Platform is unavailable');
  }
}

export { forward as GET, forward as POST, forward as PUT, forward as PATCH, forward as DELETE };
