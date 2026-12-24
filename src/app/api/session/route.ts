import { verifiedAccount } from '@/features/auth/platform-session';

export async function GET(request: Request) {
  const account = await verifiedAccount(new URL(request.url).searchParams.get('passive') === '1');
  const headers = new Headers({ 'Cache-Control': 'private, no-store' });
  if (account) headers.set('X-Session-Scope', account.scope);
  return new Response(null, { status: account ? 204 : 401, headers });
}
