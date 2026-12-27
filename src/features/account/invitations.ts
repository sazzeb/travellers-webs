import { useRequestGuard } from './use-request-guard';
import { useCallback, useEffect, useState } from 'react';

export const labels = {
  itinerary: 'View itinerary and shared activities',
  stay: 'View accommodation name',
  saved: 'View shared saved searches',
  balances: 'View group balance',
  suggest: 'Make and view suggestions',
  search: 'Add and view Current searches',
  save: 'Save searches',
  activity: 'Add activities',
  fund: 'Add funds from own wallet',
  manage: 'Manage funds · release reservations',
};
export type Right = keyof typeof labels;
export const rights = Object.keys(labels) as Right[];
export const presets: Record<string, Right[]> = {
  'Trip basics': [],
  Viewer: ['itinerary', 'stay', 'saved'],
  Contributor: ['itinerary', 'stay', 'saved', 'suggest', 'search'],
  Planner: ['itinerary', 'stay', 'saved', 'suggest', 'search', 'save', 'activity'],
  Treasurer: ['balances', 'fund', 'manage'],
  'Full trip access': rights,
};

export function tier(access: Right[]) {
  return (
    Object.keys(presets).find(
      (name) =>
        presets[name].length === access.length && presets[name].every((r) => access.includes(r)),
    ) ?? 'Custom'
  );
}
export type Post = {
  kind: 'save' | 'search' | 'activity' | 'suggest';
  title: string;
  destination?: string;
  day?: string;
  at?: string;
};
export type Invite = {
  id: string;
  space: string;
  contact: string;
  owner: boolean;
  destination: string;
  start?: string;
  end?: string;
  permissions: Right[];
  status: 'pending' | 'accepted' | 'rejected' | 'approved' | 'revoked';
  stay?: string;
  itinerary?: { date: string; stops: { name: string; info: string }[] }[];
  posts?: Post[];
  total?: number;
  funds?: { id: string; amount: number; mine: boolean }[];
};
export type Inbox = { defaults: Right[]; invitations: Invite[]; mode: string };
export const endpoint = '/api/platform/api/v1/trips/invitations';

export async function update(path: 'decision' | 'defaults' | 'contribute', body: unknown) {
  const result = await fetch(endpoint + '/' + path, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
  });
  if (!result.ok)
    throw new Error(
      result.status === 403
        ? 'Your access changed. Refresh invitations.'
        : result.status === 409
          ? 'Check your available wallet balance.'
          : result.status === 422
            ? 'Check your details and trip dates.'
            : result.status === 429
              ? 'Too many requests. Try again later.'
              : 'Could not confirm the update. Refresh before retrying.',
    );
}

export function useInbox() {
  const [inbox, setInbox] = useState<Inbox>();
  const [error, setError] = useState(false);
  const { startRequest, invalidateRequests } = useRequestGuard();
  const refresh = useCallback(async () => {
    const isCurrent = startRequest();
    try {
      const response = await fetch(endpoint, { cache: 'no-store' });
      if (!response.ok) throw new Error();
      const data: Inbox = await response.json();
      if (!Array.isArray(data.invitations) || !Array.isArray(data.defaults)) throw new Error();
      if (isCurrent()) {
        setInbox(data);
        setError(false);
      }
    } catch {
      if (isCurrent()) {
        setInbox(undefined);
        setError(true);
      }
    }
  }, [startRequest]);
  useEffect(() => {
    const initial = window.setTimeout(refresh, 0);
    const poll = window.setInterval(() => {
      if (!document.hidden) void refresh();
    }, 60000);
    window.addEventListener('focus', refresh);
    return () => {
      invalidateRequests();
      window.clearTimeout(initial);
      window.clearInterval(poll);
      window.removeEventListener('focus', refresh);
    };
  }, [refresh, invalidateRequests]);
  return { inbox, error, refresh };
}
export type Sharing = ReturnType<typeof useInbox>;
