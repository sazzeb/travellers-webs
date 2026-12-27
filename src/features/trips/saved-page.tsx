'use client';
import Link from 'next/link';
import { useTravel } from '@/components/providers/travel-provider';
import { catalog } from '@/data/catalog';
import { ContentCard } from '@/components/travel/content-card';
import { EmptyState, PageHeading } from '@/components/ui/primitives';

export function SavedPage() {
  const { state } = useTravel();
  const items = catalog.filter((item) => state.savedIds.includes(item.id));
  return (
    <div className="container">
      <PageHeading
        eyebrow="For someday. Or next weekend."
        title="Keep the good ideas close."
        description="Your personal collection of places, routes, and moments worth coming back to."
      />
      {items.length ? (
        <div className="card-grid">
          {items.map((item) => (
            <ContentCard key={item.id} item={item} />
          ))}
        </div>
      ) : (
        <EmptyState
          title="A notebook full of possibilities."
          description="Tap the heart on anything that catches your eye. We’ll keep it here for you."
        >
          <Link href="/" className="button">
            Find some inspiration
          </Link>
        </EmptyState>
      )}
    </div>
  );
}
