import { usePhotoFallback } from './use-photo-fallback';
import dynamic from 'next/dynamic';
import { useState, useRef } from 'react';
import { Icon } from '@/components/ui/icon';
import { Zoom } from './zoom';
import {
  activityCount,
  activityLabel,
  locationOf,
  stayLocation,
  type Recommendation,
} from './types';

const outings = (m: Recommendation) =>
  m.itinerary?.reduce((sum, day) => sum + activityCount(day), 0) ??
  m.fit?.scheduled_activities ??
  0;

const Atlas = dynamic(() => import('./recommendation-map'), {
  ssr: false,
  loading: () => <p role="status">Loading map…</p>,
});
const categories = ['stay', 'coverage', 'dining', 'activities'];
const score = (m: Recommendation) =>
  m.experience?.score == null ? '—' : m.experience.score.toFixed(1);
const estimate = (m: Recommendation) =>
  m.costs?.total == null
    ? 'Partial estimate'
    : m.costs.currency + ' ' + m.costs.total.toLocaleString('en-US') + ' est.';

function Thumbnail({ match, className }: { match: Recommendation; className?: string }) {
  const { available, reject } = usePhotoFallback();
  const hotel = match.accommodation;
  const rooms = hotel?.details?.room_options ?? hotel?.details?.official_site?.rooms ?? [];
  const src = [
    ...(hotel?.photos ?? []),
    ...rooms.map((room) => room.image ?? room.category_image),
  ].find(available);
  return src ? (
    <img className={className} alt="" src={src} onError={() => reject(src)} />
  ) : (
    <div className={'venue-icon ' + (className ?? '')}>
      <Icon name="bed" />
    </div>
  );
}

