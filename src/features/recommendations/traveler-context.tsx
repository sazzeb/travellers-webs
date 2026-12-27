'use client';

import { type ReactNode } from 'react';
import { useDisplayTheme } from '@/features/account/use-display-theme';
import { SiteHeader } from '@/components/layout/site-header';
import { TravelerId } from './traveler-id';

export function TravelerShell({
  id,
  name,
  photoUrl,
  dark: savedTheme,
  children,
}: {
  id: string;
  name: string;
  photoUrl?: string;
  dark?: boolean;
  children: ReactNode;
}) {
  const dark = useDisplayTheme(id, savedTheme);
  return (
    <TravelerId.Provider value={id}>
      <div
        data-theme={dark ? 'dark' : 'light'}
        style={{ background: 'var(--canvas)', color: 'var(--ink)' }}
      >
        <SiteHeader name={name} photoUrl={photoUrl} dark={dark} />
        {children}
      </div>
    </TravelerId.Provider>
  );
}
