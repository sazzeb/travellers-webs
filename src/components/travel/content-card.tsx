'use client';

import Link from 'next/link';
import { contentHref } from '@/data/catalog';
import type { TravelContent } from '@/types/travel';
import { useTravel } from '@/components/providers/travel-provider';
import { toggleId, formatCurrency } from '@/lib/travel-state';
import { Icon } from '@/components/ui/icon';
import { Reveal } from '@/components/ui/primitives';

export function ContentCard({
  item,
  editorial = false,
}: {
  item: TravelContent;
  editorial?: boolean;
}) {
  const { state, update, notify } = useTravel();
  const saved = state.savedIds.includes(item.id);
  return (
    <Reveal>
      <article className={`content-card ${editorial ? 'editorial-card' : ''}`}>
        <div className="card-photo">
          <Link href={contentHref(item)} tabIndex={-1} aria-hidden="true">
            <div className="photo" style={{ backgroundImage: `url(${item.image})` }} />
          </Link>
          <span className="photo-label">{item.country}</span>
          <button
            className={`save-button ${saved ? 'saved' : ''}`}
            aria-label={`${saved ? 'Unsave' : 'Save'} ${item.title}`}
            aria-pressed={saved}
            onClick={() => {
              update((s) => ({ ...s, savedIds: toggleId(s.savedIds, item.id) }));
              notify(saved ? 'Removed from your saved places.' : 'Saved to your travel notebook.');
            }}
          >
            <Icon name="heart" size={19} />
          </button>
          {item.date && (
            <span className="date-badge">
              {new Date(`${item.date}T12:00:00`).toLocaleDateString('en-US', {
                month: 'short',
                day: 'numeric',
              })}
            </span>
          )}
        </div>
        <div className="card-body">
          <p className="eyebrow">{item.category}</p>
          <h3>
            <Link href={contentHref(item)}>{item.title}</Link>
          </h3>
          <p className="muted card-description">{item.description}</p>
          <div className="card-meta">
            <span>
              {item.price ? `${formatCurrency(item.price)} / night` : (item.duration ?? item.city)}
            </span>
            {item.stops ? <span>{item.stops.length} stops</span> : <Icon name="arrow" size={18} />}
          </div>
        </div>
      </article>
    </Reveal>
  );
}