export function TripComparison({
  single = false,
  matches,
  selected,
  onSelect,
  go,
}: {
  single?: boolean;
  matches: Recommendation[];
  selected: number;
  onSelect: (i: number) => void;
  go: (id: string) => void;
}) {
  const [sort, setSort] = useState('');
  const [list, setList] = useState(false);
  const [zoom, setZoom] = useState(100);
  const [preview, setPreview] = useState(0);
  const dialog = useRef<HTMLDialogElement>(null);
  const stay = matches[selected];
  const point = stayLocation(stay);
  const destination = point
    ? point[1] + ',' + point[0]
    : [stay.accommodation?.name, stay.accommodation?.address, stay.destination, stay.country]
        .filter(Boolean)
        .join(', ');
  const candidate = matches[preview];
  const count = matches.length + (matches.length === 1 ? ' trip' : ' trips');
  const order = matches.map((m, i) => ({ m, i }));
  if (sort)
    order.sort(
      (a, b) =>
        (b.m.experience?.components?.[sort] ?? 0) - (a.m.experience?.components?.[sort] ?? 0),
    );
  function inspect(i: number) {
    setPreview(i);
    dialog.current?.showModal();
  }
  function open(id: string, index = preview) {
    if (dialog.current?.open) dialog.current.close();
    onSelect(index);
    requestAnimationFrame(() => go(id));
  }
  return (
    <div id="explore">
      <section id="xatlas" aria-label="Recommendation map">
        <div className="row">
          <div>
            <div className="eyebrow">TRIP DISCOVERY</div>
            <h2>Trip map</h2>
            <p>Choose a numbered pin to zoom in and get directions.</p>
          </div>
          <a className="pill" href="#xcompare">
            {single ? 'Trip scores ↓' : 'Compare scores ↓'}
          </a>
        </div>
        <div id="xgeo" className="xpanel">
          <div id="xstage">
            {matches.some(locationOf) ? (
              <Atlas matches={matches} selected={selected} onSelect={onSelect} />
            ) : (
              <p>No coordinates available.</p>
            )}
          </div>
          <div id="spot" aria-live="polite">
            <Thumbnail key={stay.id} match={stay} className="scape" />
            <div className="row">
              <b className="eyebrow">
                RANK #{selected + 1} / {stay.country}
              </b>
              <b>{score(stay)} / 100</b>
            </div>
            <h3>{stay.destination}</h3>
            <div className="rec-map-location">
              <strong>{stay.accommodation?.name}</strong>
              {stay.accommodation?.address && <span>{stay.accommodation.address}</span>}
              {!point && <small>Pin shows the destination area, not the exact property.</small>}
              <a
                className="link"
                target="_blank"
                rel="noreferrer"
                href={
                  'https://www.google.com/maps/dir/?api=1&destination=' +
                  encodeURIComponent(destination)
                }
              >
                <Icon name="compass" /> Get directions ↗
              </a>
            </div>
            <div className="xstat">
              <div>
                <small>Length</small>
                <b>{stay.itinerary?.length} days</b>
              </div>
              <div>
                <small>Activities &amp; events</small>
                <b>{outings(stay)}</b>
              </div>
              <div>
                <small>Trip estimate</small>
                <b>{estimate(stay)}</b>
              </div>
            </div>
            <button className="cta" id="xpreview" onClick={() => inspect(selected)}>
              View itinerary →
            </button>
          </div>
        </div>
      </section>
      <section id="xcompare">
        <div id="chartTabs">
          <a href="#xcompare">Trip scores</a>
          <a href="#xdaily">Daily timeline</a>
        </div>
        <div className="row">
          <div>
            <div className="eyebrow">RECOMMENDATION BREAKDOWN</div>
            <h2>{single ? 'Trip scores' : 'Compare ' + count}</h2>
          </div>
          <Zoom zoom={zoom} setZoom={setZoom} />
        </div>
        {!single && (
          <div className="xask">
            <Icon name="sparkles" />
            <b>Sort by</b>
            <div className="xmode" id="xprefs">
              {['', ...categories].map((key) => (
                <button key={key} aria-pressed={key === sort} onClick={() => setSort(key)}>
                  {key || 'Trip rank'}
                </button>
              ))}
            </div>
            <a className="link" href="#xother">
              Browse all {matches.length} ↓
            </a>
          </div>
        )}
        <div className="xpanel">
          <div id="xanswer">
            <div className="flex">
              <Icon name="sparkles" />
              <b>
                {order[0].m.destination} · {score(order[0].m)} / 100
              </b>{' '}
              Select a row to see the itinerary.
            </div>
          </div>
          <div className="xscroll">
            <div className="xplot" id="xrplot" style={{ width: zoom + '%' }}>
              <div className="xrank xlabels">
                <span>#</span>
                <span>Destination</span>
                <span>Overall score</span>
                {categories.map((k) => (
                  <span key={k}>{k}</span>
                ))}
              </div>
              {order.map(({ m, i }) => (
                <button
                  className={'xrank ' + (i === selected ? 'active' : '')}
                  key={m.id}
                  onClick={() => inspect(i)}
                >
                  <span>{i + 1}</span>
                  <span>
                    {m.destination}
                    <small> · {m.country}</small>
                  </span>
                  <div className="xbars">
                    <span>
                      <i style={{ width: (m.experience?.score ?? 0) + '%' }} />
                    </span>
                    <b>{score(m)}</b>
                  </div>
                  {categories.map((k) => {
                    const value = m.experience?.components?.[k];
                    return (
                      <span
                        key={k}
                        style={{
                          background: 'rgba(99,55,178,' + Math.min(0.45, (value ?? 0) / 24) + ')',
                        }}
                      >
                        {value?.toFixed(1) ?? '—'}
                      </span>
                    );
                  })}
                </button>
              ))}
            </div>
          </div>
          <div className="small">
            Travel Server planning scores out of 100, not guest ratings. Columns show selected
            contributions in points.
          </div>
        </div>
      </section>
      {!single && (
        <section id="xother">
          <div className="row">
            <div>
              <div className="eyebrow">MORE TRIP IDEAS</div>
              <h2>
                {matches.length} recommended {matches.length === 1 ? 'trip' : 'trips'}
              </h2>
              <p>Explore each itinerary before choosing a stay.</p>
            </div>
            <div className="xmode" id="xview">
              <button aria-pressed={!list} onClick={() => setList(false)}>
                <Icon name="grid" />
                Grid
              </button>
              <button aria-pressed={list} onClick={() => setList(true)}>
                <Icon name="list" />
                List
              </button>
            </div>
          </div>
          <div id="xgrid" className={list ? 'xlist' : ''}>
            {order.map(({ m, i }) => (
              <button
                className="xcard"
                key={m.id}
                aria-current={selected === i}
                onClick={() => open('stay', i)}
              >
                <Thumbnail match={m} />
                <em>
                  #{i + 1} · {score(m)} / 100
                </em>
                <article>
                  <small className="eyebrow">
                    {m.country} · {m.itinerary?.length} DAYS
                  </small>
                  <strong>{m.destination}</strong>
                  <p>{m.accommodation?.name}</p>
                  <div className="flex">
                    {activityLabel(outings(m))} · {estimate(m)} ↗
                  </div>
                </article>
              </button>
            ))}
          </div>
        </section>
      )}
      <dialog ref={dialog} aria-label="Itinerary preview">
        <div className="row">
          <h2>{candidate.accommodation?.name}</h2>
          <button onClick={() => dialog.current?.close()}>Close</button>
        </div>
        <p>
          {candidate.destination} · {estimate(candidate)}
        </p>
        {candidate.itinerary?.map((day) => (
          <div key={day.day}>
            <h3>
              Day {day.day} · {day.date}
            </h3>
            {day.stops?.map((stop, i) => (
              <p key={i}>
                {String(stop.start ?? '')} · {String(stop.place?.name ?? stop.label)}
              </p>
            ))}
          </div>
        ))}
        <div className="row">
          <button className="pill" onClick={() => open('xatlas')}>
            Show on map
          </button>
          <button className="pill" onClick={() => open('planner')}>
            Daily planner
          </button>
          <button className="cta" onClick={() => open('stay')}>
            View stay ↑
          </button>
        </div>
      </dialog>
    </div>
  );
}
