import { useContext, useEffect, useRef, useState } from 'react';
import { Icon } from '@/components/ui/icon';
import { TravelerId } from './traveler-id';
import { type TripResult, validateResult } from './search-result';
import type { Recommendation } from './types';

export type NearbyOptions = {
  result: TripResult;
  replace: (originId: string, replacement: TripResult) => void;
};
type Stay = {
  id: string;
  name: string;
  city: string;
  address?: string;
  description?: string;
  amenities: string[];
  stay_type?: string;
  photos: string[];
  miles: number;
  rating_out_of_five?: number;
  reviews: number;
  published_price?: string;
  total: number;
  basis: string;
  expires_at?: string;
  source: string;
  attribution: string;
};
type Results = {
  radius: number;
  nights: number;
  travelers: number;
  rooms: number;
  start?: string;
  end?: string;
  stays: Stay[];
};

const money = new Intl.NumberFormat('en-US', {
  style: 'currency',
  currency: 'USD',
  minimumFractionDigits: 0,
});
const miles = (n: number) => n + (n === 1 ? ' mile' : ' miles');
const quoted = (s: Stay) => s.basis === 'dated supplier quote';
const expired = (s: Stay) => quoted(s) && !(Date.parse(s.expires_at ?? '') > Date.now());

function Photo({ stay }: { stay: Stay }) {
  const [index, setIndex] = useState(0);
  const photo = stay.photos[index];
  return photo ? (
    <img
      src={photo.replace(/^http:/i, 'https:')}
      alt={stay.name}
      loading="lazy"
      onError={() => setIndex((i) => i + 1)}
    />
  ) : (
    <span className="near-placeholder">
      <Icon name="bed" />
    </span>
  );
}

