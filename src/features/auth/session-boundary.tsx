'use client';

import { useEffect } from 'react';

// The server controls access. This also closes stale tabs, including pages
// restored by Back after a different traveler has signed in.
export function SessionBoundary({ scope }: { scope: string | null }) {
  useEffect(() => {
    const channel =
      typeof BroadcastChannel !== 'undefined' ? new BroadcastChannel('travelwise:auth') : null;
    channel?.postMessage(scope);
    function clearSnapshot() {
      try {
        sessionStorage.removeItem('travelwise:trip-result');
        sessionStorage.removeItem('travelwise:trip-filters');
      } catch {
        /* Storage may be disabled. */
      }
    }
    if (!scope) {
      clearSnapshot();
      channel?.close();
      return;
    }
    let stopped = false;
    let checking = false;
    let lastActivity = Date.now();
    function leave() {
      if (stopped) return;
      stopped = true;
      clearSnapshot();
      document.getElementById('main-content')?.setAttribute('hidden', '');
      location.replace('/auth');
    }
    async function check(active = false) {
      if (checking || stopped || document.hidden) return;
      checking = true;
      try {
        const response = await fetch(active ? '/api/session' : '/api/session?passive=1', {
          cache: 'no-store',
          signal: AbortSignal.timeout(12000),
        });
        if (!response.ok || response.headers.get('X-Session-Scope') !== scope) leave();
      } catch {
        if (!stopped) leave();
      } finally {
        checking = false;
      }
    }
    const recheck = () => void check();
    const activity = () => {
      if (Date.now() - lastActivity < 5 * 60_000) return;
      lastActivity = Date.now();
      void check(true);
    };
    if (channel)
      channel.onmessage = (event) => {
        if (event.data !== scope) recheck();
      };
    document.addEventListener('visibilitychange', recheck);
    window.addEventListener('pageshow', recheck);
    window.addEventListener('pointerdown', activity);
    window.addEventListener('keydown', activity);
    window.addEventListener('travelwise:unauthorized', leave);
    const timer = window.setInterval(recheck, 60_000);
    recheck();
    return () => {
      stopped = true;
      channel?.close();
      window.clearInterval(timer);
      document.removeEventListener('visibilitychange', recheck);
      window.removeEventListener('pageshow', recheck);
      window.removeEventListener('pointerdown', activity);
      window.removeEventListener('keydown', activity);
      window.removeEventListener('travelwise:unauthorized', leave);
    };
  }, [scope]);
  return null;
}
