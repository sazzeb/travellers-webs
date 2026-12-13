import { verifiedSession } from '@/features/auth/platform-session';
export async function GET() {
  return new Response(null, { status: await verifiedSession() ? 204 : 401, headers: { 'Cache-Control': 'no-store' } });
}
