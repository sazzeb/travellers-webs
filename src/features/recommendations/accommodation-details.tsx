import { detail, display } from './listing-values';
import { StopPhoto } from './daily-itinerary';
import { useRef, useState } from 'react';
import { Icon } from '@/components/ui/icon';
import { locationOf, type Recommendation, type PublishedRoom } from './types';

const inspectionNotes: Record<string, string> = {
  cached: 'The website could not be refreshed. Showing previously collected details.',
  access_restricted: 'The property website did not allow an automated check.',
  unverified_property: 'The listed website could not be verified for this property.',
  unavailable: 'The property website was unavailable when checked.',
  timed_out: 'The property website did not respond in time.',
  no_website: 'No property website was listed.',
};

export function roomCards(hotel: NonNullable<Recommendation['accommodation']>): PublishedRoom[] {
  const cards = hotel.details?.room_options ?? hotel.details?.official_site?.rooms ?? [];
  const names = new Set(cards.map((r) => r.name.trim().toLowerCase()));
  const extra = (hotel.room_types ?? []).filter((name) => !names.has(name.trim().toLowerCase()));
  const source =
    [
      hotel.quote ? undefined : hotel.booking_url,
      hotel.details?.website_status === 'unverified_property' ? undefined : hotel.website,
    ].find((url) => url && /^https?:\/\//i.test(url)) || '#stayQuote';
  return [...cards, ...extra.map((name) => ({ name, source }))];
}

export function roomPrice({ rate, rate_url }: PublishedRoom) {
  if (!rate && rate_url) return 'Check rate for dates';
  if (!rate) return 'Check rate';
  const amount = new Intl.NumberFormat('en-US', {
    style: 'currency',
    currency: rate.currency,
    minimumFractionDigits: 0,
    maximumFractionDigits: 2,
  }).format(rate.amount);
  return (rate.from_price ? 'From ' : '') + amount + (rate.per_night ? ' / night' : '');
}

export function RoomRateLink({
  room,
  className,
  close,
}: {
  room: PublishedRoom;
  className?: string;
  close?: () => void;
}) {
  const href = room.rate_url || room.link || room.source;
  const local = href === '#stayQuote';
  return (
    <a
      className={className}
      href={href}
      target={local ? undefined : '_blank'}
      rel="noreferrer"
      onClick={local ? close : undefined}
    >
      {roomPrice(room)} {local ? '↓' : '↗'}
    </a>
  );
}

function PropertyImage({
  src,
  name,
  room = false,
}: {
  src?: string;
  name: string;
  room?: boolean;
}) {
  const [failed, setFailed] = useState(false);
  return src && !failed ? (
    <img
      src={src}
      loading="lazy"
      referrerPolicy="no-referrer"
      alt={name}
      onError={() => setFailed(true)}
    />
  ) : room ? (
    <span className="room-placeholder">
      <Icon name="bed" />
      Photo unavailable
    </span>
  ) : null;
}

function RoomImage({ room }: { room: PublishedRoom }) {
  const category = !room.image && room.category_image && room.category_name;
  return (
    <>
      <PropertyImage
        key={room.image || room.category_image}
        src={room.image || room.category_image}
        name={category || room.name}
        room
      />
      {category && <span className="category-caption">{category} · shared gallery</span>}
    </>
  );
}

export function AccommodationDetails({
  match,
  selected,
  choose,
}: {
  match: Recommendation;
  selected: number;
  choose: (index: number) => void;
}) {
  const hotel = match.accommodation;
  const [expanded, setExpanded] = useState(false);
  const [preview, setPreview] = useState(0);
  const dialog = useRef<HTMLDialogElement>(null);
  if (!hotel) return null;
  const pt = locationOf(match);
  const site = hotel.details?.official_site;
  const cards = roomCards(hotel);
  const current = cards[preview];
  function inspect(index: number) {
    setPreview(index);
    dialog.current?.showModal();
  }
  const policies = [
    detail('Check-in', hotel.checkin),
    detail('Check-out', hotel.checkout),
    detail('Booking policies', hotel.booking_policies),
    !cards.some((room) => room.rate) &&
      detail('Published guide price · confirm with property', hotel.published_price),
  ];
  const info: Record<string, unknown> = hotel;
  const extras = match.itinerary?.flatMap((day) => day.stops ?? []).slice(0, 3) ?? [];
  const services = site?.services ?? [];
  return (
    <>
      <section id="rooms">
        <h2>{cards.length ? 'Choose your room' : 'Room details'}</h2>
        <div id="choices">
          {cards.map((room, index) => (
            <div
              key={index}
              hidden={!expanded && index !== selected && index >= (selected >= 3 ? 2 : 3)}
              className={'room site-room' + (selected === index ? ' selected' : '')}
            >
              <button
                className="room-photo"
                onClick={() => inspect(index)}
                aria-label={'View details for ' + room.name}
              >
                <RoomImage room={room} />
              </button>
              <div>
                <h3>
                  <button onClick={() => inspect(index)}>{room.name}</button>
                </h3>
                {room.description && <p className="room-summary">{room.description}</p>}
                {room.guests && (
                  <p>
                    Up to {room.guests} {room.guests === 1 ? 'guest' : 'guests'}
                  </p>
                )}
                <div className="row">
                  <RoomRateLink room={room} />
                  <button
                    className={selected === index ? 'cta' : 'pill'}
                    aria-pressed={selected === index}
                    onClick={() => choose(index)}
                  >
                    {selected === index ? 'Selected' : 'Choose'}
                  </button>
                </div>
              </div>
            </div>
          ))}
          {!cards.length && display(hotel.details?.guide_room_notes)}
        </div>
        {cards.length > 3 && (
          <button
            className="pill room-toggle"
            aria-controls="choices"
            aria-expanded={expanded}
            onClick={() => setExpanded(!expanded)}
          >
            {expanded ? 'Show fewer rooms' : 'Show all ' + cards.length + ' rooms'}
            <Icon name="chevron" />
          </button>
        )}
        {current && (
          <dialog className="room-dialog" ref={dialog} aria-label="Room details">
            <div className="row">
              <h3>{current.name}</h3>
              <button className="pill" onClick={() => dialog.current?.close()}>
                Close
              </button>
            </div>
            <div className="room-zoom">
              <RoomImage key={preview} room={current} />
            </div>
            <p>{current.description}</p>
            {current.guests && (
              <p>
                Up to {current.guests} {current.guests === 1 ? 'guest' : 'guests'}
              </p>
            )}
            <div className="row">
              <RoomRateLink room={current} close={() => dialog.current?.close()} />
              <button
                className="cta"
                onClick={() => {
                  choose(preview);
                  dialog.current?.close();
                }}
              >
                {preview === selected ? 'Selected' : 'Choose'}
              </button>
            </div>
          </dialog>
        )}
        <p className="small">
          {cards.some((room) => room.rate) && 'Published prices are not quotes for your dates. '}
          {!(hotel.details?.room_refresh_pending && hotel.details?.website_status === 'timed_out') &&
            inspectionNotes[hotel.details?.website_status ?? '']} Confirm room availability and rates
          with the property.
        </p>
        {site?.offers?.map((offer) => (
          <a className="link" key={offer.link} href={offer.link} target="_blank" rel="noreferrer">
            {offer.name} ↗
          </a>
        ))}
      </section>
      <section id="policies">
        <h2>Before you arrive</h2>
        {policies.some(Boolean) ? (
          <dl>{policies}</dl>
        ) : (
          <p>Ask the property about check-in, check-out and cancellations.</p>
        )}
      </section>
      <section id="location">
        <h2>Location & contact</h2>
        <p>
          {hotel.address || match.destination}
          <br />
          {hotel.hours}
        </p>
        <div className="row">
          {pt && (
            <a
              className="link"
              target="_blank"
              rel="noreferrer"
              href={
                'https://www.openstreetmap.org/?mlat=' +
                pt[1] +
                '&mlon=' +
                pt[0] +
                '#map=16/' +
                pt[1] +
                '/' +
                pt[0]
              }
            >
              Open map ↗
            </a>
          )}
          <span>{hotel.phone}</span>
          {hotel.details?.website_status !== 'unverified_property' && display(hotel.website)}
        </div>
      </section>
      <section id="reviews">
        <h2>{hotel.details?.foursquare ? 'Reviews & visitor tips' : 'Guest reviews'}</h2>
        {site?.rating && (
          <a className="link" href={site.rating.source} target="_blank" rel="noreferrer">
            {site.rating.score} / {site.rating.scale} · {site.rating.count} {site.rating.kind} on
            the listed website ↗
          </a>
        )}
        {hotel.reviews?.length
          ? hotel.reviews.map((review, i) => <p key={i}>{review}</p>)
          : !site?.rating && <p>No guest reviews were supplied for this stay.</p>}
      </section>
      <section id="extras">
        <h2>
          {services.length
            ? hotel.stay_type === 'resort'
              ? 'At the resort'
              : 'At the property'
            : 'More in ' + match.destination}
        </h2>
        <div className="extras">
          {services.length
            ? services.map((service, i) => (
                <a
                  key={i}
                  className="site-service"
                  href={service.link}
                  target="_blank"
                  rel="noreferrer"
                >
                  <PropertyImage src={service.image} name={service.name} />
                  {service.name} ↗
                </a>
              ))
            : extras.map((stop, i) => (
                <a key={i} href="#planner" className="site-service">
                  <StopPhoto stop={stop} compact />
                  {String(stop.place?.name ?? stop.label ?? 'Activity')} ↗
                  {stop.place?.kind !== 'buy' && stop.price_tag && (
                    <small>
                      {stop.price_tag.label} · {stop.price_tag.basis}
                    </small>
                  )}
                </a>
              ))}
        </div>
        <a className="link" href="#planner">
          Explore activities & events ↓
        </a>
      </section>
      <section>
        <h3>Listing information</h3>
        {site && (
          <details>
            <summary>
              {site.cached_at
                ? 'Hotel website · last successful check'
                : site.reviewed_at
                  ? 'Hotel website · reviewed snapshot'
                  : 'Hotel website · checked'}{' '}
              {(site.cached_at ?? site.reviewed_at ?? site.checked_at)?.slice(0, 10)}
            </summary>
            {site.sources.map((src, i) => (
              <a key={i} className="link" target="_blank" rel="noreferrer" href={src}>
                {src}
              </a>
            ))}
          </details>
        )}
        <dl className="small">
          {detail('Source', info.source)}
          {detail('Original listing', hotel.details?.listing_source)}
          {detail('Attribution', info.attribution)}
          {detail('Last updated', info.last_updated)}
          {detail('Quality notes', info.quality_notes)}
        </dl>
        {hotel.photos
          ?.filter((url) => url.startsWith('https://commons.wikimedia.org/wiki/Special:FilePath/'))
          .map((url, i) => (
            <a
              key={url}
              target="_blank"
              rel="noreferrer"
              className="link"
              href={url.replace('Special:FilePath/', 'File:')}
            >
              Photo {i + 1} · author and license ↗
            </a>
          ))}
      </section>
    </>
  );
}
