import { usd } from '@/lib/currency';
import { web, text } from './venue-links';
import { Icon } from '@/components/ui/icon';
import { detail } from './listing-values';
import type { Visit } from './types';
import { DetailIcon, VenueLink } from './stop-detail-controls';
import { visitTimeRange, formatClockTime } from './visit-time';

function bookingPrice(stop: Visit, guests: number | undefined) {
  const p = stop.place;
  if (p?.kind === 'buy') return null;
  const per = p?.visit_price_per_person_usd;
  const total =
    typeof stop.estimated_party_price_usd === 'number'
      ? stop.estimated_party_price_usd
      : typeof per === 'number' && guests
        ? per * guests
        : undefined;
  if (total != null) {
    const formula =
      typeof per === 'number' && guests && Math.abs(per * guests - total) < 0.01
        ? usd.format(per) + ' × ' + guests + (guests === 1 ? ' traveler' : ' travelers') + ' · '
        : '';
    return {
      value: total === 0 ? 'Free' : usd.format(total),
      note: total === 0 ? 'No charge in this plan' : formula + 'Estimated total',
    };
  }
  const tag = stop.price_tag;
  if (tag && tag.basis !== 'Not verified') return { value: tag.label, note: tag.basis };
  if (typeof per === 'number') return { value: usd.format(per), note: 'Per traveler' };
  return { value: 'Check price', note: 'Confirm current rates with the venue' };
}

export function VenueDetails({
  stop,
  area,
  guests,
}: {
  stop: Visit;
  area: string;
  guests?: number;
}) {
  const p = stop.place ?? {};
  const name = text(p.name) || text(stop.label) || 'Activity';
  const { start, end } = visitTimeRange(stop);
  const price = bookingPrice(stop, guests);
  const site = web(p.website),
    booking = web(p.booking_url),
    source = web(p.source);
  const tags = Array.isArray(p.tags) ? p.tags.map(text).filter(Boolean) : [];
  const category =
    text(p.event_category) ||
    tags[0] ||
    {
      eat: 'Restaurant',
      drink: 'Food & dining',
      buy: 'Shopping',
      see: 'Attraction',
      event: 'Event',
    }[text(p.kind)] ||
    'Activity';
  const rating = typeof p.rating_out_of_five === 'number' ? '★ ' + p.rating_out_of_five : '';
  const coords = typeof p.lat === 'number' && typeof p.lon === 'number' ? p.lat + ', ' + p.lon : '';
  const city = text(p.city);
  const location =
    [text(p.address), city && !text(p.address).includes(city) ? city : '', text(p.country)]
      .filter(Boolean)
      .join(', ') || area;
  const map =
    'https://www.google.com/maps/search/?api=1&query=' +
    encodeURIComponent(coords || name + ', ' + location);
  const extra = p.details as Record<string, unknown> | undefined;
  const information = [
    detail('Directions', extra?.directions),
    detail('Booking policies', p.booking_policies),
    detail('Menu items', p.menu_items),
    detail('Upgrades', p.upgrades),
    detail('Confirm with venue', stop.needs_confirmation),
  ].filter(Boolean);
  const photos = new Set<string>();
  for (const field of [
    p.photo_credits,
    extra?.photo_credits,
    p.photo_sources,
    extra?.photo_sources,
    p.photos,
  ]) {
    if (!field) continue;
    const urls = typeof field === 'object' ? Object.values(field) : [field];
    for (const raw of urls) {
      const url = web(raw);
      if (url) photos.add(url);
    }
  }
  const phone = text(p.phone);
  const published = text(p.published_price);
  const badge = !price
    ? 'Shopping'
    : price.value === 'Free'
      ? 'Free entry'
      : p.kind === 'event' && booking
        ? 'Ticketed event'
        : booking
          ? 'Reservation preview'
          : 'Venue information';
  const menu = web(p.menu);
  const priceSource = web(stop.price_tag?.source);
  const [action, actionText] =
    [
      [booking, p.kind === 'event' ? 'Review tickets' : 'Review booking'],
      [site, 'Visit website'],
      [menu, 'View menu'],
      [priceSource || source, 'View listing'],
    ].find(([url]) => url) ?? [];
  return (
    <>
      <div className="twTop">
        <div>
          <b className="twTitle">{name}</b>
          <span className="twCaption">
            {[category.charAt(0).toUpperCase() + category.slice(1), rating]
              .filter(Boolean)
              .join(' · ')}
          </span>
        </div>
        <span className="twBadge">
          {price?.value === 'Free' ? <Icon name="check" /> : <DetailIcon name="ticket" />}
          {badge}
        </span>
      </div>
      {text(p.description) && <p>{text(p.description)}</p>}
      <div className="twSplit">
        <div>
          <span className="twLabel">
            <Icon name="pin" />
            Location
          </span>
          {location}
          <span className="twCaption">
            {coords
              ? [p.lat, p.lon].map((n) => Number(n).toFixed(5)).join(', ')
              : !p.address
                ? 'Meeting point unconfirmed'
                : ''}
          </span>
          <div className="twLinks">
            <VenueLink url={map}>Search map</VenueLink>
            {!price && booking !== site && <VenueLink url={booking}>Booking</VenueLink>}
            {(!price || site !== action) && <VenueLink url={site}>Website</VenueLink>}
            {menu !== site && (!price || menu !== action) && <VenueLink url={menu}>Menu</VenueLink>}
            {phone && /\d/.test(phone) && (
              <a href={'tel:' + phone.replace(/[^0-9+]/g, '')}>{phone}</a>
            )}
          </div>
        </div>
        <div>
          <span className="twLabel">
            <Icon name="clock" />
            Opening hours
          </span>
          {text(p.hours) || 'Confirm with venue'}
          {start != null && (
            <span className="twCaption">
              Planned visit · {formatClockTime(start)}
              {end != null ? ' – ' + formatClockTime(end) : ''}
            </span>
          )}
        </div>
      </div>
      {price && published && published !== price.value && (
        <p>
          <b>Published rates</b>
          <br />
          {published}
        </p>
      )}
      {price && (
        <div className="twBox twTop">
          <div>
            <div className={'twTotal' + (price.value.length > 25 ? ' twLong' : '')}>
              {price.value}
            </div>
            <span className="twCaption">{price.note}</span>
          </div>
          <VenueLink url={action} action>
            {actionText}
          </VenueLink>
        </div>
      )}
      {information.length > 0 && (
        <details className="twSources">
          <summary>More venue information</summary>
          <dl>{information}</dl>
        </details>
      )}
      <details className="twSources">
        <summary>Source &amp; photo credits</summary>
        {!source &&
          !priceSource &&
          !photos.size &&
          !text(p.attribution) &&
          !web(p.seat_map) &&
          'No source or photo credits supplied.'}
        {[text(p.attribution), p.last_updated ? 'Updated ' + text(p.last_updated) : '', ...tags]
          .filter(Boolean)
          .join(' · ')}
        <div className="twLinks">
          <VenueLink url={source}>Listing source</VenueLink>
          {priceSource !== source && <VenueLink url={priceSource}>Price source</VenueLink>}
          <VenueLink url={p.seat_map}>Seat map</VenueLink>
          {[...photos].map((url, i) => (
            <VenueLink url={url} key={url}>
              Photo reference {i + 1}
            </VenueLink>
          ))}
        </div>
      </details>
    </>
  );
}
