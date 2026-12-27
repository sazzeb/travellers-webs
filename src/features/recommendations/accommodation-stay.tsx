import { useQuoteExpired } from './use-quote-expired';
import { BookButton, useBookingDraft } from '../booking/checkout';
import { countryName, travelerCount } from './trip-summary';
import { useContext, useEffect, useState, useRef, type ReactNode } from 'react';
import { TravelerId } from './traveler-id';
import { savedTrip, setTripSaved, useSavedTrips } from '@/features/account/saved-trips';
import { singleStay } from '@/features/account/trip-archive';
import { AccommodationDetails } from './accommodation-details';
import { roomCards, RoomRateLink } from './room-rates';
import { AccommodationPhoto } from './accommodation-photo';
import { NearbyStays } from './nearby-stays';
import { type NearbyOptions } from './use-nearby-stays';
import { locationOf, type Recommendation } from './types';
import { Icon } from '@/components/ui/icon';

export function AccommodationStay({
  match,
  matches,
  alternative,
  showBar,
  nearby,
  single = false,
  backLabel = 'Back to filters',
  close,
  children,
}: {
  match: Recommendation;
  matches: Recommendation[];
  alternative: boolean;
  showBar: boolean;
  nearby?: NearbyOptions;
  single?: boolean;
  backLabel?: string;
  close: () => void;
  children: ReactNode;
}) {
  const traveler = useContext(TravelerId) ?? 'guest';
  const saved = useSavedTrips(traveler).some((trip) => trip.id === match.id);
  const [tab, setTab] = useState('overview');
  const { roomIndex, setRoomIndex } = useBookingDraft();
  const [visible, setVisible] = useState(false);
  const quoteBox = useRef<HTMLElement>(null);
  const shareDialog = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const box = quoteBox.current;
    if (!box || !window.IntersectionObserver) return;
    const observer = new IntersectionObserver(([entry]) => setVisible(entry.isIntersecting), {
      root: box.ownerDocument,
    });
    observer.observe(box);
    return () => observer.disconnect();
  }, []);
  function save() {
    try {
      setTripSaved(
        traveler,
        savedTrip(match),
        !saved,
        singleStay(match, nearby?.result, alternative),
      );
    } catch {
      window.alert('Saving a stay requires browser storage.');
    }
  }
  const { accommodation: hotel, costs, fit, itinerary } = match;
  const quote = hotel?.quote;
  const expires = Date.parse(quote?.expires_at ?? '');
  const quoteExpired = useQuoteExpired(quote?.expires_at);
  if (!hotel) return null;
  const quoted = quote && fit?.lodging_quote_matched && !quoteExpired;
  const expired = !!quote && !quoted;
  const booking = quoted ? quote.booking_url : expired ? undefined : hotel.booking_url;
  const external = [
    booking,
    hotel.details?.website_status === 'unverified_property' ? undefined : hotel.website,
    fit?.stay_search_url,
  ].find((url) => url && /^https?:\/\//i.test(url));
  const money = (amount: number) =>
    [costs?.currency, amount.toLocaleString('en-US', { maximumFractionDigits: 2 })]
      .filter(Boolean)
      .join(' ');
  const guests = travelerCount(match);
  const nights = itinerary?.length ? itinerary.length - 1 : null;
  const type =
    hotel.stay_type?.replaceAll('_', ' ').replace(/^./, (c) => c.toUpperCase()) || 'Stay';
  const destination = match.destination.replaceAll('/', ' · ');
  const country = countryName(match.country);
  const region =
    nearby &&
    hotel.regions?.findLast(
      (name) => name !== country && !destination.includes(name) && !name.includes('/'),
    );
  const rating =
    hotel.rating_out_of_five == null ? null : Number(hotel.rating_out_of_five.toFixed(2));
  const site = hotel.details?.official_site;
  const rooms = roomCards(hotel);
  const room = rooms[roomIndex];
  const reviews = site?.rating?.count ?? hotel.reviews?.length;
  const photos = matches.flatMap((m) => m.accommodation?.photos?.slice(0, 1) ?? []).slice(0, 3);
  const label = alternative ? 'Alternative' : 'Recommendation';
  const estimate =
    !expired && nights !== 0 && match.lodging_price_basis === 'published guide estimate'
      ? costs?.nightly_allowance_per_unit
      : undefined;
  const allowance = !quoted && !expired && nights !== 0 && estimate == null;
  const guide = allowance && !rooms.some((r) => r.rate) && hotel.published_price;
  const rate = quoted
    ? money(quote.total_usd_including_fees)
    : estimate != null
      ? money(estimate)
      : expired
        ? 'Quote expired'
        : nights === 0
          ? 'Day trip'
          : 'Check rates';
  const unit = quoted ? ' / stay' : estimate != null ? ' / night' : '';
  const summary = quoted
    ? 'Including fees'
    : estimate != null
      ? 'Guide estimate per unit'
      : 'Confirm with property';
  const reviewLink = (
    <>
      {rating != null && (
        <>
          <Icon name="star" />
          <b aria-label={rating + ' out of 5'}>
            {rating}
            {!nearby && ' / 5'}
          </b>
        </>
      )}
      {!!reviews && (
        <a href="#reviews" className="link">
          {reviews} {site?.rating?.kind ?? (reviews === 1 ? 'review' : 'reviews')}
        </a>
      )}
    </>
  );
  const actions = (
    <>
      <button
        className="pill"
        aria-label="Share stay"
        onClick={() => shareDialog.current?.showModal()}
      >
        <Icon name="share" />
        Share
      </button>
      <button
        className={saved ? 'pill on' : 'pill'}
        aria-label={saved ? 'Unsave stay' : 'Save stay'}
        aria-pressed={saved}
        onClick={save}
      >
        <Icon name="heart" />
        <span>{saved ? 'Saved' : 'Save'}</span>
      </button>
    </>
  );
  const sections = ['Overview', 'Amenities', 'Rooms', 'Policies', 'Location', 'Reviews', 'Extras'];
  return (
    <>
      <div id="stay" role="region" aria-labelledby="stay-name">
        <div className="flex crumb">
          <button onClick={close} aria-label={backLabel}>
            Stays
          </button>
          <Icon name="chevron" />
          {country}
          <Icon name="chevron" />
          {region && (
            <>
              {region}
              <Icon name="chevron" />
            </>
          )}
          <b>{destination}</b>
          {!nearby && !single && (
            <a href="#xother" className="link">
              {label} {matches.indexOf(match) + 1} of {matches.length}
            </a>
          )}
        </div>
        <div className="stay-heading">
          <div className="row mobile-meta">
            <small>
              {label.toUpperCase()} · {country}
            </small>
            <div className="flex">{reviewLink}</div>
          </div>
          <div className="row">
            <h1 id="stay-name" tabIndex={-1}>
              {hotel.name}
            </h1>
            <div className="flex desktop-actions">{actions}</div>
          </div>
          <div className="flex meta">
            <span className="flex desktop-meta">
              {reviewLink} {nearby && (rating != null || !!reviews) ? '· ' : ''}
              {type} ·
            </span>
            <Icon name="pin" />
            {[destination, region, country].filter(Boolean).join(', ')}
            {locationOf(match) && (
              <a href="#location" className="link">
                View location
              </a>
            )}
            {nearby && <NearbyStays match={match} matches={matches} options={nearby} />}
            <BookButton />
          </div>
        </div>
        <div className="mhero">
          <AccommodationPhoto name={hotel.name} photos={hotel.photos} />
          <div id="mactions">{actions}</div>
        </div>
        {!single && (
          <div id="hub">
            <div className="row">
              <b>Trip recommendations</b>
              <a href="#xother">See all {matches.length} ↗</a>
            </div>
            <div className="tiles">
              <a href="#xatlas">
                <div id="miniMap">
                  <Icon name="map" />
                </div>
                Trip map
              </a>
              <a href="#xcompare">
                <div id="miniPlot">
                  {matches.slice(0, 4).map((m) => (
                    <i key={m.id} style={{ width: (m.experience?.score ?? 0) + '%' }} />
                  ))}
                </div>
                Charts
              </a>
              <a href="#xother">
                <div id="miniTrips">
                  {photos.length ? (
                    photos.map((src, i) => <img alt="" key={i} src={src} />)
                  ) : (
                    <Icon name="layers" />
                  )}
                </div>
                {matches.length} trips
              </a>
            </div>
          </div>
        )}
      </div>
      <dialog ref={shareDialog} aria-label="Share stay">
        <div className="row">
          <h2>Share this stay</h2>
          <button onClick={() => shareDialog.current?.close()}>Close</button>
        </div>
        <textarea
          readOnly
          onFocus={(e) => e.target.select()}
          rows={5}
          value={[
            hotel.name,
            destination,
            country,
            hotel.address,
            hotel.website || fit?.stay_search_url,
          ]
            .filter(Boolean)
            .join('\n')}
        />
      </dialog>
      <div className="layout">
        <article>
          <div className="row tabs" id="tabs">
            {sections.map((name) => (
              <a
                key={name}
                href={'#' + name.toLowerCase()}
                className={tab === name.toLowerCase() ? 'active' : ''}
                onClick={() => setTab(name.toLowerCase())}
              >
                {name}
              </a>
            ))}
          </div>
          <section id="overview">
            <h2>
              {type} in {destination}
            </h2>
            {hotel.description && <p>{hotel.description}</p>}
            {children}
            <button className="link" onClick={close}>
              {backLabel}
            </button>
          </section>
          <section id="amenities">
            <h2>What’s included</h2>
            {hotel.amenities?.length ? (
              <div className="amen" id="amen">
                {hotel.amenities.map((amenity, i) => (
                  <div className="flex" key={i}>
                    <Icon name={/wi-?fi/i.test(amenity) ? 'wifi' : 'check'} />
                    {amenity}
                  </div>
                ))}
              </div>
            ) : (
              <p>Confirm amenities with the property.</p>
            )}
          </section>
          <AccommodationDetails match={match} selected={roomIndex} choose={setRoomIndex} />
        </article>
        {costs && (
          <aside id="stayQuote" ref={quoteBox} aria-label="Stay price and booking">
            <div className="row">
              <div>
                <strong id="rate">{rate}</strong>
                {unit}
              </div>
              {rating != null && (
                <span className="flex small">
                  <Icon name="star" />
                  {rating}
                </span>
              )}
            </div>
            <div id="roomname">{summary}</div>
            {guide && <p className="small">Guide price: {guide} · Not a quote for your dates.</p>}
            {room && (
              <div className="room-reference">
                <b>{room.name}</b>
                <RoomRateLink className="link" room={room} />
                <small>
                  {room.rate
                    ? 'Published rate, not a quote for your dates.'
                    : 'Confirm availability and price with the property.'}{' '}
                  Selecting a room does not change the trip estimate or guarantee availability.
                </small>
              </div>
            )}
            <div className="panel">
              <label>
                CHECK-IN
                <input type="date" readOnly value={itinerary?.[0]?.date || ''} />
              </label>
              <label>
                CHECK-OUT
                <input type="date" readOnly value={itinerary?.at(-1)?.date || ''} />
              </label>
              <label>
                GUESTS
                <input
                  readOnly
                  value={
                    [
                      guests ? guests + (guests === 1 ? ' traveler' : ' travelers') : null,
                      costs.rooms ? costs.rooms + (costs.rooms === 1 ? ' room' : ' rooms') : null,
                    ]
                      .filter(Boolean)
                      .join(' · ') || 'See trip filters'
                  }
                />
              </label>
            </div>
            <div className="cost" id="bill">
              {Object.entries({
                [allowance ? 'Lodging allowance' : 'Lodging']: costs.lodging,
                Transport: costs.transport,
                Meals: costs.meals,
                Activities: costs.activities,
                Tickets: costs.event_tickets_usd || undefined,
                Shopping: costs.shopping_allowance_usd || undefined,
                'Budget remaining': costs.remaining_usd ?? undefined,
                'Trip estimate': costs.total ?? null,
              }).map(
                ([name, value]) =>
                  value !== undefined && (
                    <div className="row" key={name}>
                      <span>{name}</span>
                      <b>{value == null ? 'Incomplete' : money(value)}</b>
                    </div>
                  ),
              )}
            </div>
            {external && (
              <a
                id="reserve"
                href={external}
                target="_blank"
                rel="noopener noreferrer"
                className="cta wide"
              >
                {external === booking
                  ? 'View booking options'
                  : external === hotel.website
                    ? 'Visit listed website'
                    : 'Search hotel rates'}{' '}
                <Icon name="arrow" />
              </a>
            )}
            <p className="small">
              {quoted
                ? 'Valid until ' + new Date(expires).toLocaleString()
                : expired
                  ? 'Quote expired. Check rates with the property.'
                  : 'Planning estimate · Not a verified booking price.'}
            </p>
          </aside>
        )}
      </div>
      {costs && showBar && !visible && (
        <div id="bookbar">
          <div>
            <strong>{rate}</strong>
            {unit}
            <small>{summary}</small>
          </div>
          <a className="cta" href="#stayQuote">
            Check rates <Icon name="arrow" />
          </a>
        </div>
      )}
    </>
  );
}
