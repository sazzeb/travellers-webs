'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { useState } from 'react';
import { useTravel } from '@/components/providers/travel-provider';
import { Icon } from '@/components/ui/icon';

const links = [
  ['/', 'Discover'],
  ['/search', 'Search trip'],
  ['/events', 'Upcoming events'],
  ['/guides', 'Guides'],
  ['/esim', 'eSIM'],
];

export function SiteHeader({ authenticated }: { authenticated?: boolean } = {}) {
  const pathname = usePathname();
  const { state, update } = useTravel();
  const signedIn = authenticated ?? Boolean(state.profile);
  const [open, setOpen] = useState(false);
  return (
    <header className="site-header">
      <div className="header-inner">
        <Link href="/" className="brand" aria-label="TravelWise home">
          <span className="brand-mark">
            <Icon name="arrow" size={22} />
          </span>
          TravelWise<span className="brand-dot">.</span>
        </Link>
        <nav className={open ? 'main-nav is-open' : 'main-nav'} aria-label="Main navigation">
          {links.map(([href, label]) => (
            <Link
              key={href}
              href={href}
              onClick={() => setOpen(false)}
              className={
                (href === '/' ? pathname === href : pathname.startsWith(href)) ? 'active' : ''
              }
            >
              {label}
            </Link>
          ))}
          <Link
            className="mobile-account-link"
            href={signedIn ? '/account' : '/auth'}
            onClick={() => setOpen(false)}
          >
            {signedIn ? 'Your account' : 'Sign in'}
          </Link>
        </nav>
        <div className="header-actions">
          <button
            className="icon-button"
            aria-label={`Switch to ${state.theme === 'light' ? 'dark' : 'light'} theme`}
            onClick={() => update((s) => ({ ...s, theme: s.theme === 'light' ? 'dark' : 'light' }))}
          >
            <Icon name={state.theme === 'light' ? 'moon' : 'sun'} />
          </button>
          <Link href={signedIn ? '/account' : '/auth'} className="sign-in">
            {signedIn ? 'Account' : 'Sign in'}
          </Link>
          <Link href="/trips" className="button small">
            My trips <Icon name="arrow" size={16} />
          </Link>
          <button
            className="icon-button menu-toggle"
            aria-label="Toggle navigation"
            aria-expanded={open}
            onClick={() => setOpen(!open)}
          >
            <Icon name={open ? 'close' : 'menu'} />
          </button>
        </div>
      </div>
    </header>
  );
}
