'use client';

import { useSyncExternalStore } from 'react';
import { isProcessing, subscribeProgress } from '@/lib/request-progress';

const serverSnapshot = () => false;

// Use the browser's top layer above open dialogs without stealing focus.
function showOverlay(element: HTMLDivElement | null) {
  element?.showPopover?.();
}

export function RequestSpinner() {
  const visible = useSyncExternalStore(subscribeProgress, isProcessing, serverSnapshot);
  return visible ? (
    <div
      ref={showOverlay}
      popover="manual"
      style={{
        position: 'fixed',
        inset: 0,
        zIndex: 10000,
        display: 'grid',
        placeItems: 'center',
        width: 'auto',
        height: 'auto',
        margin: 0,
        padding: 0,
        border: 0,
        background: 'rgb(22 14 41 / 32%)',
        // Background refreshes must not block trip controls or cancellation.
        pointerEvents: 'none',
      }}
    >
      <div
        role="status"
        aria-label="Processing request"
        style={{
          width: 'clamp(4.5rem, 8vw, 6rem)',
          aspectRatio: '1',
          borderRadius: '50%',
          background: "white url('/travelwise-spinner.svg') center / contain no-repeat",
          boxShadow: '0 8px 32px rgb(22 14 41 / 22%)',
        }}
      />
    </div>
  ) : null;
}
