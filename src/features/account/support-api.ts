import { topics } from './help-guides';

export const supportTopics = { ...topics, other: 'Something else' };

export type SupportTicket = {
  id: string;
  topic: keyof typeof supportTopics;
  subject: string;
  status: 'open' | 'answered' | 'resolved';
  updated_at: string;
  messages: { id: string; author: 'traveler' | 'support'; sent_at: string; body: string }[];
};

export type TicketPage = { requests: SupportTicket[]; next: string | null };

const supportEndpoint = '/api/platform/api/v1/trips/support';

class SupportRequestError extends Error {}

export function supportErrorMessage(error: unknown) {
  return error instanceof SupportRequestError
    ? error.message
    : 'Support is unavailable right now. Please try again.';
}

export async function requestSupport<T>(owner: string, path: string, payload?: object): Promise<T> {
  const response = await fetch(supportEndpoint + path, {
    method: payload ? 'POST' : 'GET',
    headers: { 'x-traveler-id': owner, ...(payload && { 'Content-Type': 'application/json' }) },
    cache: 'no-store',
    body: payload && JSON.stringify(payload),
    signal: AbortSignal.timeout(20000),
  });
  if (response.status === 401)
    throw new SupportRequestError('Sign in again with the same account to continue.');
  if (response.status === 409 || response.status === 404)
    throw new SupportRequestError(
      'This request may have changed. Refresh My requests to check its status.',
    );
  if (response.status === 422)
    throw new SupportRequestError('Check the length and content of your message and try again.');
  if (response.status === 429)
    throw new SupportRequestError('Too many requests. Please wait a few minutes and try again.');
  if (!response.ok) throw new SupportRequestError('Could not reach support. Please try again.');
  return response.json();
}
