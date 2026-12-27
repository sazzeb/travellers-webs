import { useEffect, useRef, useState } from 'react';
import { placeActions, searchedPlaces, type SearchedPlace } from './destination-selection';
import type { DesignAction, DesignLayer, DesignVariables } from './types';

import './destination-search.scss';

function placeKey(place: SearchedPlace) {
  return JSON.stringify([place.code, place.region, place.city]);
}

function Suggestions({
  term,
  selected,
  add,
}: {
  term: string;
  selected: SearchedPlace[];
  add: (place: SearchedPlace) => void;
}) {
  const [places, setPlaces] = useState<SearchedPlace[]>([]);
  const [more, setMore] = useState(false);
  const [offset, setOffset] = useState(0);
  const [attempt, setAttempt] = useState(0);
  const [status, setStatus] = useState<'loading' | 'failed' | 'ready'>('loading');
  useEffect(() => {
    const controller = new AbortController();
    const timer = setTimeout(async () => {
      try {
        const params = new URLSearchParams({ q: term, offset: String(offset) });
        const response = await fetch('/api/platform/api/v1/destinations/suggestions?' + params, {
          signal: controller.signal,
        });
        if (!response.ok) throw new Error();
        const data = await response.json();
        if (!Array.isArray(data.places)) throw new Error();
        if (controller.signal.aborted) return;
        setPlaces((previous) => [...previous, ...data.places]);
        setMore(data.more);
        setStatus('ready');
      } catch {
        if (!controller.signal.aborted) setStatus('failed');
      }
    }, 200);
    return () => {
      clearTimeout(timer);
      controller.abort();
    };
  }, [term, offset, attempt]);

  const keys = new Set(selected.map(placeKey));
  return (
    <div className="place-results" aria-label="Suggestions" role="group">
      {places.map((place) => {
        const added = keys.has(placeKey(place));
        return (
          <button type="button" key={placeKey(place)} disabled={added} onClick={() => add(place)}>
            <span>
              {place.label}
              <small>{place.city ? 'City or town' : 'State or region'}</small>
            </span>
            <strong>{added ? 'Added' : '+ Add'}</strong>
          </button>
        );
      })}
      {status === 'loading' && <p role="status">Searching…</p>}
      {status === 'failed' && (
        <p role="alert">
          Couldn’t load places.{' '}
          <button
            type="button"
            onClick={() => {
              setStatus('loading');
              setAttempt(attempt + 1);
            }}
          >
            Try again
          </button>
        </p>
      )}
      {status === 'ready' && !places.length && (
        <p role="status">No matches. Try another spelling.</p>
      )}
      {status === 'ready' && more && (
        <button
          type="button"
          onClick={() => {
            setStatus('loading');
            setOffset(places.length);
          }}
        >
          Show more places
        </button>
      )}
    </div>
  );
}

export function DestinationSearch({
  variables,
  form,
  onAction,
  onClose,
}: {
  variables: DesignVariables;
  form?: DesignLayer;
  onAction: (actions: DesignAction[]) => void;
  onClose: () => void;
}) {
  const input = useRef<HTMLInputElement>(null);
  const [query, setQuery] = useState('');
  const [selected, setSelected] = useState(() => searchedPlaces(variables));
  const term = query.trim();
  const controls = form?.children?.find(
    (item) => item.name === 'Scrollable Origin & destination controls',
  );
  const continents =
    controls?.children?.filter((item) => item.name.endsWith(' · Continent radio')) ?? [];
  function clearQuery() {
    setQuery('');
    input.current?.focus();
  }
  function save(actions: DesignAction[] = []) {
    onAction([...placeActions(selected), { kind: 'CLOSE' }, ...actions]);
  }
  return (
    <section className="destination-search">
      <header>
        <h2>Going to</h2>
        <button type="button" aria-label="Close dialog" onClick={onClose}>
          ×
        </button>
      </header>
      <p>Search for a city, town or state. Add as many places as you like.</p>
      <div className="place-query">
        <input
          ref={input}
          aria-label="Search anywhere"
          autoComplete="off"
          placeholder="Type at least 2 characters"
          maxLength={120}
          value={query}
          onChange={(event) => setQuery(event.target.value)}
          onKeyDown={(event) => {
            if (!event.nativeEvent.isComposing && ['ArrowDown', 'Enter'].includes(event.key)) {
              event.preventDefault();
              event.currentTarget
                .closest('section')
                ?.querySelector<HTMLButtonElement>('.place-results > button:enabled')
                ?.focus();
            }
          }}
        />
        {query && (
          <button type="button" aria-label="Clear search" onClick={clearQuery}>
            ×
          </button>
        )}
      </div>
      {[...term].length >= 2 && (
        <Suggestions
          key={term}
          term={term}
          selected={selected}
          add={(place) => {
            setSelected([...selected, place]);
            clearQuery();
          }}
        />
      )}
      {selected.length > 0 && (
        <div className="place-tags" aria-label="Added destinations" role="group">
          {selected.map((place, index) => (
            <button
              type="button"
              key={placeKey(place)}
              aria-label={'Remove ' + place.label}
              onClick={() => setSelected(selected.filter((_, i) => i !== index))}
            >
              {place.label} <span aria-hidden="true">×</span>
            </button>
          ))}
        </div>
      )}
      {!!continents.length && (
        <fieldset disabled={!!selected.length}>
          <legend>Browse by continent</legend>
          {continents.map((item) => {
            const click = item.interactions?.find((action) => action.event === 'ON_CLICK');
            return (
              click && (
                <button type="button" key={item.id} onClick={() => save(click.actions)}>
                  {item.name.split(' · ')[0]}
                </button>
              )
            );
          })}
        </fieldset>
      )}
      <footer>
        <a href="https://www.geonames.org/" target="_blank" rel="noreferrer">
          GeoNames
        </a>
        <button type="button" onClick={onClose}>
          Cancel
        </button>
        <button type="button" onClick={() => save()}>
          Done
        </button>
      </footer>
    </section>
  );
}
