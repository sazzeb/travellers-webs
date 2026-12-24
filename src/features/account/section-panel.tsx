'use client';

import Link from 'next/link';
import { useSearchParams } from 'next/navigation';
import { useActionState, useState, type FormEvent, type ReactNode } from 'react';
import { updateName } from '@/app/account/actions';
import { PasskeyButton } from '@/features/auth/passkey-button';
import { signOut, signOutEverywhere } from '@/app/auth/actions';
import { Icon } from '@/components/ui/icon';
import type { Traveler } from '@/features/auth/platform-session';
import { savedPrefix, type SavedTrip } from './saved-trips';
import { inspiration, money, type Edit, type Planner, type Section } from './planner';

import { SectionLayout } from './section-layout';
export type PanelProps = {
  account: Traveler & {scope?: string};
  section: Section;
  data: Planner;
  edit: Edit;
  trip?: SavedTrip;
  trips: SavedTrip[];
  refresh: () => void;
  today: string;
  children?: ReactNode;
};

function Connections({ account }: { account: Traveler }) {
  const failed = useSearchParams().get('error') === 'google';
  return (
    <>
      <h2>Connected services</h2>
      {account.googleLinked ? (
        <p>Google is connected.</p>
      ) : (
        <form method="post" action="/api/auth/google">
          <p>Use the Google account for {account.email} within 10 minutes of signing in.</p>
          <button type="submit" className="tw-btn">
            Connect Google
          </button>
          {failed && (
            <p role="alert">
              Google was not connected. Sign in again and check that the email addresses match.
            </p>
          )}
        </form>
      )}
      <Link href="/account/profile">View profile →</Link>
    </>
  );
}

function Profile({ account }: { account: Traveler }) {
  const [status, action, pending] = useActionState(updateName, '');
  return (
    <form action={action}>
      <h2>Personal details</h2>
      <div className="tw-profile-summary tw-row">
        <Icon name="user" size={32} />
        <div>
          <strong>{account.name}</strong>
          <small>{account.email}</small>
        </div>
      </div>
      <input type="hidden" name="owner" value={account.id} />
      <label>
        Display name
        <input
          name="name"
          autoComplete="name"
          defaultValue={account.name}
          maxLength={100}
          required
        />
      </label>
      <label>
        Email address
        <input type="email" value={account.email} readOnly />
      </label>
      <button className="tw-btn" disabled={pending}>
        {pending ? 'Saving…' : 'Save changes'}
      </button>
      <output>{status}</output>
    </form>
  );
}

function Trips({ trip, trips, account, edit, refresh, today }: PanelProps) {
  const chosen = trip ?? inspiration;
  const [selected, select] = useState<number>();
  const index =
    selected ??
    Math.max(
      0,
      chosen.days.findIndex((day) => day.date === today),
    );
  const day = chosen.days[index];
  return (
    <>
      <div className="tw-between">
        <h2>{trip ? 'Saved trips' : 'Trip inspiration'}</h2>
        <Link className="tw-btn" href="/account/trips?tab=search">
          Search Trip <Icon name="arrow" />
        </Link>
      </div>
      {!trip && (
        <p>
          Save a stay from your recommendations to see it here. Here’s a sample day in Barcelona.
        </p>
      )}
      {trips.length > 1 && (
        <label>
          Featured trip
          <select
            value={trip?.id}
            onChange={(e) => {
              edit({ featured: e.target.value });
              select(undefined);
            }}
          >
            {trips.map((t) => (
              <option key={t.id} value={t.id}>
                {t.destination} · {t.name}
              </option>
            ))}
          </select>
        </label>
      )}
      <h3 id="itinerary">Daily itinerary · {chosen.name}</h3>
      {chosen.website && /^https?:\/\//i.test(chosen.website) && (
        <a href={chosen.website} target="_blank" rel="noreferrer">
          Visit property ↗
        </a>
      )}
      {chosen.days.length > 1 && (
        <div className="tw-days">
          {chosen.days.map((d, i) => (
            <button aria-pressed={index === i} key={i} onClick={() => select(i)}>
              Day {i + 1}
            </button>
          ))}
        </div>
      )}
      {day?.date && <strong>{day.date}</strong>}
      {day?.stops.map((stop, i) => (
        <div key={i} id={'stop-' + i} className="tw-stop">
          {stop.image && (
            <img
              src={stop.image}
              alt=""
              referrerPolicy="no-referrer"
              onError={(e) => {
                e.currentTarget.hidden = true;
              }}
            />
          )}
          <span>
            <strong>{stop.name}</strong>
            <small>{stop.info}</small>
          </span>
          <a
            href={
              'https://www.google.com/maps/search/?api=1&query=' +
              encodeURIComponent(stop.name + ', ' + chosen.destination)
            }
            target="_blank"
            rel="noreferrer"
          >
            Map ↗
          </a>
        </div>
      ))}
      {!day?.stops.length && <p>No planned stops for this day.</p>}
      {trip && (
        <button
          className="tw-remove"
          onClick={() => {
            if (!confirm('Remove this saved trip from this device?')) return;
            localStorage.removeItem(savedPrefix(account.id) + trip.id);
            select(undefined);
            refresh();
          }}
        >
          Remove saved trip
        </button>
      )}
    </>
  );
}

