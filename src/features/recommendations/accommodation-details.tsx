import { detail, display } from './listing-values';
import type { Recommendation } from './types';

const sections = {
  'Rooms and booking': {
    published_price: 'Published price',
    quote: 'Price quote',
    booking_url: 'Booking link',
  },
  'Before you arrive': {
    checkin: 'Check-in',
    checkout: 'Check-out',
    booking_policies: 'Booking policies',
  },
  'Location and contact': {
    address: 'Address',
    city: 'City',
    regions: 'Regions',
    country: 'Country',
    lat: 'Latitude',
    lon: 'Longitude',
    phone: 'Phone',
    website: 'Website',
    hours: 'Opening hours',
    opening_windows: 'Opening times',
  },
  'Property information': {
    kind: 'Property category',
    tags: 'Tags',
    photos: 'Listing photos',
    menu: 'Menu',
    menu_items: 'Menu items',
    merchandise: 'Merchandise',
    event_category: 'Event category',
    event_start: 'Event start',
    event_end: 'Event end',
    seat_map: 'Seating plan',
    details: 'Additional details',
  },
  'Guest reviews': { reviews: 'Reviews' },
  'Listing information': {
    quality_notes: 'Quality notes',
    source: 'Listing source',
    attribution: 'Attribution',
    last_updated: 'Last updated',
    id: 'Listing ID',
  },
};

export function AccommodationDetails({ match }: { match: Recommendation }) {
  const hotel: Record<string, unknown> | undefined = match.accommodation;
  if (!hotel) return null;
  const rooms = display(hotel.room_types);
  return (
    <div className="rec-property-details">
      {rooms !== null && (
        <section id="stay-rooms">
          <h3>Room options</h3>
          <div className="stay-rooms">{rooms}</div>
        </section>
      )}
      {Object.entries(sections).map(([heading, fields]) => {
        const rows = Object.entries(fields).map(([key, label]) => detail(label, hotel[key]));
        return rows.some(Boolean) ? (
          <section key={heading}>
            <h3>{heading}</h3>
            <dl>{rows}</dl>
          </section>
        ) : null;
      })}
    </div>
  );
}
