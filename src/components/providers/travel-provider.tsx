'use client';

import { createContext, useCallback, useContext, useEffect, useState, type ReactNode } from 'react';
import { initialState, restoreState, STORAGE_KEY } from '@/lib/travel-state';
import type { TravelState } from '@/types/travel';

interface TravelContextValue {
  state: TravelState;
  ready: boolean;
  update: (updater: (state: TravelState) => TravelState) => void;
  notify: (message: string) => void;
}

const TravelContext = createContext<TravelContextValue | null>(null);

export function TravelProvider({ children, owner }: { children: ReactNode; owner?: string }) {
  const storageKey = owner ? STORAGE_KEY + ':' + owner : STORAGE_KEY;
  const [state, setState] = useState(initialState);
  const [ready, setReady] = useState(false);
  const [message, setMessage] = useState('');
  useEffect(() => {
    const timer = window.setTimeout(() => {
      try {
        setState(restoreState(localStorage.getItem(storageKey)));
      } catch {
        /* Storage may be disabled. */
      }
      setReady(true);
    }, 0);
    return () => window.clearTimeout(timer);
  }, [storageKey]);
  useEffect(() => {
    if (!ready) return;
    document.documentElement.dataset.theme = state.theme;
    try {
      localStorage.setItem(storageKey, JSON.stringify(state));
    } catch {
      /* In-memory mode remains usable. */
    }
  }, [state, ready, storageKey]);
  useEffect(() => {
    if (!message) return;
    const timer = window.setTimeout(() => setMessage(''), 4500);
    return () => window.clearTimeout(timer);
  }, [message]);
  const update = useCallback(
    (updater: (state: TravelState) => TravelState) => setState(updater),
    [],
  );
  const notify = useCallback((text: string) => setMessage(text), []);
  return (
    <TravelContext.Provider value={{ state, ready, update, notify }}>
      {children}
      <div className={`toast ${message ? 'visible' : ''}`} role="status" aria-live="polite">
        {message}
      </div>
    </TravelContext.Provider>
  );
}

export function useTravel() {
  const context = useContext(TravelContext);
  if (!context) throw new Error('useTravel must be used within TravelProvider.');
  return context;
}
