import { platformBaseUrl, platformTarget } from '@/lib/platform-url';

export async function weeklyFeed(
  request: Request,
  feed: 'weekly-stays' | 'weekly-events' | 'weekly-interests',
) {
  const photo = new URL(request.url).searchParams.get('photo');
  if (photo !== null && !/^[a-f0-9]{64}$/.test(photo)) return new Response(null, { status: 400 });
  const base = platformBaseUrl();
  const target = base && platformTarget(base, '/api/v1/' + feed + (photo ? '/' + photo : ''));
  if (!target) return new Response(null, { status: 503 });
  const type = photo ? 'image/webp' : 'application/json';
  try {
    const response = await fetch(target, {
      cache: 'no-store',
      redirect: 'error',
      headers: { Accept: type },
      signal: AbortSignal.any([request.signal, AbortSignal.timeout(10000)]),
    });
    if (!photo && response.status === 202)
      return new Response(null, {
        status: 202,
        headers: { 'Retry-After': response.headers.get('retry-after') ?? '5' },
      });
    if (response.status !== 200 || response.headers.get('content-type')?.split(';')[0] !== type)
      return new Response(null, { status: response.status === 404 ? 404 : 502 });
    return new Response(response.body, {
      headers: {
        'Content-Type': type,
        'Cache-Control': 'no-store',
      },
    });
  } catch {
    return new Response(null, { status: 502 });
  }
}
