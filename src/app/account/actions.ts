'use server';

import { redirect } from 'next/navigation';
import { revalidatePath } from 'next/cache';
import { accountRequest, verifiedSession } from '@/features/auth/platform-session';

export async function updateName(_: string, data: FormData) {
  const token = await verifiedSession(String(data.get('owner') ?? ''));
  if (!token) redirect('/auth');
  const name = String(data.get('name') ?? '').trim();
  if (!name || name.length > 100) return 'Enter a display name of up to 100 characters.';
  let response;
  try {
    response = await accountRequest('me', {
      method: 'PATCH',
      headers: { Authorization: 'Bearer ' + token, 'Content-Type': 'application/json' },
      body: JSON.stringify({ display_name: name }),
    });
  } catch {
    return 'Account service unavailable. Please try again.';
  }
  if (response.status === 401) redirect('/auth');
  if (!response.ok) return 'Could not update your name. Check your session and try again.';
  revalidatePath('/', 'layout');
  return 'Name updated.';
}
