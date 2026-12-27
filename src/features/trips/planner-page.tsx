'use client';
import { useState } from 'react';
import Link from 'next/link';
import { PageHeading } from '@/components/ui/primitives';
import { TripDialog } from '@/components/travel/trip-dialog';
import { destinations, guides } from '@/data/catalog';
import { Icon } from '@/components/ui/icon';

export function PlannerPage() {
  const [city, setCity] = useState('Barcelona');
  const [pace, setPace] = useState('Unhurried');
  const [notes, setNotes] = useState('');
  const [generated, setGenerated] = useState(false);
  const [adding, setAdding] = useState(false);
  const destination = destinations.find((item) => item.city === city)!;
  return (
    <div className="container">
      <PageHeading
        eyebrow="A little structure. A lot of freedom."
        title="Let’s make a little plan."
        description="An editorial planning assistant to get the ideas flowing. This demo uses curated suggestions, not a connected AI service."
      />
      <div className="grid-two">
        <form
          className="panel form-stack"
          onSubmit={(e) => {
            e.preventDefault();
            setGenerated(true);
          }}
        >
          <h2>Your kind of getaway.</h2>
          <label>
            Where are you dreaming of?
            <select
              value={city}
              onChange={(e) => {
                setCity(e.target.value);
                setGenerated(false);
              }}
            >
              {destinations.map((item) => (
                <option key={item.id}>{item.city}</option>
              ))}
            </select>
          </label>
          <label>
            Your ideal pace
            <select value={pace} onChange={(e) => setPace(e.target.value)}>
              <option>Unhurried</option>
              <option>A little of everything</option>
              <option>Adventure-filled</option>
            </select>
          </label>
          <label>
            Anything else on your mind?
            <textarea
              value={notes}
              onChange={(event) => setNotes(event.target.value)}
              placeholder="Good coffee, local art, a sunset by the water…"
            />
          </label>
          <button className="button">
            Build a starting point <Icon name="sparkles" />
          </button>
        </form>
        <div className="guide-cover" style={{ backgroundImage: `url(${destination.image})` }}>
          <div className="guide-caption">
            <p className="eyebrow">Three days, your way</p>
            <h2>{city} is calling.</h2>
          </div>
        </div>
      </div>
      {generated && (
        <section className="section">
          <div className="section-heading">
            <div>
              <p className="eyebrow">{pace} · A curated starting point</p>
              <h2>Three days to make your own.</h2>
              {notes && <p className="muted mt-3">Keep in mind: {notes}</p>}
            </div>
            <button className="button" onClick={() => setAdding(true)}>
              Save this trip
            </button>
          </div>
          <div className="card-grid">
            {destination.stops?.map((stop, index) => (
              <div className="panel" key={stop}>
                <p className="eyebrow">Day {index + 1}</p>
                <h3>{stop}</h3>
                <p className="muted my-4">
                  {
                    [
                      'Begin with a neighborhood walk, stop for a local lunch, and leave the afternoon open.',
                      'Take your time exploring, find an independent café, and follow your curiosity.',
                      'Revisit a favorite place, pick up something local, and end with a memorable dinner.',
                    ][index]
                  }
                </p>
                <Link href="/guides" className="text-link">
                  Find a route →
                </Link>
              </div>
            ))}
          </div>
        </section>
      )}
      {adding && (
        <TripDialog
          initialNotes={`Travel pace: ${pace}. ${notes}`}
          itemId={guides.find((guide) => guide.city === city)?.id ?? destination.id}
          destination={city}
          onClose={() => setAdding(false)}
        />
      )}
    </div>
  );
}
