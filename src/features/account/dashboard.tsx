'use client';
import { claimGuestSearch } from '../design/guest-search';

import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useEffect, useRef, useState, type ReactNode } from 'react';
import { signOut } from '@/app/auth/actions';
import { SiteHeader } from '@/components/layout/site-header';
import { Icon } from '@/components/ui/icon';
import type { Traveler } from '@/features/auth/platform-session';
import { accountPath, sections, sectionDescriptions } from './sections';
import { readTrips, type SavedTrip } from './saved-trips';
import { SectionPanel } from './section-panel';
import { AccountFooter } from './account-footer';
import './dashboard.scss';

import { empty, inspiration, money, type Planner, type Section, type Edit } from './planner';

function Sidebar({ section, data, edit }: { section: Section; data: Planner; edit: Edit }) {
  const [open, setOpen] = useState(false);
  const drawer = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    if (!open) return;
    const dialog = drawer.current!;
    dialog.showModal();
    const desktop = window.matchMedia('(min-width: 1021px)');
    const close = () => dialog.close();
    desktop.addEventListener('change', close);
    return () => desktop.removeEventListener('change', close);
  }, [open]);
  const links = (
    <>
      <nav aria-label="Workspace" id="account-links">
        {sections.slice(0, -1).map(([id, label, icon]) => (
          <div key={id} className={id === 'profile' ? 'settings-start' : undefined}>
            {id === 'profile' && <h2>Account settings</h2>}
            <Link
              href={accountPath(id)}
              title={label}
              aria-label={label}
              onClick={() => drawer.current?.close()}
              aria-current={
                id === section || (id === 'trips' && section === 'journal') ? 'page' : undefined
              }
            >
              <Icon name={icon} size={19} />
              <span>{label}</span>
            </Link>
          </div>
        ))}
      </nav>
      <form action={signOut}>
        <button aria-label="Sign out" title="Sign out">
          <Icon name="logout" size={19} />
          <span>Sign out</span>
        </button>
      </form>
    </>
  );
  return (
    <>
      <aside className="tw-rail" aria-label="Account navigation">
        <div className="rail-head">
          <span>Workspace</span>
          <button
            className="desktop-rail"
            aria-controls="account-links"
            aria-expanded={!data.collapsed}
            onClick={() => edit({ collapsed: !data.collapsed })}
            aria-label={data.collapsed ? 'Expand workspace' : 'Collapse workspace'}
          >
            <Icon name={data.collapsed ? 'fold' : 'close'} />
          </button>
          <button
            className="mobile-rail"
            aria-controls="workspace-drawer"
            aria-expanded={open}
            aria-label="Show navigation labels"
            onClick={() => setOpen(true)}
          >
            <Icon name="fold" />
          </button>
        </div>
        {!open && links}
      </aside>
      <dialog
        id="workspace-drawer"
        className="tw-drawer"
        ref={drawer}
        aria-label="Workspace"
        onClose={() => setOpen(false)}
        onClick={(event) => {
          if (event.target === event.currentTarget) drawer.current?.close();
        }}
      >
        {open && (
          <div className="tw-rail">
            <div className="rail-head">
              <span>Workspace</span>
              <button onClick={() => drawer.current?.close()} aria-label="Close workspace">
                <Icon name="close" />
              </button>
            </div>
            {links}
          </div>
        )}
      </dialog>
    </>
  );
}

function Card({
  title,
  children,
  href,
  action = 'Manage',
}: {
  title: string;
  children: ReactNode;
  href: string;
  action?: string;
}) {
  return (
    <section className="tw-card">
      <div className="tw-between">
        <h2>{title}</h2>
        <Link href={href} className={action === 'Check in' ? 'tw-check-in' : undefined}>
          {action}
          {action !== 'Check in' && (
            <Icon
              name="arrow"
              size={18}
              style={{ transform: action === 'Manage' ? 'rotate(-45deg)' : undefined }}
            />
          )}
        </Link>
      </div>
      {children}
    </section>
  );
}

function Wallet({
  data,
  edit,
  expanded = false,
}: {
  data: Planner;
  edit: Edit;
  expanded?: boolean;
}) {
  const amount = (value: number) => (data.hidden ? '••••' : money(value));
  return (
    <section className="tw-wallet">
      <svg className="tw-waves" viewBox="0 0 400 320" preserveAspectRatio="none" aria-hidden="true">
        {Array.from({ length: 24 }, (_, i) => (
          <path
            key={i}
            d={`M100 ${365 - i * 5} Q295 ${320 - i * 13} 340 ${155 - i * 8} T460 ${65 - i * 6}`}
            fill="none"
            stroke="white"
            opacity=".19"
            strokeWidth=".8"
          />
        ))}
      </svg>
      <div className="tw-between">
        <strong>
          <Icon name="wallet" />
          Trip wallet
        </strong>
        <button
          className="tw-pill"
          aria-label={data.hidden ? 'Show balance' : 'Hide balance'}
          onClick={() => edit({ hidden: !data.hidden })}
        >
          <Icon name={data.hidden ? 'lock' : 'eye'} size={18} />
        </button>
      </div>
      <div>
        Available to spend<h2>{amount(data.budget - data.spent)}</h2>
        <div className="tw-meter">
          <span
            style={{
              width:
                (data.hidden || !data.budget
                  ? 0
                  : Math.min(100, (100 * data.spent) / data.budget)) + '%',
            }}
          />
        </div>
        <div className="tw-between">
          <small>{amount(data.spent)} spent</small>
          <small>{amount(data.budget)} budget</small>
        </div>
      </div>
      <div className="tw-row">
        <Link className="tw-btn" href="/account/wallet#budget">
          <Icon name="plus" size={17} />
          Add funds
        </Link>
        <Link className="tw-pill" href={expanded ? '/account' : '/account/wallet'}>
          {expanded ? 'Overview' : 'Open wallet'} <Icon name="arrow" size={18} />
        </Link>
      </div>
    </section>
  );
}

