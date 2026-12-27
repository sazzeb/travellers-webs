'use client';

import Link from 'next/link';
import Image from 'next/image';
import { usePathname } from 'next/navigation';
import { useEffect, useRef, useState } from 'react';
import { signOut } from '@/app/auth/actions';
import { Icon } from '@/components/ui/icon';

import './site-header.scss';

const links = [
  ['/', 'Discover'],
  ['/search', 'Search Trip'],
  ['/events', 'Upcoming Event'],
  ['/guides', 'Guides'],
  ['/esim', 'eSim'],
];

type HeaderProps = {
  name: string | null;
  photoUrl?: string;
  dark: boolean;
  current?: string;
  navigate?: (label: string) => void;
};

export function SiteHeader({ name, photoUrl, dark, current, navigate }: HeaderProps) {
  const pathname = usePathname();
  const active =
    current ??
    (pathname === '/account/esim' ? '/esim' : pathname.startsWith('/account') ? '/' : pathname);
  const [open, setOpen] = useState<'profile' | null>(null);
  const header = useRef<HTMLElement>(null);
  const profile = useRef<HTMLButtonElement>(null);
  useEffect(() => {
    if (!open) return;
    function outside(event: PointerEvent) {
      if (!header.current?.contains(event.target as Node)) setOpen(null);
    }
    function escape(event: KeyboardEvent) {
      if (event.key !== 'Escape') return;
      profile.current?.focus();
      setOpen(null);
    }
    document.addEventListener('pointerdown', outside);
    document.addEventListener('keydown', escape);
    return () => {
      document.removeEventListener('pointerdown', outside);
      document.removeEventListener('keydown', escape);
    };
  }, [open]);
  const first = name?.trim().split(/\s+/)[0];
  return (
    <header
      ref={header}
      className="tw-top"
      data-theme={dark ? 'dark' : 'light'}
      onBlur={(e) => {
        if (!e.currentTarget.contains(e.relatedTarget)) setOpen(null);
      }}
    >
      <div className="tw-top-inner">
        <Link href="/" aria-label="TravelWise home" className="tw-wordmark">
          <span className="tw-mark" aria-hidden="true" />
          TravelWise
        </Link>
        <nav aria-label="Main navigation">
          {links.map(([href, label]) => {
            const selected = href === '/' ? active === '/' : active.startsWith(href);
            return navigate && href !== '/search' ? (
              <button
                key={href}
                aria-current={selected ? 'page' : undefined}
                onClick={() => {
                  setOpen(null);
                  navigate(label);
                }}
              >
                {label}
              </button>
            ) : (
              <Link
                key={href}
                aria-current={selected ? 'page' : undefined}
                href={name && href === '/search' ? '/account/trips?tab=search' : href}
                onClick={() => setOpen(null)}
              >
                {label}
              </Link>
            );
          })}
        </nav>
        <div className="tw-actions">
          {first ? (
            <>
              <button
                className="tw-person"
                ref={profile}
                aria-label={'Account for ' + name}
                aria-expanded={open === 'profile'}
                onClick={() => setOpen(open === 'profile' ? null : 'profile')}
              >
                <span className="tw-initials">
                  {photoUrl ? (
                    <Image
                      unoptimized
                      src={photoUrl}
                      width={38}
                      height={38}
                      alt=""
                      style={{ borderRadius: '50%' }}
                    />
                  ) : (
                    name
                      ?.trim()
                      .split(/\s+/)
                      .slice(0, 2)
                      .map((part) => part[0])
                      .join('')
                      .toUpperCase()
                  )}
                </span>
                <span>{first}</span>
                <Icon name="chevron" size={15} style={{ transform: 'rotate(90deg)' }} />
              </button>
              {open === 'profile' && (
                <div
                  className="tw-dropdown"
                  onClick={(e) => {
                    if ((e.target as Element).closest('a')) setOpen(null);
                  }}
                >
                  <Link href="/account">
                    <Icon name="grid" size={18} />
                    Your account
                  </Link>
                  <Link href="/account/profile">
                    <Icon name="user" size={18} />
                    Personal information
                  </Link>
                  <Link href="/account/notifications">
                    <Icon name="bell" size={18} />
                    Updates
                  </Link>
                  <Link href="/account/security">
                    <Icon name="shield" size={18} />
                    Sign-in &amp; devices
                  </Link>
                  <form action={signOut}>
                    <button>
                      <Icon name="logout" size={18} />
                      Sign out
                    </button>
                  </form>
                </div>
              )}
            </>
          ) : (
            <Link className="tw-sign-in" href="/auth">
              Sign in
            </Link>
          )}
        </div>
      </div>
    </header>
  );
}
