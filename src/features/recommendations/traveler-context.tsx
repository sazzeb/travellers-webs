'use client';

import { type ReactNode } from 'react';
import { useTravel } from '@/components/providers/travel-provider';
import { SiteHeader } from '@/components/layout/site-header';

import { TravelerId } from './traveler-id';

export function TravelerShell({
  id,
  name,
  children,
}: {
  id: string;
  name: string;
  children: ReactNode;
}) {
  const { state, update } = useTravel();
  return (
    <TravelerId.Provider value={id}>
      <SiteHeader
        name={name}
        dark={state.theme === 'dark'}
        toggleTheme={() => update((s) => ({ ...s, theme: s.theme === 'dark' ? 'light' : 'dark' }))}
      />
      {children}
    </TravelerId.Provider>
  );
}
