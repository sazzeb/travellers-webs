import Link from 'next/link';
import { Icon } from '@/components/ui/icon';
import { setTripSaved } from './saved-trips';
import { TripItinerary } from './trip-itinerary';
import { inspiration } from './planner';
import type { PanelProps } from './section-props';

export function TripSidebar({ trip, currentTrips: trips, account, edit, today }: PanelProps) {
  const chosen = trip ?? inspiration;
  return (
    <>
      <div className="tw-between">
        <h2>{trip ? 'Your stay' : 'Trip inspiration'}</h2>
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
      {trip ? (
        <>
          {trips.length === 1 && <strong>{trip.name}</strong>}
          <Link href={'/account/trips?tab=saved&entry=' + encodeURIComponent(trip.id)}>
            View full itinerary →
          </Link>
          {trip.website && /^https?:\/\//i.test(trip.website) && (
            <a href={trip.website} target="_blank" rel="noreferrer">
              Visit property ↗
            </a>
          )}
        </>
      ) : (
        <TripItinerary chosen={chosen} today={today} />
      )}
      {trip && (
        <button
          className="tw-remove"
          onClick={() => {
            if (!confirm('Remove this saved trip from this device?')) return;
            setTripSaved(account.id, trip, false);
          }}
        >
          Remove saved trip
        </button>
      )}
    </>
  );
}
