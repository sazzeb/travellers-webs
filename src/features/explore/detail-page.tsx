'use client';
import Link from 'next/link';
import { useState } from 'react';
import { useTravel } from '@/components/providers/travel-provider';
import { TripDialog } from '@/components/travel/trip-dialog';
import { Icon } from '@/components/ui/icon';
import { Modal } from '@/components/ui/primitives';
import { formatCurrency, toggleId } from '@/lib/travel-state';
import type { TravelContent } from '@/types/travel';

export function DetailPage({ item }: { item: TravelContent }) {
  const { state, update, notify } = useTravel();
  const [adding, setAdding] = useState(false);
  const [selected, setSelected] = useState<string[]>([]);
  const [policy, setPolicy] = useState(false);
  const saved = state.savedIds.includes(item.id);
  const back = item.kind === 'destination' ? '/' : `/${item.kind}s`;
  return (
    <div className="container">
      <div className="breadcrumbs">
        <Link href={back}>← {item.kind === 'destination' ? 'Discover' : `All ${item.kind}s`}</Link>
        <span>/</span>
        <span>{item.city}</span>
      </div>
      <div
        className="detail-hero"
        style={{ backgroundImage: `url(${item.image})` }}
        role="img"
        aria-label={item.title}
      >
        <span className="destination-tag">
          <Icon name="pin" size={15} />
          {item.city}, {item.country}
        </span>
      </div>
      <div className="detail-layout">
        <div>
          <p className="eyebrow">{item.category}</p>
          <h1>{item.title}</h1>
          <p className="muted mt-6 text-base leading-8">{item.description}</p>
          <div className="flex flex-wrap gap-3 my-7">
            <span className="chip">
              <Icon name="clock" size={16} />
              {item.duration ?? 'At your own pace'}
            </span>
            <span className="chip">
              <Icon name="pin" size={16} />
              {item.city}
            </span>
            {item.stops && <span className="chip">{item.stops.length} places to discover</span>}
          </div>
          {item.stops ? (
            <section className="section">
              <div className="section-heading">
                <h2>
                  {item.kind === 'guide' ? 'Your route, your rhythm.' : 'A few places to begin.'}
                </h2>
                <span className="muted text-xs">
                  {selected.length} / {item.stops.length} explored
                </span>
              </div>
              <p className="muted mb-4">
                Check off the stops as you explore. Add this route to a trip to keep it in your
                notebook.
              </p>
              {item.stops.map((stop, index) => (
                <div className="stop-row" key={stop}>
                  <span className="stop-number">{String(index + 1).padStart(2, '0')}</span>
                  <label>
                    {stop}
                    <input
                      type="checkbox"
                      checked={selected.includes(stop)}
                      onChange={() => setSelected((ids) => toggleId(ids, stop))}
                    />
                  </label>
                </div>
              ))}
              {selected.length === item.stops.length && (
                <div role="status" className="panel lilac mt-5">
                  <h3>A little adventure, complete.</h3>
                  <p className="mt-2">
                    Keep the memory. There’s always another corner to discover.
                  </p>
                </div>
              )}
              <details className="faq">
                <summary>A rainy-day alternative</summary>
                <p>
                  Swap the outdoor stretches for a neighborhood museum, a covered market, and a long
                  café stop. Keep your route flexible and check local opening times.
                </p>
              </details>
            </section>
          ) : (
            <section className="section">
              <h2>{item.kind === 'stay' ? 'The little details.' : 'Make the most of it.'}</h2>
              <div className="grid-two mt-6">
                {(item.kind === 'stay'
                  ? [
                      [
                        'A thoughtful base',
                        'Wi-Fi, a comfortable room, and local recommendations. Amenities shown are demo content.',
                      ],
                      [
                        'Arrive at your own pace',
                        'Sample check-in 3 PM, check-out 11 AM. Confirm accessibility and policies with the property.',
                      ],
                    ]
                  : [
                      [
                        'Before you go',
                        'Check the official program, entry requirements, and current dates before making travel arrangements.',
                      ],
                      [
                        'Leave room to wander',
                        'Plan a little extra time around the main event to discover the neighborhood.',
                      ],
                    ]
                ).map(([title, text]) => (
                  <div className="panel" key={title}>
                    <h3>{title}</h3>
                    <p className="muted mt-4">{text}</p>
                  </div>
                ))}
              </div>
            </section>
          )}
        </div>
        <aside className="panel detail-aside">
          <p className="eyebrow">Make it part of your story</p>
          <h3>
            {item.price ? `${formatCurrency(item.price)} / night` : 'A good idea deserves a plan.'}
          </h3>
          <p className="muted my-5">
            {item.price
              ? 'Illustrative price. Save a booking request to your workspace; no reservation or charge is made.'
              : 'Keep your favorite places together, and turn a someday into a date.'}
          </p>
          <button className="button w-full" onClick={() => setAdding(true)}>
            <Icon name="plus" size={17} /> Add to a trip
          </button>
          <button
            className="button secondary w-full mt-3"
            onClick={() => {
              update((s) => ({ ...s, savedIds: toggleId(s.savedIds, item.id) }));
              notify(saved ? 'Removed from saved places.' : 'Saved for another day.');
            }}
            aria-pressed={saved}
          >
            <Icon name="heart" size={17} />
            {saved ? 'Saved to your notebook' : 'Save for later'}
          </button>
          {item.kind === 'stay' && (
            <button className="text-link mt-5" onClick={() => setPolicy(true)}>
              View policies & booking request →
            </button>
          )}
          <hr className="my-6 border-(--line)" />
          <p className="text-xs muted">Thoughtfully collected. Always yours to make your own.</p>
        </aside>
      </div>
      {adding && (
        <TripDialog itemId={item.id} destination={item.city} onClose={() => setAdding(false)} />
      )}
      {policy && (
        <Modal title="Stay details & request" onClose={() => setPolicy(false)}>
          <p className="muted mb-5">
            This is a demo booking request. Availability, cancellation terms, taxes, and
            accessibility must be confirmed with the property. No payment will be taken.
          </p>
          <form
            className="form-stack"
            onSubmit={(e) => {
              e.preventDefault();
              const data = new FormData(e.currentTarget);
              const start = String(data.get('arrival'));
              const end = String(data.get('departure'));
              if (end <= start) {
                notify('Departure must be after arrival.');
                return;
              }
              update((s) => ({
                ...s,
                entries: [
                  ...s.entries,
                  {
                    id: crypto.randomUUID(),
                    section: 'book',
                    title: item.title,
                    detail: `${start} → ${end} · Booking request only`,
                    completed: false,
                  },
                ],
              }));
              notify('Booking request saved to your account workspace.');
              setPolicy(false);
            }}
          >
            <label>
              Arrival
              <input type="date" required name="arrival" />
            </label>
            <label>
              Departure
              <input type="date" required name="departure" />
            </label>
            <button className="button">Save booking request</button>
          </form>
        </Modal>
      )}
    </div>
  );
}
