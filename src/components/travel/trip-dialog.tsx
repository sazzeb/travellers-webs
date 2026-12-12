'use client';

import { useState, type FormEvent } from 'react';
import { useTravel } from '@/components/providers/travel-provider';
import { Modal } from '@/components/ui/primitives';
import { addTripItem, createTrip } from '@/lib/travel-state';

export function TripDialog({
  itemId,
  destination = '',
  initialNotes = '',
  onClose,
}: {
  itemId?: string;
  destination?: string;
  initialNotes?: string;
  onClose: () => void;
}) {
  const { state, update, notify } = useTravel();
  const [creating, setCreating] = useState(!state.trips.length || !itemId);
  const [error, setError] = useState('');
  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const data = new FormData(event.currentTarget);
    try {
      const trip = createTrip(
        {
          title: String(data.get('title')),
          destination: String(data.get('destination')),
          startDate: String(data.get('startDate')),
          endDate: String(data.get('endDate')),
          travelers: Number(data.get('travelers')),
        },
        crypto.randomUUID(),
      );
      trip.notes = initialNotes;
      update((s) => ({ ...s, trips: [...s.trips, itemId ? addTripItem(trip, itemId) : trip] }));
      notify('Your trip is ready. Find it in My trips.');
      onClose();
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Please check your trip details.');
    }
  }
  return (
    <Modal title={creating ? 'Start a new adventure' : 'Add to a trip'} onClose={onClose}>
      {creating ? (
        <form onSubmit={submit} className="form-stack">
          <label>
            Trip name
            <input
              name="title"
              required
              maxLength={100}
              placeholder="A long weekend in Barcelona"
              defaultValue={destination ? `A few days in ${destination}` : ''}
            />
          </label>
          <label>
            Destination
            <input
              name="destination"
              required
              defaultValue={destination}
              placeholder="Where are you heading?"
            />
          </label>
          <div className="form-grid">
            <label>
              Departure
              <input type="date" name="startDate" />
            </label>
            <label>
              Return
              <input type="date" name="endDate" />
            </label>
          </div>
          <label>
            Travelers
            <input name="travelers" type="number" min="1" max="20" defaultValue="2" required />
          </label>
          {error && (
            <p role="alert" className="error-text">
              {error}
            </p>
          )}
          <button className="button" type="submit">
            Create trip <span aria-hidden="true">↗</span>
          </button>
        </form>
      ) : (
        <div className="form-stack">
          {state.trips.map((trip) => (
            <button
              key={trip.id}
              className="selection-row"
              onClick={() => {
                update((s) => ({
                  ...s,
                  trips: s.trips.map((t) => (t.id === trip.id ? addTripItem(t, itemId!) : t)),
                }));
                notify(`Added to ${trip.title}.`);
                onClose();
              }}
            >
              <span>
                <strong>{trip.title}</strong>
                <small>
                  {trip.destination} · {trip.items.length} saved ideas
                </small>
              </span>
              <span>+</span>
            </button>
          ))}
          <button className="button secondary" onClick={() => setCreating(true)}>
            Create a new trip
          </button>
        </div>
      )}
    </Modal>
  );
}
