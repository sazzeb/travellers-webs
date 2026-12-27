import { useCallback, useRef } from 'react';

// Only the newest response may update the view. Cleanup also invalidates
// in-flight requests when the owner changes or the view unmounts.
export function useRequestGuard() {
  const generation = useRef(0);
  const startRequest = useCallback(() => {
    const request = ++generation.current;
    return () => request === generation.current;
  }, []);
  const invalidateRequests = useCallback(() => {
    generation.current++;
  }, []);
  return { startRequest, invalidateRequests };
}
