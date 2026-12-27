'use client';

import Link from 'next/link';
import { PostcardPhoto } from '@/features/design/postcard-photo';
import { useVisitorPostcard } from '@/features/design/visitor-postcard';
import { Icon } from '@/components/ui/icon';

export function SiteFooter() {
  const card = useVisitorPostcard();
  return (
    <footer className="site-footer container">
      <div className="postcard">
        <div className="postcard-copy">
          <p className="eyebrow">A little inspiration for your next chapter</p>
          <p className="postcard-greeting">Greetings from</p>
          <h2>{card?.country ? card.city : 'Lisbon'}.</h2>
          <Link href={card?.country ? '/guides' : '/destinations/lisbon'} className="text-link">
            Explore city guides <Icon name="arrow" />
          </Link>
          <span className="postmark">
            {(card?.country || 'Portugal').toUpperCase()} · WITH LOVE
          </span>
        </div>
        <PostcardPhoto className="postcard-image" />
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