function Crew({ friends }: { friends: string[] }) {
  if (!friends.length) return null;
  return (
    <div className="tw-avatars" aria-label={friends.join(', ')}>
      {friends.slice(0, 3).map((friend, index) => (
        <span key={index} title={friend}>
          {friend
            .trim()
            .split(/\s+/)
            .slice(0, 2)
            .map((part) => part[0])
            .join('')
            .toUpperCase()}
        </span>
      ))}
      {friends.length > 3 && <span>+{friends.length - 3}</span>}
    </div>
  );
}

type OverviewProps = {
  data: Planner;
  edit: Edit;
  trip?: SavedTrip;
  today: string;
};

function TripHero({
  data,
  trip,
  today,
  expanded = false,
}: Omit<OverviewProps, 'edit'> & { expanded?: boolean }) {
  const chosen = trip ?? inspiration;
  const active = chosen.days.findIndex((day) => day.date === today);
  const start = chosen.days[0]?.date;
  const end = chosen.days.at(-1)?.date;
  const dates =
    start && end && Number.isFinite(Date.parse(start)) && Date.parse(end) >= Date.parse(start)
      ? new Intl.DateTimeFormat('en-US', {
          month: 'short',
          day: 'numeric',
          year: 'numeric',
          timeZone: 'UTC',
        }).formatRange(new Date(start), new Date(end))
      : '';
  return (
    <section className="tw-hero" aria-label="Featured trip">
      {chosen.image && (
        <img
          alt=""
          referrerPolicy="no-referrer"
          src={chosen.image}
          onError={(event) => {
            event.currentTarget.hidden = true;
          }}
        />
      )}
      <div className="tw-between">
        <strong>
          <Icon name="plane" size={18} />
          {trip ? (active >= 0 ? 'Current trip' : 'Saved trip') : 'Trip inspiration'}
        </strong>
        <Crew friends={data.friends} />
      </div>
      <div>
        <small>
          {chosen.country} {dates && '　/　' + dates}
        </small>
        <h2>{chosen.destination}</h2>
        <div className="tw-between">
          <span>
            <Icon name="calendar" size={19} />
            {trip
              ? active >= 0
                ? 'Day ' + (active + 1) + ' of ' + chosen.days.length
                : chosen.name
              : 'One-day itinerary'}
          </span>
          <Link href={expanded ? '#itinerary' : '/account/trips'} className="tw-btn">
            View trip <Icon name="arrow" size={18} style={{ transform: 'rotate(-45deg)' }} />
          </Link>
        </div>
      </div>
    </section>
  );
}