function Content(props: PanelProps) {
  const { section, account, data, edit } = props;
  const [notice, setNotice] = useState('');
  function submit(change: (form: FormData) => Partial<Planner> | undefined) {
    return (event: FormEvent<HTMLFormElement>) => {
      event.preventDefault();
      const changes = change(new FormData(event.currentTarget));
      if (!changes) return;
      edit(changes);
      event.currentTarget.reset();
      setNotice('Saved on this device.');
    };
  }
  function toggle(key: 'hidden' | 'dark' | 'compact' | 'reminders', text: string) {
    return (
      <label className="tw-check">
        {text}
        <input
          type="checkbox"
          role="switch"
          checked={data[key]}
          onChange={() => edit({ [key]: !data[key] })}
        />
      </label>
    );
  }
  switch (section) {
    case 'profile':
      return <Profile account={account} />;
    case 'trips':
      return <Trips {...props} />;
    case 'wallet':
      return (
        <>
          <h2>Budget &amp; spending</h2>
          <p>Plan your budget in USD. These entries don’t move money or charge a card.</p>
          <form
            id="budget"
            onSubmit={submit((form) => {
              const amount = Math.round(Number(form.get('amount')) * 100);
              if (form.get('operation') === 'expense') return { spent: data.spent + amount };
              if (form.get('operation') === 'set') return { budget: amount };
              if (form.get('operation') === 'spent') return { spent: amount };
              return { budget: data.budget + amount };
            })}
          >
            <label>
              Entry
              <select name="operation">
                <option value="add">Add funds to budget</option>
                <option value="expense">Record spending</option>
                <option value="set">Set total budget</option>
                <option value="spent">Set total spent</option>
              </select>
            </label>
            <label>
              Amount (USD)
              <input name="amount" type="number" min="0" max="99999999" step="0.01" required />
            </label>
            <button className="tw-btn">Save entry</button>
            <output>{notice}</output>
          </form>
        </>
      );
    case 'friends':
    case 'journal': {
      const friends = section === 'friends';
      const key = friends ? 'friends' : 'notes';
      return (
        <>
          <h2>{friends ? 'Travel companions' : 'Check in'}</h2>
          <form
            onSubmit={submit((form) => {
              const value = String(form.get('value')).trim();
              if (value) return { [key]: [value, ...data[key]] };
              setNotice('Enter some text first.');
            })}
          >
            <label>
              {friends ? 'Companion name' : 'Journal entry'}
              {friends ? (
                <input name="value" maxLength={70} required />
              ) : (
                <textarea name="value" rows={4} maxLength={2000} required />
              )}
            </label>
            <button className="tw-btn">{friends ? 'Add companion' : 'Check in'}</button>
            <output>{notice}</output>
          </form>
          {data[key].map((text, i) => (
            <div key={i} className="tw-between tw-item">
              <span>{text}</span>
              <button
                aria-label={'Remove ' + text.slice(0, 30)}
                onClick={() => edit({ [key]: data[key].filter((_, j) => j !== i) })}
              >
                <Icon name="trash" />
              </button>
            </div>
          ))}
        </>
      );
    }
    case 'esim':
      return (
        <>
          <div className="tw-between">
            <h2>Track your plan</h2>
            <Link href="/esim">Explore eSIMs ↗</Link>
          </div>
          <p>Enter the latest data allowance from your provider.</p>
          <form
            key={data.plan + ':' + data.data + ':' + data.left}
            onSubmit={submit((form) => {
              const total = Number(form.get('total')),
                left = Number(form.get('left'));
              if (left > total) {
                setNotice('Remaining data cannot exceed the plan allowance.');
                return;
              }
              return { plan: String(form.get('plan')).trim(), data: total, left };
            })}
          >
            <label>
              Plan name
              <input name="plan" defaultValue={data.plan} maxLength={60} required />
            </label>
            <label>
              Total data (GB)
              <input
                name="total"
                type="number"
                step=".01"
                min=".01"
                defaultValue={data.data || ''}
                required
              />
            </label>
            <label>
              Remaining (GB)
              <input
                name="left"
                type="number"
                step=".01"
                min="0"
                defaultValue={data.left}
                required
              />
            </label>
            <button className="tw-btn">Save plan</button>
            <output>{notice}</output>
          </form>
        </>
      );
    case 'preferences':
      return (
        <>
          <h2>Display preferences</h2>
          {toggle('dark', 'Dark workspace')}
          {toggle('compact', 'Compact itinerary without thumbnails')}
        </>
      );
    case 'notifications':
      return (
        <>
          <h2>Notifications</h2>
          {toggle('reminders', 'Show payment reminders on the overview')}
          <p>Applies to your workspace only. No email or push alerts are sent.</p>
        </>
      );
    case 'privacy':
      return <>{toggle('hidden', 'Hide wallet amounts')}</>;
    case 'connections':
      return <Connections account={account} />;
    case 'security':
      return (
        <>
          <h2>Account security</h2>
          <p>Use a passkey to sign in with a trusted device.</p>
          <PasskeyButton register />
        </>
      );
    case 'help':
      return (
        <>
          <h2>How can we help?</h2>
          <details>
            <summary>How do I save a trip?</summary>
            <p>
              Open Search Trip and select Save on a recommended stay. The itinerary is saved in this
              browser under Your trips.
            </p>
          </details>
          <details>
            <summary>Can I pay with my trip wallet?</summary>
            <p>
              The wallet tracks a budget and expenses you enter. It does not store payment details.
            </p>
          </details>
          <details>
            <summary>How do I change my name?</summary>
            <Link href="/account/profile">Edit personal information →</Link>
          </details>
        </>
      );
    default:
      return null;
  }
}

