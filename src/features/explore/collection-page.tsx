'use client';
import Link from 'next/link';
import { useState } from 'react';
import { ContentCard } from '@/components/travel/content-card';
import { PageHeading, EmptyState, Modal } from '@/components/ui/primitives';
import { Icon } from '@/components/ui/icon';
import { events, guides, stays, contentHref } from '@/data/catalog';
import { formatCurrency } from '@/lib/travel-state';
import type { ContentKind } from '@/types/travel';

export function CollectionPage({ kind }: { kind: Exclude<ContentKind, 'destination'> }) {
  const items = kind === 'guide' ? guides : kind === 'event' ? events : stays;
  const [query, setQuery] = useState('');
  const [filter, setFilter] = useState('All');
  const [sort, setSort] = useState('editorial');
  const [compare, setCompare] = useState<string[]>([]);
  const [showCompare, setShowCompare] = useState(false);
  const categories = [
    'All',
    ...new Set(items.map((item) => (kind === 'guide' ? item.city : item.category))),
  ];
  const filtered = items
    .filter(
      (item) =>
        (filter === 'All' || (kind === 'guide' ? item.city : item.category) === filter) &&
        `${item.title} ${item.city} ${item.country}`.toLowerCase().includes(query.toLowerCase()),
    )
    .sort((a, b) =>
      sort === 'price'
        ? (a.price ?? 0) - (b.price ?? 0)
        : sort === 'date'
          ? (a.date ?? '').localeCompare(b.date ?? '')
          : 0,
    );
  return (
    <div className="container">
      <PageHeading
        eyebrow={
          kind === 'guide'
            ? 'Collected by the curious'
            : kind === 'event'
              ? 'Make a date with the world'
              : 'A good place to come back to'
        }
        title={
          kind === 'guide'
            ? 'A city, on foot.'
            : kind === 'event'
              ? 'Worth being there for.'
              : 'Find your home, away.'
        }
        description={
          kind === 'guide'
            ? 'Thoughtful routes, local favorites, and a little room to wander. See a city at your own pace.'
            : kind === 'event'
              ? 'Culture, celebration, and the moments that make a place unforgettable. Dates are illustrative; verify with organizers.'
              : 'Thoughtful stays with a sense of place. Sample nightly rates; no live availability or booking.'
        }
        action={
          <Link href="/saved" className="text-link">
            <Icon name="heart" size={17} /> Your saved places
          </Link>
        }
      />
      {kind === 'guide' && (
        <div className="featured-guide">
          <Link
            href={contentHref(guides[0])}
            className="guide-cover"
            style={{ backgroundImage: `url(${guides[0].image})` }}
          >
            <div className="guide-caption">
              <p className="eyebrow">The city, a little closer</p>
              <h2>Barcelona, square by square.</h2>
              <p className="mt-4 text-xs">3–4 hours · 5 stops · An unhurried adventure ↗</p>
            </div>
          </Link>
          <div className="guide-side">
            {guides.slice(1, 3).map((item) => (
              <Link
                key={item.id}
                href={contentHref(item)}
                className="guide-cover"
                style={{ backgroundImage: `url(${item.image})` }}
              >
                <div className="guide-caption">
                  <p className="eyebrow">
                    {item.city} · {item.duration}
                  </p>
                  <h3>{item.title} ↗</h3>
                </div>
              </Link>
            ))}
          </div>
        </div>
      )}
      {kind === 'event' && (
        <section className="festival-feature" style={{ marginTop: 0 }}>
          <Link
            href="/events/venice-carnival"
            className="festival-photo"
            style={{ backgroundImage: `url(${events[0].image})` }}
            aria-label="Explore Venice Carnival"
          />
          <div className="festival-copy">
            <p className="eyebrow">In the spotlight · Italy</p>
            <h2>
              Venice
              <br />
              <em>Carnival.</em>
            </h2>
            <p>Behind every mask, a story. Find a little magic in the floating city.</p>
            <p>February 6–16, 2027 · Sample dates</p>
            <Link href="/events/venice-carnival" className="button light">
              Explore the celebration <Icon name="arrow" />
            </Link>
          </div>
        </section>
      )}
      <section className="section">
        <div className="section-heading">
          <h2>
            {kind === 'guide'
              ? 'The route collection.'
              : kind === 'event'
                ? 'Your festival calendar.'
                : 'Stay somewhere memorable.'}
          </h2>
          <label className="sr-only" htmlFor="collection-sort">
            Sort results
          </label>
          <select
            id="collection-sort"
            className="w-auto"
            value={sort}
            onChange={(e) => setSort(e.target.value)}
          >
            <option value="editorial">Editorial picks</option>
            {kind === 'stay' && <option value="price">Price: low to high</option>}
            {kind === 'event' && <option value="date">Soonest first</option>}
          </select>
        </div>
        <div className="filter-bar">
          {categories.map((category) => (
            <button
              key={category}
              className={`chip ${filter === category ? 'selected' : ''}`}
              aria-pressed={filter === category}
              onClick={() => setFilter(category)}
            >
              {category}
            </button>
          ))}
          <input
            className="filter-search"
            aria-label="Search collection"
            placeholder="Search a city or place…"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
          />
        </div>
        <p className="muted text-xs mb-5" role="status">
          {filtered.length} {kind === 'guide' ? 'routes' : kind === 'event' ? 'events' : 'stays'} to
          explore
        </p>
        {filtered.length ? (
          <div className="card-grid">
            {filtered.map((item) => (
              <div key={item.id}>
                <ContentCard item={item} />
                {kind === 'stay' && (
                  <label className="flex-row items-center mt-3">
                    <input
                      type="checkbox"
                      checked={compare.includes(item.id)}
                      disabled={!compare.includes(item.id) && compare.length >= 3}
                      onChange={() =>
                        setCompare((ids) =>
                          ids.includes(item.id)
                            ? ids.filter((id) => id !== item.id)
                            : [...ids, item.id],
                        )
                      }
                    />{' '}
                    Compare this stay
                  </label>
                )}
              </div>
            ))}
          </div>
        ) : (
          <EmptyState
            title="A little further afield?"
            description="Try another city or clear your filters."
          >
            <button
              className="button secondary"
              onClick={() => {
                setQuery('');
                setFilter('All');
              }}
            >
              Clear filters
            </button>
          </EmptyState>
        )}
        {compare.length > 0 && (
          <div className="compare-bar">
            <span>{compare.length} of 3 stays selected</span>
            <button
              className="button"
              disabled={compare.length < 2}
              onClick={() => setShowCompare(true)}
            >
              Compare stays
            </button>
          </div>
        )}
      </section>
      {showCompare && (
        <Modal title="Find your favorite stay" onClose={() => setShowCompare(false)}>
          <div className="form-stack">
            {stays
              .filter((stay) => compare.includes(stay.id))
              .map((stay) => (
                <div key={stay.id} className="panel">
                  <h3>{stay.title}</h3>
                  <p className="muted my-3">
                    {stay.city} · {stay.category}
                  </p>
                  <p>{formatCurrency(stay.price!)} / night · Sample rate</p>
                  <Link href={contentHref(stay)} className="text-link mt-4">
                    Explore stay →
                  </Link>
                </div>
              ))}
          </div>
        </Modal>
      )}
    </div>
  );
}
