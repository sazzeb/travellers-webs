import { plannerKey } from './planner-storage';
import Link from 'next/link';
import { signOut, signOutEverywhere } from '@/app/auth/actions';
import { savedPrefix } from './saved-trips';
import { clearHistory } from './trip-history';
import { clearArchives } from './trip-archive';
import type { PanelProps } from './section-props';

export function SectionInfo({ section, account, data, trips, trip }: PanelProps) {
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
          <p>
            On a shared device, clear local data before leaving. Scheduled activity reminders stay
            on your account. Cancel them in <Link href="/account/notifications">Notifications</Link>
            .
          </p>
          <button
            className="tw-remove"
            onClick={async () => {
              if (
                !confirm(
                  'Clear this account’s local planner, search history and saved trips? This cannot be undone.',
                )
              )
                return;
              for (const saved of trips)
                localStorage.removeItem(savedPrefix(account.id) + saved.id);
              localStorage.removeItem(plannerKey(account.id));
              clearHistory(account.id);
              await clearArchives(account.id);
              sessionStorage.removeItem('travelwise:trip-result');
              location.reload();
            }}
          >
            Clear local account data
          </button>
        </>
      );
    case 'wallet':
      return null;
    case 'esim':
      return null;
    case 'connections':
      return (
        <>
          <h2>Connection details</h2>
          <p>Google · {account.googleLinked ? 'Connected' : 'Not connected'}</p>
          <p>Apple · {account.appleLinked ? 'Connected' : 'Not connected'}</p>
          <Link href="/account/privacy">Review privacy →</Link>
        </>
      );
    case 'profile':
      return null;
    case 'trips':
    case 'friends':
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
        </>
      );
    case 'preferences':
    case 'notifications':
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
