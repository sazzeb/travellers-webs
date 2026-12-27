import Link from 'next/link';

export default function NotFound() {
  return (
    <div className="container section empty-state">
      <p className="eyebrow">A little off the beaten path</p>
      <h1>Let’s find your way back.</h1>
      <p className="muted my-6">That page isn’t in our travel notebook.</p>
      <Link className="button" href="/">
        Back to discovering →
      </Link>
    </div>
  );
}
