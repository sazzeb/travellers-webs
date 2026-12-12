import Link from 'next/link';
import { destinations, events, stays, photos } from '@/data/catalog';
import { ContentCard } from './content-card';
import { Reveal } from '@/components/ui/primitives';
import { Icon } from '@/components/ui/icon';

export function Discovery() {
  return (
    <div className="container">
      <section className="hero">
        <div className="hero-copy">
          <p className="eyebrow">
            <span className="tiny-dot" /> For wherever life takes you
          </p>
          <h1>
            Find your
            <br />
            <em>kind of trip.</em>
          </h1>
          <p>
            Find a place to stay, a festival worth timing your trip around, and a few local
            favorites.
          </p>
          <Link href="/search" className="button">
            Find my next adventure <Icon name="arrow" />
          </Link>
          <div className="hero-footnote">
            <span className="small-compass">✳</span> Less planning. More possibility.
          </div>
        </div>
        <div
          className="hero-photo"
          style={{ backgroundImage: `url(${photos.barcelona})` }}
          role="img"
          aria-label="Barcelona city and architecture"
        >
          <span className="destination-tag">
            <Icon name="pin" size={15} /> Barcelona, Spain
          </span>
          <div className="photo-caption">
            <span>41°23′08.4″N 2°10′12.6″E</span>
            <span>Go somewhere that stays with you. ↗</span>
          </div>
        </div>
      </section>
      <Reveal>
        <section className="quick-search">
          <div>
            <p className="eyebrow">Your next chapter starts here</p>
            <h2>Find a trip that suits you.</h2>
          </div>
          <form action="/search" className="search-input">
            <Icon name="search" />
            <input
              name="destination"
              aria-label="Search a destination"
              placeholder="A city, a country, a feeling…"
            />
            <button className="button" type="submit">
              Let’s go <Icon name="arrow" size={18} />
            </button>
          </form>
          <div className="search-hints">
            <span>
              <Icon name="globe" size={14} /> Anywhere feels possible
            </span>
            <span>
              <Icon name="calendar" size={14} /> Your dates, your pace
            </span>
            <span>
              <Icon name="user" size={14} /> Made for you
            </span>
          </div>
        </section>
      </Reveal>
      <section className="section">
        <div className="section-heading">
          <div>
            <p className="eyebrow">Follow your curiosity</p>
            <h2>
              A little inspiration.
              <br />
              <em>A lot of possibility.</em>
            </h2>
          </div>
          <Link href="/guides" className="text-link">
            Explore all guides <Icon name="arrow" />
          </Link>
        </div>
        <div className="card-grid">
          {destinations.map((item) => (
            <ContentCard key={item.id} item={item} editorial />
          ))}
        </div>
      </section>
      <section className="section">
        <div className="section-heading">
          <div>
            <p className="eyebrow">A plan that feels like you</p>
            <h2>Your travel toolkit.</h2>
          </div>
          <p className="muted max-w-sm">
            From the first “what if” to the final little detail. Everything in one place.
          </p>
        </div>
        <div className="tool-grid">
          {[
            {
              icon: 'sparkles',
              title: 'A little help planning',
              text: 'Turn your ideas into a starting point.',
              href: '/planner',
              color: 'lilac',
            },
            {
              icon: 'bag',
              title: 'Your trips, together',
              text: 'All the details. None of the scattered tabs.',
              href: '/trips',
              color: 'peach',
            },
            {
              icon: 'calendar',
              title: 'Worth being there for',
              text: 'Find something worth traveling for.',
              href: '/events',
              color: 'sage',
            },
            {
              icon: 'heart',
              title: 'Your travel notebook',
              text: 'Keep those someday places close.',
              href: '/saved',
              color: 'butter',
            },
          ].map((tool) => (
            <Reveal key={tool.href}>
              <Link className={`tool-card ${tool.color}`} href={tool.href}>
                <Icon name={tool.icon} size={28} />
                <h3>{tool.title}</h3>
                <p>{tool.text}</p>
                <span className="tool-arrow">
                  <Icon name="arrow" />
                </span>
              </Link>
            </Reveal>
          ))}
        </div>
      </section>
      <Reveal>
        <section className="map-feature">
          <div className="map-art" aria-label="Illustrated Barcelona neighborhood map">
            <span className="map-water">Mediterranean Sea</span>
            <span className="map-street street-one" />
            <span className="map-street street-two" />
            <span className="map-pin pin-one">$145</span>
            <span className="map-pin pin-two">$118</span>
            <span className="map-pin pin-three">$172</span>
            <span className="map-city">BARCELONA</span>
            <span className="map-credit">Illustrative map · Sample stays</span>
          </div>
          <div className="map-copy">
            <p className="eyebrow">Stay somewhere you’ll love</p>
            <h2>
              The right place.
              <br />
              <em>The right feeling.</em>
            </h2>
            <p className="muted">
              A hidden courtyard. A window over the city. Find a stay that makes the whole trip feel
              different.
            </p>
            <Link href="/stays" className="button mt-6">
              Explore places to stay <Icon name="arrow" />
            </Link>
          </div>
        </section>
      </Reveal>
      <section className="section">
        <div className="section-heading">
          <div>
            <p className="eyebrow">Make yourself at home</p>
            <h2>Stay a little longer.</h2>
          </div>
          <Link href="/stays" className="text-link">
            All accommodations <Icon name="arrow" />
          </Link>
        </div>
        <div className="card-grid">
          {stays.slice(0, 3).map((item) => (
            <ContentCard key={item.id} item={item} />
          ))}
        </div>
      </section>
      <Reveal>
        <section className="festival-feature">
          <div className="festival-copy">
            <p className="eyebrow">Some things are worth the journey</p>
            <h2>
              Be there for
              <br />
              <em>something special.</em>
            </h2>
            <p>
              Traditions that bring a city together. Nights you’ll talk about for years. Put a
              little celebration on your calendar.
            </p>
            <Link href="/events" className="button light">
              Find your moment <Icon name="arrow" />
            </Link>
          </div>
          <Link
            href="/events/venice-carnival"
            className="festival-photo"
            style={{ backgroundImage: `url(${events[0].image})` }}
          >
            <span>
              ITALY · FEBRUARY 2027<strong>Venice Carnival ↗</strong>
            </span>
          </Link>
        </section>
      </Reveal>
      <section className="section">
        <div className="section-heading">
          <div>
            <p className="eyebrow">Go your own way</p>
            <h2>What moves you?</h2>
          </div>
        </div>
        <div className="interest-grid">
          {[
            ['Culture & history', photos.kyoto, '/guides'],
            ['Good food, great stories', photos.lisbon, '/guides?category=Food'],
            ['A little closer to nature', photos.coast, '/search'],
            ['A place to slow down', photos.cabin, '/stays'],
          ].map(([title, image, href]) => (
            <Reveal key={title}>
              <Link
                href={href}
                className="interest-card"
                style={{ backgroundImage: `url(${image})` }}
              >
                <h3>{title}</h3>
                <Icon name="arrow" />
              </Link>
            </Reveal>
          ))}
        </div>
      </section>
    </div>
  );
}
