import Link from 'next/link';
import { useEffect, useState } from 'react';
import { Icon } from '@/components/ui/icon';
import { useVisitorPostcard } from '@/features/design/visitor-postcard';

import './account-footer.scss';

const lisbon = {
  city: 'Lisbon',
  country: 'Portugal',
  region: 'Lisbon, Portugal',
  culture:
    'Follow the yellow trams through the narrow streets of Alfama and look for tiled façades along the way.',
};

export function AccountFooter({ dark }: { dark: boolean }) {
  const [allowed, setAllowed] = useState(false);
  useEffect(() => {
    // Opening an account should never prompt for location or delay navigation.
    navigator.permissions?.query({ name: 'geolocation' }).then(
      (permission) => setAllowed(permission.state === 'granted'),
      () => undefined,
    );
  }, []);
  const visitor = useVisitorPostcard(allowed);
  const card = visitor?.country ? visitor : lisbon;
  return (
    <footer className="tw-account-footer" data-theme={dark ? 'dark' : 'light'}>
      <section className="tw-postcard" aria-label="Travel postcard">
        <div>
          <em>Greetings from</em>
          <h2 style={{ fontSize: `min(clamp(63px, 7.4vw, 104px), ${155 / card.city.length}cqi)` }}>
            {card.city}
          </h2>
          <p>{card.culture}</p>
          <Link href="/destinations/lisbon">
            Open Lisbon guide <Icon name="arrow" size={16} />
          </Link>
        </div>
        <div aria-hidden="true" className="tw-stamp">
          <span>{card.country}</span>
          <span>{card.city}</span>
        </div>
        <figure>
          <div className="tw-tram" role="img" aria-label="A tram in Lisbon" />
          <figcaption>
            {card.region}
            {visitor?.weatherSource && (
              <small title={visitor.weatherSource}>{visitor.temperature}</small>
            )}
          </figcaption>
        </figure>
      </section>
      <nav aria-label="Footer">
        <div>
          <Link href="/" className="tw-footer-logo">
            <span aria-hidden="true" />
            TravelWise
          </Link>
          <details>
            <summary>
              <Icon name="globe" size={15} />
              Photography &amp; map credits
            </summary>
            <p>
              TravelWise account artwork · Barcelona and Lisbon. Saved trips use photos from their
              listings. Map links open Google Maps.
            </p>
          </details>
        </div>
        <div>
          <small>Explore</small>
          <Link href="/">Destinations</Link>
          <Link href="/stays">Places to stay</Link>
          <Link href="/events">Events &amp; festivals</Link>
        </div>
        <div>
          <small>Plan a trip</small>
          <Link href="/account/trips?tab=search">Search trips</Link>
          <Link href="/account/trips">My trips</Link>
          <Link href="/esim">eSim</Link>
        </div>
        <div className="tw-back">
          <a href="#top">
            Back to top <Icon name="arrow" />
          </a>
        </div>
      </nav>
    </footer>
  );
}
