'use client';

import { useSyncExternalStore } from 'react';
import { isProcessing, subscribeProgress } from '@/lib/request-progress';

const serverSnapshot = () => false;

export function RequestSpinner() {
  const visible = useSyncExternalStore(subscribeProgress, isProcessing, serverSnapshot);
  return visible ? (
    <div
      role="status"
      aria-label="Processing request"
      style={{
        position: 'fixed',
        zIndex: 10000,
        top: 'max(1rem, env(safe-area-inset-top))',
        right: 'max(1rem, env(safe-area-inset-right))',
        width: 'clamp(3rem, 6vw, 4rem)',
        aspectRatio: '1',
        borderRadius: '50%',
        background: "white url('/travelwise-spinner.svg') center / contain no-repeat",
        boxShadow: '0 3px 18px rgb(47 20 90 / 18%)',
        // Background refreshes must not block trip controls or cancellation.
        pointerEvents: 'none',
      }}
    />
  ) : null;
}
