'use client';
import { wholeDollars } from '@/lib/currency';
import { useEffect, useRef, useState } from 'react';
import { type Recommendation, type FlightLeg, type Route } from './types';
import { Icon } from '@/components/ui/icon';
import { TripComparison } from './trip-comparison';
import { AccommodationStay } from './accommodation-stay';
import type { NearbyOptions } from './use-nearby-stays';
import { DailyItinerary } from './daily-itinerary';
import { BookingScope } from '../booking/checkout';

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
        <span aria-hidden="true">{estimated ? '✈' : '→'}</span>
        <strong>{route?.destination_airport || destination}</strong>
      </div>
      {offer?.outbound && <Leg label="Outbound" leg={offer.outbound} />}
      {offer?.inbound && <Leg label="Return" leg={offer.inbound} />}
      <p>
        {offer?.group_round_trip_usd != null
          ? 'Round-trip offer · ' +
            wholeDollars.format(offer.group_round_trip_usd) +
            ' for your party'
          : estimated && route?.round_trip_per_person_usd != null
            ? 'Estimated round trip · ' +
              wholeDollars.format(route.round_trip_per_person_usd) +
              ' per person'
            : route?.group_round_trip_usd != null
              ? route.mode +
                ' · estimated round trip ' +
                wholeDollars.format(route.group_round_trip_usd)
              : 'No verified fare for this route.'}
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

const missingLabels: Record<string, string> = {
  rating_out_of_five: 'guest rating',
  booking_url: 'booking link',
  multiple_photos: 'full photo gallery',
  room_types: 'room details',
};

export function RecommendationPage({
  matches,
  nearby,
  single = false,
  backLabel,
  close,
  alternative: defaultAlternative = false,
  unverified = [],
  notes = [],
}: {
  matches: Recommendation[];
  nearby?: NearbyOptions;
  single?: boolean;
  backLabel?: string;
  close: () => void;
  alternative?: boolean;
  unverified?: string[];
  notes?: string[];
}) {
  const [selected, setSelected] = useState(() =>
    Math.max(
      0,
      matches.findIndex((stay) => stay.id === nearby?.result.selectedStayId),
    ),
  );
  const [activeTab, setTab] = useState(0);
  const dock = useRef<HTMLDivElement>(null);
  const doc = () => dock.current?.ownerDocument;
  const pages = ['stay', 'planner', 'xatlas', 'xcompare', 'xother'];
  useEffect(() => {
    const root = dock.current?.ownerDocument;
    const win = root?.defaultView;
    if (!win || !root) return;
    const track = () => {
      let tab = 0;
      for (const [id, index] of [
        ['planner', 1],
        ['xdaily', 3],
        ['xatlas', 2],
        ['xcompare', 3],
        ['xother', 4],
      ] as const) {
        const section = root.getElementById(id);
        if (section && section.getBoundingClientRect().top <= 120) tab = index;
      }
      setTab(tab);
    };
    win.addEventListener('scroll', track, { passive: true });
    return () => win.removeEventListener('scroll', track);
  }, []);
  function go(id: string) {
    if (id === 'stay') {
      doc()?.defaultView?.scrollTo({ top: 0, behavior: 'instant' });
      doc()?.getElementById('stay-name')?.focus({ preventScroll: true });
    } else doc()?.getElementById(id)?.scrollIntoView();
  }
  const match = matches[selected];
  const alternative = match.nearbyAlternative ?? defaultAlternative;
  const count = matches.length + (matches.length === 1 ? ' trip' : ' trips');
  const gaps = [
    ...new Set([
      ...unverified,
      ...(match.unconfirmed_preferences ?? []),
      ...Object.values(match.preference_review ?? {}).flat(),
      ...(match.fit?.unmatched_interests ?? []),
    ]),
  ];
  const missing = match.fit?.missing_stay_fields.map((key) => missingLabels[key] ?? key);
  const confirmed = match.fit?.matched_interests ?? [];
  const gapText = 'Preferences not confirmed: ' + gaps.join(', ') + '.';
  const routes = match.costs?.routes;
  const flying =
    !routes?.length || routes.some((r) => r.mode === 'fly' || r.mode?.includes('flight'));
  const transport = flying ? 'Flight information' : 'Getting there';
  return (
    <>
      <div id="dock" ref={dock}>
        {['Stay', 'Planner', 'Map', 'Charts', ...(single ? [] : [count])].map((label, i) => (
          <button key={label} aria-current={activeTab === i} onClick={() => go(pages[i])}>
            <Icon name={['bed', 'calendar', 'map', 'chart', 'layers'][i]} />
            {label}
          </button>
        ))}
      </div>
      <BookingScope key={match.id} stay={match} source={nearby?.result} alternative={alternative}>
        <AccommodationStay
          key={match.id}
          single={single}
          backLabel={backLabel}
          match={match}
          matches={matches}
          nearby={
            nearby && {
              ...nearby,
              replace(origin, replacement) {
                nearby.replace(origin, replacement);
                requestAnimationFrame(() => go('stay'));
              },
            }
          }
          close={close}
          alternative={alternative}
          showBar={activeTab === 0}
        >
          {alternative && (
            <details className="review">
              <summary>No exact match · Check these details before booking</summary>
              {!!gaps.length && <p>{gapText}</p>}
              {!!missing?.length && <p>Not supplied: {missing.join(', ')}.</p>}
              {!match.fit?.lodging_quote_matched && <p>No verified stay price for this trip.</p>}
            </details>
          )}
          {!!confirmed.length && (
            <p>
              <b>Matches your interests · </b>
              {confirmed.map((s) => s.replaceAll('_', ' ')).join(', ')}
            </p>
          )}
          <div role="region" aria-label={transport}>
            <details>
              <summary>
                {transport} · {routes?.[0]?.origin_airport || routes?.[0]?.from || 'Origin'} →{' '}
                {match.destination}
              </summary>
              {routes?.length ? (
                routes.map((route, i) => (
                  <Flight key={i} route={route} destination={match.destination} />
                ))
              ) : (
                <Flight destination={match.destination} />
              )}
            </details>
          </div>
          <details>
            <summary>Sources & planning assumptions</summary>
            {[...new Set([...(match.flags ?? []), ...(match.nearbyNotes ?? notes)])].map((note) => (
              <p key={note}>{note}</p>
            ))}
          </details>
        </AccommodationStay>
        <DailyItinerary
          key={'daily-' + match.id}
          match={match}
          matches={matches}
          select={setSelected}
        />
      </BookingScope>
      <TripComparison
        single={single}
        matches={matches}
        selected={selected}
        onSelect={setSelected}
        go={go}
      />
    </>
  );
}
