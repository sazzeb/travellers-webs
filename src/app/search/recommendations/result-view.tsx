'use client';
import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { RecommendationPage } from '@/features/recommendations/recommendation-page';
import { readResult } from '@/features/recommendations/saved-result';
import type { Recommendation } from '@/features/recommendations/types';
export function ResultView({ id }: { id: string }) {
  const [matches, setMatches] = useState<Recommendation[]>();
  const router = useRouter();
  useEffect(() => {
    try {
      setMatches(readResult(id));
    } catch {
      setMatches([]);
    }
  }, [id]);
  function back() {
    if (matches?.length && history.length > 1) router.back();
    else router.replace('/search');
  }
  if (!matches) return <p role="status">Loading recommendations…</p>;
  if (!matches.length)
    return (
      <section className="container section">
        <h1>Search results unavailable</h1>
        <p>Run a new trip search to see your ranked stays.</p>
        <a href="/search">Search trips</a>
      </section>
    );
  return <RecommendationPage matches={matches} close={back} />;
}
