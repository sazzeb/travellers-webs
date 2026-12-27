import { useContext, useEffect, useRef, useState } from 'react';
import { TravelerId } from './traveler-id';
import { type TripResult, validateResult } from './search-result';
import type { Recommendation } from './types';
import { type NearbyStay, type NearbyResults } from './nearby-listing';

export type NearbyOptions = {
  result: TripResult;
  replace: (originId: string, replacement: TripResult) => void;
};

export type NearbyStaysProps = {
  match: Recommendation;
  matches: Recommendation[];
  options: NearbyOptions;
};

export function useNearbyStays({ match, matches, options }: NearbyStaysProps) {
  const dialog = useRef<HTMLDialogElement>(null);
  const request = useRef<AbortController | null>(null);
  const list = useRef<HTMLDivElement>(null);
  const scroll = useRef(0);
  const [radius, setRadius] = useState(3);
  const [response, setResults] = useState<NearbyResults>();
  const results = response?.radius === radius ? response : undefined;
  const [detail, setDetail] = useState<NearbyStay>();
  const [order, setOrder] = useState('Nearest first');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const traveler = useContext(TravelerId);
  const storageKey = 'travelwise:nearby:' + traveler + ':' + match.id;
  const [shortlist, setShortlist] = useState<string[]>(() => {
    try {
      const ids = JSON.parse(sessionStorage.getItem(storageKey) ?? '[]');
      return Array.isArray(ids) ? ids : [];
    } catch {
      return [];
    }
  });
  useEffect(() => () => request.current?.abort(), []);
  function close() {
    request.current?.abort();
    setBusy(false);
    setError('');
    setDetail(undefined);
    dialog.current?.close();
  }
  async function search(stay?: NearbyStay) {
    if (busy) return;
    const controller = new AbortController();
    request.current = controller;
    setBusy(true);
    setError('');
    const { builder, interpreted } = options.result;
    const ages = interpreted?.child_ages;
    try {
      const response = await fetch(
        '/api/platform/api/v1/trips/search/nearby' + (stay ? '/replace' : ''),
        {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          signal: AbortSignal.any([controller.signal, AbortSignal.timeout(62000)]),
          body: JSON.stringify({
            search: { builder, constraints: ages?.length ? { child_ages: ages } : undefined },
            origin_id: match.id,
            radius,
            stay_id: stay?.id,
            exclude_ids: matches.map((item) => item.id),
          }),
        },
      );
      if (!response.ok) throw new Error('Nearby search unavailable');
      const data = await response.json();
      if (controller.signal.aborted) return;
      if (stay) {
        const replacement = validateResult(data);
        const next = replacement.recommendations[0] ?? replacement.alternatives?.[0];
        if (next?.id !== stay.id) {
          setError(
            replacement.no_match_reason ||
              'This stay no longer fits your trip. Choose another stay.',
          );
          return;
        }
        options.replace(match.id, replacement);
        close();
      } else {
        if (!Array.isArray(data.stays)) throw new Error('Invalid nearby results');
        setResults({ ...data, radius });
        setOrder('Nearest first');
        requestAnimationFrame(() => list.current?.scrollTo(0, 0));
      }
    } catch {
      if (!controller.signal.aborted)
        setError(
          stay
            ? 'Could not update this trip. Your original stay is unchanged. Please try again.'
            : 'Could not load nearby accommodations. Please try again.',
        );
    } finally {
      if (!controller.signal.aborted) setBusy(false);
    }
  }

  return {
    dialog,
    list,
    scroll,
    radius,
    setRadius,
    response,
    results,
    detail,
    setDetail,
    order,
    setOrder,
    busy,
    error,
    setError,
    storageKey,
    shortlist,
    setShortlist,
    close,
    search,
  };
}
