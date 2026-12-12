import Link from 'next/link';
import { photos } from '@/data/catalog';
import { Icon } from '@/components/ui/icon';

export function SiteFooter() {
  return (
    <footer className="site-footer container">
      <div className="postcard">
        <div className="postcard-copy">
          <p className="eyebrow">A little inspiration for your next chapter</p>
          <p className="postcard-greeting">Greetings from</p>
          <h2>Lisbon.</h2>
          <Link href="/destinations/lisbon" className="text-link">
            Find your way through the city <Icon name="arrow" />
          </Link>
          <span className="postmark">
            38°43′ N &nbsp; 9°08′ W<br />
            PORTUGAL · WITH LOVE
          </span>
        </div>
        <div
          className="postcard-image"
          style={{ backgroundImage: `url(${photos.lisbon})` }}
          role="img"
          aria-label="A yellow tram on a Lisbon street"
        />
      </div>
      <div className="footer-bottom">
        <div>
          <Link className="brand" href="/">
            <span className="brand-mark">
              <Icon name="arrow" />
            </span>
            TravelWise.
          </Link>
          <p className="muted mt-4">A little more you. A little more out there.</p>
        </div>
        <div>
          <p className="eyebrow">Explore</p>
          <Link href="/guides">City guides</Link>
          <Link href="/events">Upcoming events</Link>
          <Link href="/stays">Places to stay</Link>
        </div>
        <div>
          <p className="eyebrow">Make it yours</p>
          <Link href="/search">Find a trip</Link>
          <Link href="/trips">Your travel notebook</Link>
          <Link href="/esim">Stay connected</Link>
        </div>
        <div>
          <p className="eyebrow">Good to know</p>
          <Link href="/about">About TravelWise</Link>
          <Link href="/privacy">Privacy & your data</Link>
          <Link href="/help">Help & support</Link>
        </div>
      </div>
      <div className="footer-legal">
        <span>© 2026 TravelWise · Made for the curious.</span>
        <span>Interactive demo · No live purchases</span>
        <a href="#top">Back to top ↑</a>
      </div>
    </footer>
  );
}
