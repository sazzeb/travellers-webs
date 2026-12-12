'use client';
import Link from 'next/link';
import { useState } from 'react';
import { useTravel } from '@/components/providers/travel-provider';
import { TripDialog } from '@/components/travel/trip-dialog';
import { EmptyState, PageHeading, Modal } from '@/components/ui/primitives';
import { Icon } from '@/components/ui/icon';
import { catalog, photos, contentHref } from '@/data/catalog';
import { toggleId, tripNights } from '@/lib/travel-state';
import { downloadJson } from '@/lib/download-json';

export function TripsPage({ tripId }: { tripId?: string }) {
  const { state, update, ready, notify } = useTravel();
  const [creating, setCreating] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const trip = state.trips.find((item) => item.id === tripId);
  if (!ready)
    return (
      <div className="container section">
        <p role="status">Opening your travel notebook…</p>
      </div>
    );
  if (tripId && !trip)
    return (
      <div className="container section">
        <EmptyState
          title="This trip isn’t in your notebook."
          description="Trips are saved on this browser. Create a new one to get started."
        >
          <Link href="/trips" className="button">
            Back to my trips
          </Link>
        </EmptyState>
      </div>
    );
  if (trip) {
    const items = catalog.filter((item) => trip.items.includes(item.id));
    const stops = items.flatMap((item) =>
      (item.stops ?? [item.title]).map((name) => ({
        id: `${item.id}:${name}`,
        name,
        city: item.city,
      })),
    );
    return (
      <div className="container">
        <div className="breadcrumbs">
          <Link href="/trips">← My trips</Link>
          <span>/</span>
          <span>{trip.destination}</span>
        </div>
        <PageHeading
          eyebrow="Your travel notebook"
          title={trip.title}
          description={`${trip.destination} · ${trip.travelers} travelers · ${trip.startDate || 'Dates to discover'}${trip.endDate ? ` — ${trip.endDate}` : ''}${tripNights(trip.startDate, trip.endDate) ? ` · ${tripNights(trip.startDate, trip.endDate)} nights` : ''}`}
          action={
            <button
              className="button secondary"
              onClick={() => {
                downloadJson(trip, 'travelwise-trip.json');
                notify('Trip notebook exported.');
              }}
            >
              Export notebook ↓
            </button>
          }
        />
        <div className="detail-layout">
          <section>
            <div className="section-heading">
              <h2>Your itinerary.</h2>
              <Link href="/guides" className="text-link">
                Add a little inspiration +
              </Link>
            </div>
            {stops.length ? (
              stops.map((stop, index) => (
                <div className="stop-row" key={stop.id}>
                  <span className="stop-number">{String(index + 1).padStart(2, '0')}</span>
                  <label>
                    <span>
                      {stop.name}
                      <small className="block muted text-xs mt-1">{stop.city}</small>
                    </span>
                    <input
                      type="checkbox"
                      checked={trip.completedStops.includes(stop.id)}
                      onChange={() =>
                        update((s) => ({
                          ...s,
                          trips: s.trips.map((t) =>
                            t.id === trip.id
                              ? { ...t, completedStops: toggleId(t.completedStops, stop.id) }
                              : t,
                          ),
                        }))
                      }
                    />
                  </label>
                </div>
              ))
            ) : (
              <EmptyState
                title="Make room for a little discovery."
                description="Add guides, stays, or events to start shaping your itinerary."
              >
                <Link href="/guides" className="button">
                  Explore city guides
                </Link>
              </EmptyState>
            )}
            <h3 className="mt-10 mb-5">Ideas you’ve collected</h3>
            <div className="form-stack">
              {items.map((item) => (
                <div className="selection-row" key={item.id}>
                  <Link href={contentHref(item)}>
                    <strong>{item.title}</strong>
                    <small>
                      {item.kind} · {item.city}
                    </small>
                  </Link>
                  <button
                    className="icon-button"
                    aria-label={`Remove ${item.title} from trip`}
                    onClick={() =>
                      update((s) => ({
                        ...s,
                        trips: s.trips.map((t) =>
                          t.id === trip.id
                            ? {
                                ...t,
                                items: t.items.filter((id) => id !== item.id),
                                completedStops: t.completedStops.filter(
                                  (id) => !id.startsWith(`${item.id}:`),
                                ),
                              }
                            : t,
                        ),
                      }))
                    }
                  >
                    <Icon name="close" size={16} />
                  </button>
                </div>
              ))}
            </div>
          </section>
          <aside className="form-stack">
            <div className="panel lilac">
              <p className="eyebrow">Little moments, big memories</p>
              <h3>{trip.completedStops.length} stops explored</h3>
              <p className="muted mt-4">
                Keep track as you go. Your notebook saves automatically on this device.
              </p>
            </div>
            <div className="panel">
              <label>
                Notes for the road
                <textarea
                  className="mt-3"
                  value={trip.notes}
                  placeholder="A café someone mentioned. A place to watch the sunset…"
                  onChange={(e) =>
                    update((s) => ({
                      ...s,
                      trips: s.trips.map((t) =>
                        t.id === trip.id ? { ...t, notes: e.target.value } : t,
                      ),
                    }))
                  }
                />
              </label>
            </div>
            <button className="text-link" onClick={() => setDeleting(true)}>
              Delete this trip
            </button>
          </aside>
        </div>
        {deleting && (
          <Modal title="Delete this trip?" onClose={() => setDeleting(false)}>
            <p className="muted mb-6">
              This removes the itinerary and notes from this browser. Your saved places will remain.
            </p>
            <div className="flex gap-3">
              <button className="button secondary" onClick={() => setDeleting(false)}>
                Keep trip
              </button>
              <button
                className="button danger"
                onClick={() => {
                  update((s) => ({ ...s, trips: s.trips.filter((t) => t.id !== trip.id) }));
                  setDeleting(false);
                  notify('Trip deleted.');
                }}
              >
                Delete trip
              </button>
            </div>
          </Modal>
        )}
      </div>
    );
  }
  return (
    <div className="container">
      <PageHeading
        eyebrow="Your plans, all in one place"
        title="Good things ahead."
        description="The places you’re dreaming of. The trips you’re making happen. This is your little corner of the world."
        action={
          <button className="button" onClick={() => setCreating(true)}>
            <Icon name="plus" size={18} /> New trip
          </button>
        }
      />
      {state.trips.length ? (
        <div className="card-grid">
          {state.trips.map((item) => (
            <Link href={`/trips/${item.id}`} className="content-card" key={item.id}>
              <div className="card-photo">
                <div
                  className="photo"
                  style={{
                    backgroundImage: `url(${catalog.find((content) => content.city.toLowerCase() === item.destination.toLowerCase())?.image ?? photos.barcelona})`,
                  }}
                />
                <span className="photo-label">{item.startDate || 'Someday soon'}</span>
              </div>
              <div className="card-body">
                <p className="eyebrow">{item.destination}</p>
                <h3>{item.title}</h3>
                <div className="card-meta">
                  <span>
                    {item.items.length} ideas · {item.travelers} travelers
                  </span>
                  <Icon name="arrow" />
                </div>
              </div>
            </Link>
          ))}
        </div>
      ) : (
        <EmptyState
          title="Your next chapter is unwritten."
          description="Start with a place, a date, or just a good feeling. Your first trip begins here."
        >
          <button className="button" onClick={() => setCreating(true)}>
            Plan my first trip <Icon name="arrow" />
          </button>
        </EmptyState>
      )}
      <div className="panel lilac mt-8 flex items-center justify-between gap-5 flex-wrap">
        <div>
          <h3>A little help getting started?</h3>
          <p className="muted mt-2">Tell us what you love. We’ll give you a place to begin.</p>
        </div>
        <Link href="/planner" className="button secondary">
          Open trip planner <Icon name="sparkles" />
        </Link>
      </div>
      {creating && <TripDialog onClose={() => setCreating(false)} />}
    </div>
  );
}