export function NearbyStays({
  match,
  matches,
  options,
}: {
  match: Recommendation;
  matches: Recommendation[];
  options: NearbyOptions;
}) {
  const dialog = useRef<HTMLDialogElement>(null);
  const request = useRef<AbortController | null>(null);
  const list = useRef<HTMLDivElement>(null);
  const scroll = useRef(0);
  const [radius, setRadius] = useState(3);
  const [response, setResults] = useState<Results>();
  const results = response?.radius === radius ? response : undefined;
  const [detail, setDetail] = useState<Stay>();
  const [order, setOrder] = useState('Nearest first');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const traveler = useContext(TravelerId);
  const storageKey = 'travelwise:nearby:' + traveler + ':' + match.id;
  const [shortlist, setShortlist] = useState<string[]>(() => {
    try {
      const ids = JSON.parse(sessionStorage.getItem(storageKey) ?? '[]');
      return Array.isArray(ids) ? ids : [];
    } catch {
      return [];
    }
  });
  useEffect(() => () => request.current?.abort(), []);
  function close() {
    request.current?.abort();
    setBusy(false);
    setError('');
    setDetail(undefined);
    dialog.current?.close();
  }
  async function search(stay?: Stay) {
    if (busy) return;
    const controller = new AbortController();
    request.current = controller;
    setBusy(true);
    setError('');
    const { builder, interpreted } = options.result;
    const ages = interpreted?.child_ages;
    try {
      const response = await fetch(
        '/api/platform/api/v1/trips/search/nearby' + (stay ? '/replace' : ''),
        {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          signal: AbortSignal.any([controller.signal, AbortSignal.timeout(62000)]),
          body: JSON.stringify({
            search: { builder, constraints: ages?.length ? { child_ages: ages } : undefined },
            origin_id: match.id,
            radius,
            stay_id: stay?.id,
            exclude_ids: matches.map((item) => item.id),
          }),
        },
      );
      if (!response.ok) throw new Error('Nearby search unavailable');
      const data = await response.json();
      if (controller.signal.aborted) return;
      if (stay) {
        const replacement = validateResult(data);
        const next = replacement.recommendations[0] ?? replacement.alternatives?.[0];
        if (next?.id !== stay.id) {
          setError(
            replacement.no_match_reason ||
              'This stay no longer fits your trip. Choose another stay.',
          );
          return;
        }
        options.replace(match.id, replacement);
        close();
      } else {
        if (!Array.isArray(data.stays)) throw new Error('Invalid nearby results');
        setResults({ ...data, radius });
        setOrder('Nearest first');
        requestAnimationFrame(() => list.current?.scrollTo(0, 0));
      }
    } catch {
      if (!controller.signal.aborted)
        setError(
          stay
            ? 'Could not update this trip. Your original stay is unchanged. Please try again.'
            : 'Could not load nearby accommodations. Please try again.',
        );
    } finally {
      if (!controller.signal.aborted) setBusy(false);
    }
  }
  const stays = [...(results?.stays ?? [])];
  if (order === 'Lowest price') {
    const amount = (s: Stay) => (expired(s) || s.basis === 'allowance' ? Infinity : s.total);
    stays.sort((a, b) => amount(a) - amount(b));
  } else if (order === 'Top rated')
    stays.sort((a, b) => (b.rating_out_of_five ?? -1) - (a.rating_out_of_five ?? -1));
  else if (order === 'Shortlist first')
    stays.sort((a, b) => Number(shortlist.includes(b.id)) - Number(shortlist.includes(a.id)));
  const nights = results?.nights ?? 0;
  const rooms = results?.rooms ?? 1;
  const children = options.result.builder.children ?? 0;
  const adults = (results?.travelers ?? 0) - children;
  const party = [
    adults + (adults === 1 ? ' adult' : ' adults'),
    children ? children + (children === 1 ? ' child' : ' children') : '',
    rooms > 1 ? rooms + ' rooms' : '',
  ]
    .filter(Boolean)
    .join(' · ');
  const length = nights + (nights === 1 ? ' night' : ' nights');
  function heart(s: Stay) {
    const saved = shortlist.includes(s.id);
    return (
      <button
        className="near-round near-heart"
        aria-label={'Shortlist ' + s.name}
        aria-pressed={saved}
        onClick={() => {
          const ids = saved ? shortlist.filter((id) => id !== s.id) : [...shortlist, s.id];
          setShortlist(ids);
          try {
            sessionStorage.setItem(storageKey, JSON.stringify(ids));
          } catch {
            /* Keep the shortlist in memory. */
          }
        }}
      >
        <Icon name="heart" />
      </button>
    );
  }
  function info(s: Stay) {
    return (
      <div className="near-info">
        <div className="near-pin">
          <Icon name="pin" />
          {s.miles < 0.05 ? '< 0.1 miles' : miles(Number(s.miles.toFixed(1)))} ·{' '}
          {(s.stay_type || 'Stay').replaceAll('_', ' ').replace(/^./, (c) => c.toUpperCase())}
        </div>
        <h3>{s.name}</h3>
        <p>{s.amenities.slice(0, 3).join(' · ') || s.address || s.city}</p>
        {s.rating_out_of_five != null && (
          <div className="near-stars">
            <Icon name="star" />
            <b>{s.rating_out_of_five}</b>
            {s.reviews > 0 && ' · ' + s.reviews + ' reviews'}
          </div>
        )}
      </div>
    );
  }
  function price(s: Stay, full = false) {
    if (!nights) return <span>Day trip</span>;
    if (expired(s)) return <span>Quote expired</span>;
    const estimate = !quoted(s);
    const night = money.format(s.total / (nights * rooms));
    const basis = quoted(s)
      ? 'Fees included'
      : s.basis === 'allowance'
        ? 'Planning allowance'
        : 'Guide estimate';
    return full ? (
      <div className="near-cost">
        <strong>
          {[
            results?.start && results?.end ? results.start + ' → ' + results.end : length,
            party,
          ].join(' · ')}
        </strong>
        {s.published_price && <p>Published price: {s.published_price}</p>}
        <div>
          <span>
            {night} × {length}
            {rooms > 1 ? ' × ' + rooms + ' rooms' : ''}
          </span>
          <b>{money.format(s.total)}</b>
        </div>
        <div>
          <span>{basis}</span>
          <span>{estimate ? 'Fees unconfirmed' : 'Party quote'}</span>
        </div>
        <div>
          <span>{estimate ? 'Estimated total' : 'Quoted total'}</span>
          <b>{money.format(s.total)}</b>
        </div>
      </div>
    ) : (
      <>
        <div>
          <strong>{night}</strong> / night{rooms > 1 ? ' per room' : ''}
        </div>
        <span>
          {money.format(s.total)} total · {basis}
        </span>
      </>
    );
  }
  return (
    <>
      <button
        className="pill nearby-button"
        onClick={() => {
          dialog.current?.ownerDocument.defaultView?.frameElement?.scrollIntoView({
            block: 'center',
            behavior: 'instant',
          });
          dialog.current?.showModal();
        }}
      >
        <Icon name="bed" /> Nearby accommodations
      </button>
      <dialog
        className="nearby-stays"
        ref={dialog}
        aria-labelledby="near-title"
        data-wide={!!response}
        onCancel={close}
      >
        <div className="near-head">
          {detail ? (
            <button
              className="near-round near-back"
              aria-label="Back to nearby results"
              disabled={busy}
              onClick={() => {
                setDetail(undefined);
                setError('');
                requestAnimationFrame(() => list.current?.scrollTo(0, scroll.current));
              }}
            >
              <Icon name="arrow" />
            </button>
          ) : (
            <span className="near-emblem">
              <Icon name="radar" />
            </span>
          )}
          <div>
            <h2 id="near-title">{detail ? 'Stay details' : 'Nearby accommodations'}</h2>
            <p>
              {detail
                ? miles(radius) + ' radius around ' + match.accommodation?.name
                : 'Around ' + match.accommodation?.name + ' · ' + match.destination}
            </p>
          </div>
          <button className="near-round" onClick={close} aria-label="Close nearby accommodations">
            <Icon name="close" />
          </button>
        </div>
        {!detail && (
          <>
            <form
              className="near-search"
              onSubmit={(e) => {
                e.preventDefault();
                void search();
              }}
            >
              <label>
                <span>
                  Distance <b>{miles(radius)}</b>
                </span>
                <input
                  aria-label="Distance"
                  aria-valuetext={miles(radius)}
                  type="range"
                  min="1"
                  max="10"
                  step="1"
                  disabled={busy}
                  value={radius}
                  style={{ backgroundSize: ((radius - 1) / 9) * 100 + '% 7px' }}
                  onChange={(e) => {
                    setRadius(Number(e.target.value));
                    setError('');
                  }}
                />
                <small>
                  1 mi <span>10 mi</span>
                </small>
              </label>
              <button className="cta" disabled={busy}>
                <Icon name="search" />
                {busy ? 'Searching…' : 'Search'}
              </button>
            </form>
            {response && !results && !busy && !error && (
              <p className="near-prompt" role="status">
                Search again to see stays within {miles(radius)}.
              </p>
            )}
            {results && (
              <div className="near-summary">
                <div role="status">
                  <b>
                    {stays.length} {stays.length === 1 ? 'stay' : 'stays'} within{' '}
                    {miles(results.radius)}
                  </b>
                  <p>
                    {length} · {party}
                  </p>
                </div>
                <select
                  aria-label="Sort stays"
                  value={order}
                  onChange={(e) => {
                    setOrder(e.target.value);
                    list.current?.scrollTo(0, 0);
                  }}
                >
                  {['Nearest first', 'Lowest price', 'Top rated', 'Shortlist first'].map((o) => (
                    <option key={o}>{o}</option>
                  ))}
                </select>
              </div>
            )}
          </>
        )}
        {error && <p role="alert">{error}</p>}
        {detail ? (
          <div className="near-detail" key={detail.id}>
            <div className="near-image">
              <Photo stay={detail} />
            </div>
            <div className="near-property">
              {info(detail)}
              {heart(detail)}
            </div>
            {price(detail, true)}
            <button
              className="cta"
              disabled={busy || expired(detail)}
              onClick={() => void search(detail)}
            >
              {busy ? 'Updating trip…' : 'Use this stay'} <Icon name="arrow" />
            </button>
            {detail.description && <p>{detail.description}</p>}
            {/^https?:\/\//i.test(detail.source) && (
              <a className="link" href={detail.source} target="_blank" rel="noreferrer">
                Listing source ↗
              </a>
            )}
            <small>{detail.attribution}</small>
          </div>
        ) : (
          results && (
            <div className="near-list" ref={list}>
              {!stays.length && (
                <p>
                  {radius < 10
                    ? 'No other matches. Try increasing the distance.'
                    : 'No other matching stays within 10 miles.'}
                </p>
              )}
              {stays.map((s) => (
                <article key={s.id}>
                  <div className="near-image">
                    <Photo stay={s} />
                    {heart(s)}
                  </div>
                  {info(s)}
                  <div className="near-rate">
                    {price(s)}
                    <button
                      aria-label={'View details for ' + s.name}
                      disabled={busy}
                      onClick={() => {
                        scroll.current = list.current?.scrollTop ?? 0;
                        setError('');
                        setDetail(s);
                      }}
                    >
                      View details <Icon name="arrow" />
                    </button>
                  </div>
                </article>
              ))}
            </div>
          )
        )}
        <div className="near-footer">
          Straight-line distances · Prices in USD · Confirm rates and availability
        </div>
      </dialog>
    </>
  );
}
