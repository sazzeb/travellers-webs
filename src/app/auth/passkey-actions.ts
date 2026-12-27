'use server';

import { cookies } from 'next/headers';
import { revalidatePath } from 'next/cache';
import { accountRequest, verifiedSession } from '@/features/auth/platform-session';
import { setSession, verificationKey } from '@/features/auth/session-cookie';

export type Operation = 'register' | 'enable' | 'renew' | 'disable' | 'login';
export type SetupProof =
  { password: string } | { email_code: { challenge_id: string; code: string } };
const expired = 'Your verification expired. Start sign-in again.';

async function request(
  operation: Operation | 'recover' | 'confirmation',
  stage: '' | '/start' | '/finish',
  data: object = {},
) {
  if (
    !['register', 'enable', 'renew', 'disable', 'login', 'recover', 'confirmation'].includes(
      operation,
    )
  )
    throw new Error();
  const headers = new Headers({ 'Content-Type': 'application/json' });
  const login = operation === 'login' || operation === 'recover';
  if (login) {
    const token = (await cookies()).get(verificationKey)?.value;
    if (!token) return { error: expired };
    data = { ...data, token };
  } else {
    const session = await verifiedSession();
    if (!session) return { error: 'Please sign in again.' };
    headers.set('Authorization', 'Bearer ' + session);
  }
  const response = await accountRequest('passkeys/' + operation + stage, {
    method: 'POST',
    headers,
    body: JSON.stringify(data),
  });
  if (response.ok) return response.json();
  if (response.status === 429) return { error: 'Too many attempts. Try again later.' };
  if (operation === 'confirmation')
    return { error: 'Could not send a confirmation code. Check your account and try again.' };
  if (stage === '/start' && (operation === 'register' || operation === 'enable')) {
    if (response.status === 400) return { error: 'Your current password is incorrect. Try again.' };
    if (response.status === 401 || response.status === 422)
      return { error: 'Check your confirmation details or request a new code.' };
  }
  if (response.status === 403 || (!login && response.status === 401))
    return { error: 'Confirmation could not be verified. Please start setup again.' };
  if (operation === 'recover' && response.status === 400)
    return { error: 'Check your recovery code and try again.' };
  if (login && response.status === 401) return { error: expired };
  return { error: 'Could not verify this device. Please try again.' };
}

export async function sendSetupCode() {
  const result = await request('confirmation', '');
  return {
    challenge: result.challenge_id as string | undefined,
    error: result.error as string | undefined,
  };
}

export async function beginPasskey(operation: Operation, proof?: SetupProof) {
  const result = await request(operation, '/start', proof);
  return {
    error: result.error as string | undefined,
    publicKey: result.publicKey,
    token: result.token as string | undefined,
  };
}

export async function finishPasskey(
  operation: Operation,
  token: string | undefined,
  credential: PublicKeyCredentialJSON,
) {
  const result = await request(operation, '/finish', { token, credential });
  if (result.error) return { error: String(result.error) };
  if (operation === 'login') {
    setSession(await cookies(), result);
    return { signedIn: true };
  }
  revalidatePath('/account', 'layout');
  return {
    recovery: result.recovery_code as string | undefined,
    disabled: result.status === 'disabled',
  };
}

export async function recoverDevice(code: string) {
  const result = await request('recover', '', { code });
  if (result.error) return String(result.error);
  setSession(await cookies(), result);
  return '';
}
