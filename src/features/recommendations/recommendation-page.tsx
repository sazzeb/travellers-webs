'use client';
import dynamic from 'next/dynamic';
import { useState } from 'react';
import { locationOf, type Recommendation, type FlightLeg, type Route } from './types';
import './recommendation.scss';
import { AccommodationStay } from './accommodation-stay';
import { DailyItinerary } from './daily-itinerary';

const Atlas = dynamic(() => import('./recommendation-map'), {
  ssr: false,
  loading: () => (
    <div className="rec-map" role="status">
      Loading map…
    </div>
  ),
});
const usd = new Intl.NumberFormat('en-US', {
  style: 'currency',
  currency: 'USD',
  maximumFractionDigits: 0,
});

function Leg({ leg, label }: { leg: FlightLeg; label: string }) {
  return (
    <div className="rec-leg">
      <strong>{label}</strong>
      <span>
        {leg.origin} → {leg.destination}
      </span>
      <span>
        {[
          leg.airlines?.join(', '),
          leg.stops === 0 ? 'Nonstop' : leg.stops + ' stops',
          leg.departure_local?.replace('T', ' '),
        ]
          .filter(Boolean)
          .join(' · ')}
      </span>
    </div>
  );
}
function Flight({ route, destination }: { route?: Route; destination: string }) {
  const offer = route?.flight_offer;
  const estimated = route?.mode?.toLowerCase().includes('flight') || route?.mode === 'fly';
  return (
    <div className="rec-ticket">
      <div className="rec-route">
        <strong>{route?.origin_airport || route?.from || 'Origin not specified'}</strong>
        <span aria-hidden="true">✈</span>
        <strong>{route?.destination_airport || destination}</strong>
      </div>
      {offer?.outbound && <Leg label="Outbound" leg={offer.outbound} />}
      {offer?.inbound && <Leg label="Return" leg={offer.inbound} />}
      <p>
        {offer?.group_round_trip_usd != null
          ? 'Round-trip offer · ' + usd.format(offer.group_round_trip_usd) + ' for your party'
          : estimated && route?.round_trip_per_person_usd != null
            ? 'Estimated round trip · ' +
              usd.format(route.round_trip_per_person_usd) +
              ' per person'
            : 'No verified flight fare for this route.'}
      </p>
      {!offer && route?.outbound_date && (
        <p>
          {route.outbound_date}
          {route.return_date && ' → ' + route.return_date}
        </p>
      )}
    </div>
  );
}

export function RecommendationPage({
  matches,
  close,
}: {
  matches: Recommendation[];
  close: () => void;
}) {
  const [selected, setSelected] = useState(0);
  const match = matches[selected];
  return (
    <article className="rec-page">
      <header className="rec-nav">
        <b>TravelWise</b>
        <button onClick={close}>← Back to filters</button>
      </header>
      <div className="rec-body">
        <div className="rec-heading">
          <div>
            <span className="rec-caption">
              {selected === 0 ? 'Top recommendation' : 'Recommendation ' + (selected + 1)}
            </span>
            <h1>{match.destination}</h1>
            <p>{match.country}</p>
          </div>
          <label>
            Ranked stays
            <select value={selected} onChange={(e) => setSelected(Number(e.target.value))}>
              {matches.map((m, i) => (
                <option key={m.id} value={i}>
                  {i + 1}. {m.destination} · {m.accommodation?.name || m.country}
                </option>
              ))}
            </select>
          </label>
        </div>
        <section aria-label="Flight information">
          <h2>Flight information</h2>
          {match.costs?.routes?.length ? (
            match.costs.routes.map((route, i) => (
              <Flight key={i} route={route} destination={match.destination} />
            ))
          ) : (
            <Flight destination={match.destination} />
          )}
        </section>
        <AccommodationStay key={match.id} match={match} />
        <section id="recommended-stays-map" aria-label="Recommendation map" tabIndex={-1}>
          <h2>Explore the recommended stays</h2>
          <div className="rec-explore">
            <ol aria-label="Ranked recommendations">
              {matches.map((m, i) => (
                <li key={m.id}>
                  <button aria-pressed={i === selected} onClick={() => setSelected(i)}>
                    <b>{i + 1}</b>
                    <span>
                      <strong>{m.accommodation?.name || m.destination}</strong>
                      <small>
                        {m.destination}, {m.country}
                      </small>
                    </span>
                  </button>
                </li>
              ))}
            </ol>
            {matches.some(locationOf) ? (
              <Atlas matches={matches} selected={selected} onSelect={setSelected} />
            ) : (
              <p>Map coordinates unavailable for these stays.</p>
            )}
          </div>
        </section>
        <DailyItinerary key={"daily-" + match.id} match={match} matches={matches} />
      </div>
    </article>
  );
}
