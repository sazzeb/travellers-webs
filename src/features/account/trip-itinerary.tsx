import { useState } from 'react';
import type { SavedTrip } from './saved-trips';

export function TripItinerary({ chosen, today }: { chosen: SavedTrip; today: string }) {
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
      <h3 id="itinerary">Daily itinerary · {chosen.name}</h3>
      {chosen.website && /^https?:\/\//i.test(chosen.website) && (
        <a href={chosen.website} target="_blank" rel="noreferrer">
          Visit property ↗
        </a>
      )}
      {chosen.days.length > 1 && (
        <div className="tw-days">
          {chosen.days.map((_, i) => (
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
    </>
  );
}