function SectionInfo({ section, account, data, trips, trip }: PanelProps) {
  switch (section) {
    case 'security':
      return (
        <>
          <h2>Signed-in devices</h2>
          <div>
            <strong>This browser</strong>
            <small>Signed in as {account.email}</small>
          </div>
          <form action={signOut}>
            <button className="tw-btn">Sign out of this device</button>
          </form>
          <form action={signOutEverywhere}>
            <button className="tw-remove">Sign out of all devices</button>
          </form>
        </>
      );
    case 'privacy':
      return (
        <>
          <h2>Your data</h2>
          <p>On a shared device, clear local data before leaving.</p>
          <button
            className="tw-remove"
            onClick={() => {
              if (
                !confirm(
                  'Clear this account’s local planner and saved trips? This cannot be undone.',
                )
              )
                return;
              for (const saved of trips)
                localStorage.removeItem(savedPrefix(account.id) + saved.id);
              localStorage.removeItem('travelwise:planner:' + account.id);
              location.reload();
            }}
          >
            Clear local account data
          </button>
        </>
      );
    case 'wallet':
      return (
        <>
          <h2>Spending summary</h2>
          <strong>{data.hidden ? '••••' : money(data.budget - data.spent)} available</strong>
          <Link href="/account/notifications">Payment reminders →</Link>
        </>
      );
    case 'esim':
      return (
        <>
          <h2>My eSIM</h2>
          <div>
            <strong>{data.plan || 'No plan added'}</strong>
            {data.plan && (
              <small>
                {data.left} GB left of {data.data} GB
              </small>
            )}
          </div>
          <Link href="/esim">Explore data plans →</Link>
        </>
      );
    case 'connections':
      return (
        <>
          <h2>Connection details</h2>
          <p>Google · {account.googleLinked ? 'Connected' : 'Not connected'}</p>
          <Link href="/account/privacy">Review privacy →</Link>
        </>
      );
    case 'profile':
      return (
        <>
          <h2>Sign-in details</h2>
          <strong>{account.email}</strong>
          <Link href="/account/security">Account security →</Link>
          <Link href="/account/connections">Connected services →</Link>
        </>
      );
    case 'trips':
    case 'friends':
    case 'journal':
      return (
        <>
          <h2>Trip details</h2>
          {trip ? (
            <div>
              <strong>{trip.destination}</strong>
              <small>{trip.name}</small>
            </div>
          ) : (
            <p>No saved trip yet.</p>
          )}
          {section !== 'trips' && <Link href="/account/trips">Your trips →</Link>}
          {section !== 'friends' && (
            <Link href="/account/friends">Travel crew · {data.friends.length} →</Link>
          )}
          {section !== 'journal' && <Link href="/account/journal">Trip journal →</Link>}
        </>
      );
    case 'preferences':
    case 'notifications':
    case 'help':
      return (
        <>
          <h2>Travel settings</h2>
          {section !== 'preferences' && (
            <Link href="/account/preferences">Personal preferences →</Link>
          )}
          {section !== 'notifications' && (
            <Link href="/account/notifications">Notifications →</Link>
          )}
          <Link href="/account/privacy">Privacy →</Link>
          <Link href="/account/security">Account security →</Link>
        </>
      );
  }
}

export function SectionPanel(props: PanelProps) {
  return (
    <div className="account-sections">
      <SectionLayout
        key={props.section}
        {...props}
        content={<Content {...props} />}
        side={<SectionInfo {...props} />}
      />
    </div>
  );
}
