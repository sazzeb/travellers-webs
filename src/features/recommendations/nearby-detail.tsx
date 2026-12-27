import { usePhotoFallback } from './use-photo-fallback';
import { useQuoteExpired } from './use-quote-expired';
import { useState, type ReactNode } from 'react';
import {
  type NearbyStay,
  type NearbyResults,
  quoted,
  distance,
  stayDate,
  propertyTotal,
} from './nearby-listing';
import { roomPrice } from './room-rates';
import { usd } from '@/lib/currency';
import { Icon } from '@/components/ui/icon';
import type { Recommendation } from './types';

export function Photo({ stay, gallery = false }: { stay: NearbyStay; gallery?: boolean }) {
  const [index, setIndex] = useState(0);
  const { available, reject } = usePhotoFallback();
  const photos = stay.photos.filter(available);
  const current = index % (photos.length || 1);
  const photo = photos[current];
  const image = photo ? (
    <img
      key={photo}
      src={photo.replace(/^http:/i, 'https:')}
      alt={stay.name}
      loading={gallery ? 'eager' : 'lazy'}
      onError={() => reject(photo)}
    />
  ) : (
    <span className="near-placeholder">
      <Icon name="bed" />
    </span>
  );
  if (!gallery) return image;
  return (
    <div className="stay-scene">
      {image}
      <span className="stay-distance">
        <Icon name="pin" size={16} />
        {distance(stay)} away
      </span>
      {photos.length > 1 && (
        <div>
          <button
            aria-label="Previous photo"
            onClick={() => setIndex((current + photos.length - 1) % photos.length)}
          >
            ←
          </button>
          <b aria-live="polite">
            {current + 1} / {photos.length}
          </b>
          <button aria-label="Next photo" onClick={() => setIndex((current + 1) % photos.length)}>
            →
          </button>
        </div>
      )}
    </div>
  );
}

export function StayDetail({
  stay,
  original,
  results,
  length,
  party,
  heart,
  busy,
  choose,
}: {
  stay: NearbyStay;
  original: Recommendation;
  results: NearbyResults;
  length: string;
  party: string;
  heart: ReactNode;
  busy: boolean;
  choose: () => void;
}) {
  const { nights, rooms = 1 } = results;
  const isQuote = quoted(stay);
  const { accommodation, costs, itinerary } = original;
  const isExpired = useQuoteExpired(stay.expires_at) && isQuote;
  const originalExpired = useQuoteExpired(accommodation?.quote?.expires_at);
  const total = isExpired ? null : propertyTotal(stay);
  const originalTotal = isQuote
    ? original.fit?.lodging_quote_matched && !originalExpired
      ? accommodation?.quote?.total_usd_including_fees
      : undefined
    : original.lodging_price_basis === 'published guide estimate' && !accommodation?.quote
      ? costs?.lodging
      : undefined;
  const difference =
    total != null &&
    originalTotal != null &&
    nights > 0 &&
    results.start &&
    results.end &&
    itinerary?.[0]?.date === results.start &&
    itinerary.at(-1)?.date === results.end &&
    accommodation?.name &&
    costs?.currency === 'USD' &&
    (!costs.rooms || costs.rooms === rooms)
      ? Math.round((total - originalTotal) * 100) / 100
      : null;
  return (
    <>
      <div className="near-detail">
        <Photo stay={stay} gallery />
        <div className="stay-grid">
          <div>
            <div className="stay-identity">
              <div>
                <small>
                  {(stay.stay_type || 'Stay').replaceAll('_', ' ')} · {stay.city}
                </small>
                <h3>{stay.name}</h3>
              </div>
              {heart}
            </div>
            {stay.rating_out_of_five != null && (
              <div className="near-stars">
                <Icon name="star" />
                <b>{stay.rating_out_of_five} / 5</b>
                {stay.reviews > 0 && ' · ' + stay.reviews + ' reviews'}
              </div>
            )}
            {stay.address && <p>{stay.address}</p>}
            {stay.amenities.length > 0 && (
              <ul>
                {stay.amenities.map((amenity) => (
                  <li key={amenity}>
                    <Icon name="check" size={16} />
                    {amenity.replaceAll('_', ' ')}
                  </li>
                ))}
              </ul>
            )}
            {difference !== null && (
              <p>
                {isQuote ? 'Supplier quotes' : 'Guide estimates'}:{' '}
                {difference === 0
                  ? 'Same total as'
                  : usd.format(Math.abs(difference)) +
                    (difference < 0 ? ' less than' : ' more than')}{' '}
                {accommodation?.name} for the same dates.
              </p>
            )}
            {stay.description && <p>{stay.description}</p>}
            <div className="stay-source">
              {/^https?:\/\//i.test(stay.source) && (
                <a href={stay.source} target="_blank" rel="noreferrer">
                  Listing source ↗
                </a>
              )}{' '}
              {stay.attribution}
            </div>
          </div>
          <section className="stay-bill">
            <div className="stay-dates">
              <div>
                <small>Check-in</small>
                <b>{stayDate(results.start)}</b>
              </div>
              <Icon name="arrow" size={18} />
              <div>
                <small>Check-out</small>
                <b>{stayDate(results.end)}</b>
              </div>
            </div>
            <p>
              {length} · {party}
            </p>
            {nights > 0 && total == null && !isExpired && (
              <>
                {stay.published_room?.rate ? (
                  <p>
                    Published rate · {stay.published_room.name}: {roomPrice(stay.published_room)}
                  </p>
                ) : (
                  stay.published_price && <p>Guide price · {stay.published_price}</p>
                )}
                <p>Confirm the rate for your dates with the property.</p>
              </>
            )}
            {nights > 0 && total != null && (
              <>
                <div>
                  <span>
                    {usd.format(total / (nights * rooms))} × {length}
                    {rooms > 1 ? ' × ' + rooms + ' rooms' : ''}
                  </span>
                  <strong>{usd.format(total)}</strong>
                </div>
                <div className="stay-fees">
                  <span>{isQuote ? 'Supplier quote' : 'Guide estimate'}</span>
                  <span>{isQuote ? 'Fees included' : 'Fees unconfirmed'}</span>
                </div>
              </>
            )}
          </section>
        </div>
      </div>
      <div className="stay-decision">
        <div aria-live="polite">
          {nights > 0 && total != null && (
            <small>{isQuote ? 'Quoted total' : 'Estimated total'}</small>
          )}
          <strong>
            {isExpired
              ? 'Quote expired'
              : !nights
                ? 'Day trip'
                : total == null
                  ? 'Check rates'
                  : usd.format(total)}
          </strong>
        </div>
        <button className="cta" disabled={busy || isExpired} onClick={choose}>
          {busy ? 'Updating trip…' : 'Use this stay'} <Icon name="arrow" />
        </button>
      </div>
    </>
  );
}