function Overview({ data, edit, trip, today }: OverviewProps) {
  const chosen = trip ?? inspiration;
  const active = chosen.days.findIndex((day) => day.date === today);
  const day = chosen.days[active >= 0 ? active : 0];
  const percent = data.data ? Math.round((data.left / data.data) * 100) : 0;
  return (
    <div className="tw-summary">
      <div className="tw-stack">
        <TripHero {...{ data, trip, today }} />
        <Card
          title={trip ? (active >= 0 ? 'Today’s itinerary' : 'Trip itinerary') : 'Sample itinerary'}
          href="/account/trips"
          action="View all"
        >
          {day?.stops.slice(0, 3).map((stop, index) => (
            <Link className="tw-stop" key={index} href={'/account/trips#stop-' + index}>
              {stop.image && !data.compact ? (
                <img
                  src={stop.image}
                  referrerPolicy="no-referrer"
                  alt=""
                  onError={(e) => {
                    e.currentTarget.hidden = true;
                  }}
                />
              ) : (
                <Icon name="pin" />
              )}
              <span>
                <strong>{stop.name}</strong>
                <small>{stop.info}</small>
              </span>
              <Icon name="chevron" size={18} />
            </Link>
          ))}
          {!day?.stops.length && <p>No stops scheduled for this day.</p>}
        </Card>
        <Card title="Trip journal" action="Check in" href="/account/journal">
          <p>{data.notes[0] ?? `Record a favorite moment from ${chosen.destination}.`}</p>
        </Card>
      </div>
      <div className="tw-stack">
        <Wallet data={data} edit={edit} />
        <Card title="My eSIM" href="/account/esim">
          <div className="tw-row tw-data">
            <div
              className="tw-ring"
              style={{ background: `conic-gradient(var(--accent) ${percent}%,var(--line) 0)` }}
            >
              <strong>{data.plan ? percent + '%' : <Icon name="phone" size={30} />}</strong>
            </div>
            <div>
              <strong>{data.plan || 'No plan added'}</strong>
              <small>
                {data.plan
                  ? data.left + ' GB left of ' + data.data + ' GB'
                  : 'Track your travel data here.'}
              </small>
            </div>
          </div>
        </Card>
        <Card title="Travel crew" href="/account/friends">
          <div className="tw-row tw-crew">
            <span>
              <Icon name="friends" size={22} />
            </span>
            <div>
              <strong>
                {data.friends.length} companion{data.friends.length === 1 ? '' : 's'}
              </strong>
              <small>{data.friends.join(', ') || 'Add your travel companions.'}</small>
            </div>
            <Crew friends={data.friends} />
          </div>
        </Card>
        {data.reminders && (
          <Card title="Next payment" href="/account/wallet" action="Wallet">
            {data.bills[0] ? (
              <div className="tw-between tw-item">
                <div>
                  <strong>{data.bills[0].name}</strong>
                  <small>{data.bills[0].date}</small>
                </div>
                <strong>{data.hidden ? '••••' : money(data.bills[0].amount)}</strong>
              </div>
            ) : (
              <p>All caught up</p>
            )}
          </Card>
        )}
      </div>
    </div>
  );
}

export function Dashboard({
  account,
  section,
}: {
  account: Traveler & { scope?: string };
  section: Section;
}) {
  const key = 'travelwise:planner:' + account.id;
  const router = useRouter();
  useEffect(() => {
    // Keep the newly claimed tab draft in the same document until the builder reads it.
    if (section === 'overview' && account.scope && claimGuestSearch(account.scope))
      router.replace('/account/trips?tab=search');
  }, [section, account.scope, router]);
  const [data, setData] = useState(empty);
  const [trips, setTrips] = useState<SavedTrip[]>([]);
  const [today, setToday] = useState('');
  const [message, setMessage] = useState('');
  useEffect(() => {
    function load() {
      const now = new Date();
      setToday(
        [
          now.getFullYear(),
          String(now.getMonth() + 1).padStart(2, '0'),
          String(now.getDate()).padStart(2, '0'),
        ].join('-'),
      );
      try {
        setTrips(readTrips(account.id));
        setData({ ...empty, ...JSON.parse(localStorage.getItem(key) || '{}') });
      } catch {
        setMessage('Could not load all of your saved data on this device.');
      }
    }
    const timer = window.setTimeout(load, 0);
    window.addEventListener('storage', load);
    return () => {
      window.clearTimeout(timer);
      window.removeEventListener('storage', load);
    };
  }, [account.id, key, section]);
  function edit(patch: Partial<Planner>) {
    const next = { ...data, ...patch };
    setData(next);
    try {
      localStorage.setItem(key, JSON.stringify(next));
      setMessage('');
    } catch {
      setMessage('Storage unavailable. Changes will not persist.');
    }
  }
  const trip =
    trips.find((t) => t.id === data.featured) ??
    trips.find((t) => t.days.some((d) => d.date === today)) ??
    trips[0];
  const overview = section === 'overview';
  return (
    <>
      <SiteHeader
        name={account.name}
        dark={data.dark}
        toggleTheme={() => edit({ dark: !data.dark })}
      />
      <div
        className="tw-workspace"
        data-theme={data.dark ? 'dark' : 'light'}
        data-collapsed={data.collapsed}
      >
        <Sidebar section={section} data={data} edit={edit} />
        <div className="tw-main">
          {section !== 'trips' && (
            <div className="tw-between tw-heading">
              <div>
                <h1>
                  {overview
                    ? 'Welcome back, ' + account.name.split(/\s+/)[0]
                    : sections.find(([id]) => id === section)?.[1]}
                </h1>
                <p>{sectionDescriptions[section]}</p>
              </div>
              {overview && today && (
                <strong>
                  <Icon name="calendar" />
                  {new Date(today + 'T12:00').toLocaleDateString('en-US', { dateStyle: 'full' })}
                </strong>
              )}
            </div>
          )}
          {message && <p role="alert">{message}</p>}
          {today &&
            (overview ? (
              <Overview data={data} edit={edit} trip={trip} today={today} />
            ) : (
              <SectionPanel
                {...{ section, account, data, edit, trip, trips, today }}
                refresh={() => setTrips(readTrips(account.id))}
              >
                {section === 'trips' && <TripHero {...{ data, trip, today }} expanded />}
                {section === 'wallet' && <Wallet data={data} edit={edit} expanded />}
              </SectionPanel>
            ))}
        </div>
      </div>
      <AccountFooter dark={data.dark} />
    </>
  );
}
