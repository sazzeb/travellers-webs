import { useEffect, useState } from 'react';

// Refresh the total and comparison even if the traveler leaves the dialog open.
export function useQuoteExpired(expiresAt?: string) {
  const expires = Date.parse(expiresAt ?? '');
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    if (!(expires > now)) return;
    const timer = setTimeout(
      () => setNow(Date.now()),
      Math.min(2147483647, Math.max(0, expires - Date.now() + 1)),
    );
    return () => clearTimeout(timer);
  }, [expires, now]);
  return !(expires > now);
}
