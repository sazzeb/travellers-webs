'use server';

import { cookies } from 'next/headers';
import { accountRequest, verifiedSession } from '@/features/auth/platform-session';
import { setSession } from '@/features/auth/session-cookie';

type Operation = 'login' | 'register';

async function ceremony(
  operation: Operation,
  proof?: { token: string; credential: PublicKeyCredentialJSON },
) {
  if (operation !== 'login' && operation !== 'register') return null;
  const headers = new Headers({ 'Content-Type': 'application/json' });
  if (operation === 'register') {
    const session = await verifiedSession();
    if (!session) return null;
    headers.set('Authorization', 'Bearer ' + session);
  }
  const response = await accountRequest('passkeys/' + operation + (proof ? '/finish' : '/start'), {
    method: 'POST',
    headers,
    body: proof ? JSON.stringify(proof) : undefined,
  });
  return response.ok ? response.json() : null;
}

export async function beginPasskey(operation: Operation) {
  const result = await ceremony(operation);
  if (!result?.publicKey || typeof result.token !== 'string') return null;
  return { publicKey: result.publicKey, token: result.token as string };
}

export async function finishPasskey(
  operation: Operation,
  token: string,
  credential: PublicKeyCredentialJSON,
) {
  const result = await ceremony(operation, { token, credential });
  if (!result) return false;
  if (operation === 'register') return result.status === 'registered';
  setSession(await cookies(), result);
  return true;
}
