'use client';

import { useSyncExternalStore } from 'react';
import { plannerKey, restorePlanner } from './planner-storage';

const subscribe = (refresh: () => void) => {
  window.addEventListener('storage', refresh);
  return () => window.removeEventListener('storage', refresh);
};

// Before themes were saved to profiles, Display preferences lived in the local planner.
export function useDisplayTheme(owner?: string, saved?: boolean) {
  return useSyncExternalStore(
    subscribe,
    () => {
      if (saved !== undefined || !owner) return saved ?? false;
      try {
        return restorePlanner(localStorage.getItem(plannerKey(owner))).dark;
      } catch {
        return false;
      }
    },
    () => saved ?? false,
  );
}
