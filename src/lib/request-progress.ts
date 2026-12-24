const storageKey = 'travelwise:request-until';
const holdMs = 5000;
const writes = new Set(['POST', 'PUT', 'PATCH', 'UPDATE', 'DELETE']);
const listeners = new Set<() => void>();
let pending = 0;
let until = 0;
let timer: number | undefined;

export function isProcessing() {
  return pending > 0 || until > Date.now();
}

function refresh() {
  window.clearTimeout(timer);
  const remaining = until - Date.now();
  if (!pending && remaining > 0) timer = window.setTimeout(refresh, remaining);
  listeners.forEach((notify) => notify());
}

function restore() {
  // Search and sign-in use full page navigation. Carry only the remaining
  // time across documents, never a pending count that could become stale.
  try {
    const now = Date.now();
    const saved = Number(sessionStorage.getItem(storageKey));
    until = saved > now && saved <= now + holdMs ? saved : 0;
    // The Google callback completes server-side, outside window.fetch.
    const callback = document.cookie.match(/(?:^|; )tw_google_response=(\d+)/);
    if (callback) {
      document.cookie = 'tw_google_response=; Path=/; Max-Age=0; SameSite=Lax';
      until = Math.max(until, Math.min(Number(callback[1]) + holdMs, now + holdMs));
      sessionStorage.setItem(storageKey, String(until));
    }
    if (until <= now) sessionStorage.removeItem(storageKey);
  } catch {
    // Storage may be disabled; in-page tracking still works.
  }
  refresh();
}

export function subscribeProgress(notify: () => void) {
  listeners.add(notify);
  restore();
  window.addEventListener('pageshow', restore);
  return () => {
    listeners.delete(notify);
    window.removeEventListener('pageshow', restore);
  };
}

function beginRequest() {
  pending++;
  refresh();
  return (received: boolean) => {
    pending--;
    if (received) {
      until = Date.now() + holdMs;
      try {
        sessionStorage.setItem(storageKey, String(until));
      } catch {
        // Do not interrupt a successful request when storage is unavailable.
      }
    }
    refresh();
  };
}

// The provider link navigates the document rather than using fetch. Release
// it on pagehide, or after the auth timeout if navigation was canceled.
export function trackGoogleNavigation() {
  const finish = beginRequest();
  const leave = () => {
    window.clearTimeout(timeout);
    finish(true);
  };
  const timeout = window.setTimeout(() => {
    window.removeEventListener('pagehide', leave);
    finish(false);
  }, 15000);
  window.addEventListener('pagehide', leave, { once: true });
}

function isPlatformWrite(input: RequestInfo | URL, init?: RequestInit) {
  const request = input instanceof Request ? input : undefined;
  const method = (init?.method ?? request?.method ?? 'GET').toUpperCase();
  if (!writes.has(method)) return false;
  const url = new URL(request?.url ?? String(input), location.href);
  if (url.origin !== location.origin) return false;
  if (url.pathname.startsWith('/api/platform/')) return true;
  // Account actions (including sign-out) POST to the current Next page.
  return (
    method === 'POST' &&
    (url.pathname === '/auth' ||
      url.pathname === '/search' ||
      /^\/account(?:\/|$)/.test(url.pathname)) &&
    new Headers(init?.headers ?? request?.headers).has('Next-Action')
  );
}

export function trackPlatformRequests(fetcher: typeof fetch): typeof fetch {
  return async (input, init) => {
    if (!isPlatformWrite(input, init)) return fetcher(input, init);
    const finish = beginRequest();
    let received = false;
    try {
      // Bound a stalled browser-to-Next action as well as the upstream API call.
      // Trip searches have a separate, longer deadline.
      const request = input instanceof Request ? input : undefined;
      const action = new Headers(init?.headers ?? request?.headers).has('Next-Action');
      const signal = init?.signal ?? request?.signal;
      const timeout = action ? AbortSignal.timeout(30000) : null;
      const response = await fetcher(
        input,
        timeout
          ? {
              ...init,
              signal: signal ? AbortSignal.any([signal, timeout]) : timeout,
            }
          : init,
      );
      if (response.status === 401) window.dispatchEvent(new Event('travelwise:unauthorized'));
      received = true;
      return response;
    } finally {
      // Aborted or offline requests have no response to wait out.
      finish(received);
    }
  };
}
