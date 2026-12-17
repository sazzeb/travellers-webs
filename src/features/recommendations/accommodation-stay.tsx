import { AccommodationDetails } from './accommodation-details';
import { AccommodationPhoto } from './accommodation-photo';
import { locationOf, type Recommendation } from './types';

export function AccommodationStay({ match }: { match: Recommendation }) {
  const { accommodation: hotel, costs } = match;
  if (!hotel)
    return (
      <section>
        <h2>Accommodation details</h2>
        <p>No property details were supplied for this recommendation.</p>
      </section>
    );
  const place = [match.destination, match.country].filter(Boolean).join(', ');
  const rate = costs?.nightly_allowance_per_unit;
  const total = costs?.lodging;
  const booking =
    typeof hotel.booking_url === 'string' && /^https?:\/\//i.test(hotel.booking_url)
      ? hotel.booking_url
      : undefined;
  const hasSummary =
    rate != null ||
    total != null ||
    costs?.rooms != null ||
    !!match.lodging_price_basis ||
    !!booking;
  const money = (amount: number) =>
    [costs?.currency, amount.toLocaleString()].filter(Boolean).join(' ');
  return (
    <section className="stay" aria-labelledby="stay-name">
      <header className="stay-heading">
        <p className="stay-path">
          {['Stays', match.country, match.destination].filter(Boolean).join('  ›  ')}
        </p>
        <h2 id="stay-name">{hotel.name || 'Accommodation details'}</h2>
        <div className="stay-meta">
          {hotel.rating_out_of_five != null && (
            <strong>
              <span aria-hidden="true">★ </span>
              {hotel.rating_out_of_five} / 5
            </strong>
          )}
          {hotel.stay_type && <span>{hotel.stay_type}</span>}
          {place && <span>{place}</span>}
          {locationOf(match) && <a href="#recommended-stays-map">View location ↓</a>}
        </div>
      </header>
      <AccommodationPhoto name={hotel.name} photos={hotel.photos} />
      <div className="stay-layout" data-summary={hasSummary}>
        <div className="stay-content">
          {hotel.description && (
            <section>
              <h3>About this stay</h3>
              <p>{hotel.description}</p>
            </section>
          )}
          {!!hotel.amenities?.length && (
            <section>
              <h3>What’s included</h3>
              <ul className="stay-amenities">
                {hotel.amenities.map((amenity) => (
                  <li key={amenity}>{amenity}</li>
                ))}
              </ul>
            </section>
          )}
          <AccommodationDetails match={match} />
        </div>
        {hasSummary && (
          <aside className="stay-summary" aria-label="Stay price and booking">
            <h3>Stay estimate</h3>
            {rate != null && (
              <p>
                <strong>{money(rate)}</strong> / night per unit
              </p>
            )}
            {costs?.rooms != null && (
              <p>
                Rooms in estimate <b>{costs.rooms}</b>
              </p>
            )}
            {total != null && (
              <p>
                Estimated lodging total <b>{money(total)}</b>
              </p>
            )}
            {match.lodging_price_basis && <small>{match.lodging_price_basis}</small>}
            {booking && (
              <a className="stay-book" href={booking} target="_blank" rel="noopener noreferrer">
                View booking options ↗
              </a>
            )}
          </aside>
        )}
      </div>
    </section>
  );
}
