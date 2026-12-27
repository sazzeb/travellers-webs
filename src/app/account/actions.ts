'use server';

import { redirect } from 'next/navigation';
import { revalidatePath } from 'next/cache';
import { accountRequest, verifiedSession } from '@/features/auth/platform-session';

type Result = { error?: string; success?: string; phone?: string };

async function submit(
  data: FormData,
  path: string,
  body: object,
  success: string,
  errors: Record<number, string>,
): Promise<Result> {
  const token = await verifiedSession(String(data.get('owner') ?? ''));
  if (!token) redirect('/auth');
  let response;
  try {
    response = await accountRequest(path, {
      method: path === 'profile' || path === 'profile/theme' ? 'PATCH' : 'POST',
      headers: { Authorization: 'Bearer ' + token, 'Content-Type': 'application/json' },
      body: JSON.stringify(body),
    });
  } catch {
    return { error: 'Account service unavailable. Please try again.' };
  }
  if (response.status === 401) redirect('/auth');
  if (response.status === 403) return { error: 'Sign in again and try within 10 minutes.' };
  if (response.status === 429)
    return { error: 'Too many attempts. Please try again in 10 minutes.' };
  if (!response.ok)
    return { error: errors[response.status] ?? 'Could not save changes. Please try again.' };
  revalidatePath('/', 'layout');
  if (path === 'profile') {
    const saved = await response.json();
    return { success, phone: saved.phone ?? '' };
  }
  return { success };
}

export async function updateTheme(owner: string, dark: boolean): Promise<Result> {
  const data = new FormData();
  data.set('owner', owner);
  return submit(data, 'profile/theme', { dark }, 'Theme saved.', {});
}

export async function updateProfile(_: Result, data: FormData): Promise<Result> {
  const name = String(data.get('name') ?? '').trim();
  if (!name || name.length > 100) return { error: 'Enter a display name of up to 100 characters.' };
  const phone = String(data.get('phone') ?? '').trim();
  return submit(
    data,
    'profile',
    {
      display_name: name,
      phone: phone || null,
      ...(data.has('photo') && { photo: data.get('photo') || null }),
    },
    'Profile saved.',
    {
      400: 'Choose a different profile photo.',
      422: 'Enter a valid international phone number with a country code, or leave it blank.',
    },
  );
}

export async function changePassword(_: Result, data: FormData) {
  const password = String(data.get('password') ?? '');
  if (!password.trim() || password.length < 12 || password.length > 256)
    return { error: 'Use 12 to 256 characters for your new password.' };
  if (password !== data.get('confirmation')) return { error: 'The new passwords do not match.' };
  return submit(
    data,
    'password/change',
    {
      current_password: data.get('current'),
      new_password: password,
    },
    'Password saved. Other sessions have been signed out.',
    {
      400: 'Your current password is incorrect.',
      409: 'Choose a password different from your current one.',
      422: 'Check your password and try again.',
    },
  );
}

export async function disconnectProvider(_: Result, data: FormData) {
  const provider = data.get('provider');
  if (provider !== 'google' && provider !== 'apple') return { error: 'Unknown provider.' };
  const name = provider === 'apple' ? 'Apple' : 'Google';
  return submit(data, 'social/' + provider + '/unlink', {}, name + ' disconnected.', {
    409: 'Set a password or link another sign-in provider before disconnecting ' + name + '.',
  });
}
