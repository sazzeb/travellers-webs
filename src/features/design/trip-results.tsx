import { useEffect, useRef, useState } from 'react';
import { findBrief, selectedGroups } from './trip-brief';
import type { DesignLayer, DesignVariables } from './types';

const continentCodes: Record<string, string> = {
  Africa: 'AF',
  Antarctica: 'AN',
  Asia: 'AS',
  Europe: 'EU',
  'North America': 'NA',
  Oceania: 'OC',
  'South America': 'SA',
};

type FilterCatalog = Record<string, Record<string, string[]>>;
function buildRequest(screen: DesignLayer, vars: DesignVariables, catalog: FilterCatalog) {
  const brief = findBrief(screen);
  if (!brief) throw new Error('The trip brief could not be loaded.');
  const selections: Record<string, Record<string, string[]>> = {};
  const continents = new Set<string>();
  const countries = new Set<string>();
  for (const [title, sections] of selectedGroups(brief, vars)) {
    selections[title] = {};
    for (const [subtitle, group] of sections) {
      selections[title][subtitle || title] = group.choices.map((choice) => choice.label);
      if (title !== 'Destinations') continue;
      if (continentCodes[subtitle]) continents.add(continentCodes[subtitle]);
      for (const { row } of group.choices) {
        const map = row.children?.find((child) => child.name.startsWith('country-map-'));
        if (map) countries.add(map.name.slice(-2));
      }
    }
  }
  const party = selections['Travel party'] ?? {};
  const amount = Number(selections['Budget & currency']?.['Maximum budget']?.[0]);
  const filters: FilterCatalog = {};
  const extra: string[] = [];
  for (const [title, fields] of Object.entries(selections)) {
    if (title === 'Destinations') continue;
    const key = title === 'Activities' ? 'ACTIVITY_TIMES' : title.toUpperCase().replace(/[^A-Z]+/g, '_');
    for (const [field, values] of Object.entries(fields)) {
      const accepted = values.filter(value => catalog[key]?.[field]?.includes(value));
      if (accepted.length) (filters[key] ??= {})[field] = accepted;
      const rest = values.filter(value => !accepted.includes(value));
      if (rest.length) extra.push(field + ': ' + rest.join(', '));
    }
  }
  return {
    query: extra.join('; '),
    builder: {
      selections: filters,
      continents: [...continents],
      countries: [...countries],
      start_date: vars['61:289'] ? vars.departureISO : undefined,
      end_date: vars['61:293'] ? vars.returnISO : undefined,
      party: party['Party type']?.[0],
      adults: Number(party.Adults?.[0]) || undefined,
      children: Number(party.Children?.[0]) || 0,
      rooms: Number(party.Rooms?.[0]) || undefined,
      total_budget_usd: amount > 0 && amount <= 100000000 ? amount : undefined,
    },
  };
}
type Match = {
  id: string;
  destination: string;
  country: string;
  accommodation?: { name: string };
  itinerary?: { day: number; morning: string; afternoon: string }[];
};
export function TripResults({
  screen,
  variables,
  close,
}: {
  screen: DesignLayer;
  variables: DesignVariables;
  close: () => void;
}) {
  const dialog = useRef<HTMLDialogElement>(null);
  const [matches, setMatches] = useState<Match[]>();
  const [error, setError] = useState('');
  useEffect(() => {
    const element = dialog.current;
    element?.showModal();
    const controller = new AbortController();
    async function search() {
      try {
        const options = await fetch('/api/platform/api/v1/trips/search/options', {signal:controller.signal});
        if (!options.ok) throw new Error(options.status === 401 ? 'Please sign in again to search.' : 'Search options are unavailable. Please try again.');
        const {filters} = await options.json();
        const body = JSON.stringify(buildRequest(screen, variables, filters));
        const res = await fetch('/api/platform/api/v1/trips/search', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body,
          signal: controller.signal,
        });
        if (!res.ok)
          throw new Error(
            res.status === 401
              ? 'Please sign in again to search.'
              : 'Search could not be completed. Please try again.',
          );
        const result = await res.json();
        if (!Array.isArray(result.recommendations)) throw new Error('Unexpected search response.');
        setMatches(result.recommendations);
      } catch (cause) {
        if (!controller.signal.aborted)
          setError(cause instanceof Error ? cause.message : 'Search failed.');
      }
    }
    void search();
    return () => {
      controller.abort();
      element?.close();
    };
  }, [screen, variables]);
  return (
    <dialog className="trip-results" ref={dialog} onCancel={close} aria-label="Trip search results">
      <h2>Trip search results</h2>
      {error ? (
        <p role="alert">{error}</p>
      ) : !matches ? (
        <p role="status">Searching for trips…</p>
      ) : matches.length ? (
        <ul>
          {matches.map((match) => (
            <li key={match.id}>
              {match.destination}, {match.country}
              <details>
                <summary>View trip details</summary>
                {match.accommodation?.name && <p><strong>Stay:</strong> {match.accommodation.name}</p>}
                {match.itinerary?.map(day => (
                  <section key={day.day}>
                    <h3>Day {day.day}</h3>
                    <p>Morning: {day.morning}</p>
                    <p>Afternoon: {day.afternoon}</p>
                  </section>
                ))}
                {!match.accommodation?.name && !match.itinerary?.length && <p>No additional details available.</p>}
              </details>
            </li>
          ))}
        </ul>
      ) : (
        <p>No trips matched your selections.</p>
      )}
      <button type="button" onClick={close}>
        Back to filters
      </button>
    </dialog>
  );
}
