import { accountRequest, verifiedSession } from '@/features/auth/platform-session';

export async function GET(_: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  if (!/^[a-f0-9-]{36}$/.test(id)) return new Response(null, { status: 404 });
  const token = await verifiedSession();
  if (!token) return new Response(null, { status: 401 });
  const photo = await accountRequest('profile/photo/' + id, {
    headers: { Authorization: 'Bearer ' + token },
  });
  if (!photo.ok || photo.headers.get('content-type') !== 'image/jpeg')
    return new Response(null, { status: 404 });
  return new Response(photo.body, {
    headers: {
      'Content-Type': 'image/jpeg',
      'Cache-Control': 'private, no-store',
      'Cross-Origin-Resource-Policy': 'same-origin',
      'X-Content-Type-Options': 'nosniff',
    },
  });
}
