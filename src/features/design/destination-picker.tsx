'use client';

import { useEffect, useRef, useState } from 'react';
import { DestinationIcon, type PlaceSymbol } from './destination-icon';
import { selectedCities, type SelectedCity } from './destination-selection';
import type { DesignVariables } from './types';

import './destination-picker.scss';

type Place = { name: string; symbol?: PlaceSymbol };
type Region = Place & { cities: (Place & { listed: boolean })[] };

function searchable(name: string) {
  return name.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase();
}

export function DestinationPicker({
  guest = false,
  country,
  variables,
  dark,
  onClose,
  onConfirm,
}: {
  guest?: boolean;
  country: { code: string; name: string };
  variables: DesignVariables;
  dark: boolean;
  onClose: () => void;
  onConfirm: (region: string, cities: SelectedCity[], regionSymbol?: string) => void;
}) {
  const dialog = useRef<HTMLDialogElement>(null);
  const input = useRef<HTMLInputElement>(null);
  const [regions, setRegions] = useState<Region[]>();
  const [failed, setFailed] = useState(false);
  const [attempt, setAttempt] = useState(0);
  const [query, setQuery] = useState('');
  const returning = variables.destinationCountry === country.code;
  const [regionName, setRegionName] = useState(
    returning ? String(variables.destinationRegion || '') : '',
  );
  const [choosingCity, setChoosingCity] = useState(false);
  const [cities, setCities] = useState(
    () => new Set(returning ? selectedCities(variables).map((city) => city.name) : []),
  );

  useEffect(() => {
    const element = dialog.current!;
    element.showModal();
    return () => element.close();
  }, []);

  useEffect(() => {
    const controller = new AbortController();
    const directory = guest ? 'destinations' : 'trips/search';
    const url =
      '/api/platform/api/v1/' +
      directory +
      '/locations?country=' +
      encodeURIComponent(country.code);
    fetch(url, { signal: controller.signal })
      .then(async (response) => {
        if (!response.ok) throw new Error('Location lookup failed');
        const data = await response.json();
        if (data.country !== country.code || !Array.isArray(data.regions))
          throw new Error('Invalid locations');
        if (!controller.signal.aborted) setRegions(data.regions);
      })
      .catch(() => {
        if (!controller.signal.aborted) setFailed(true);
      });
    return () => controller.abort();
  }, [country.code, attempt, guest]);

  // Some small countries have no first-level divisions. Go straight to their cities.
  const current = choosingCity
    ? regions?.find((item) => item.name === regionName)
    : regions?.length === 1 && !regions[0].name
      ? regions[0]
      : undefined;
  const selected = current?.cities.filter((item) => cities.has(item.name)) ?? [];
  const term = searchable(query.trim());
  const choices = (current?.cities ?? regions ?? []).filter((item) =>
    searchable(item.name).includes(term),
  );
  useEffect(() => {
    input.current?.focus();
  }, [regions, current]);

  return (
    <dialog
      ref={dialog}
      className="destination-picker"
      data-dark={dark}
      aria-labelledby="destination-heading"
      onCancel={onClose}
      onClick={(event) => {
        if (event.target === event.currentTarget) onClose();
      }}
    >
      <div className="destination-panel">
        <header>
          <div>
            <p>{[country.name, current?.name].filter(Boolean).join(' › ')}</p>
            <h2 id="destination-heading">
              {current ? 'Choose cities' : 'Choose a state or region'}
            </h2>
          </div>
          <button type="button" aria-label="Close destination picker" onClick={onClose}>
            ×
          </button>
        </header>
        {failed ? (
          <div role="alert">
            Couldn’t load locations.{' '}
            <button
              type="button"
              onClick={() => {
                setFailed(false);
                setAttempt(attempt + 1);
              }}
            >
              Try again
            </button>
          </div>
        ) : !regions ? (
          <p role="status">Loading locations…</p>
        ) : (
          <>
            <input
              ref={input}
              type="search"
              value={query}
              onChange={(event) => setQuery(event.target.value)}
              aria-label={current ? 'Search cities' : 'Search states and regions'}
              placeholder={current ? 'Search cities' : 'Search states, provinces and regions'}
            />
            {current && (
              <div className="city-selection">
                <span role="status">
                  {selected.length ? `${selected.length} selected` : 'Select one or more cities'}
                </span>
                <button
                  type="button"
                  disabled={!selected.length}
                  onClick={() => setCities(new Set())}
                >
                  Clear cities
                </button>
              </div>
            )}
            <div className="destination-options" key={JSON.stringify([current?.name, term])}>
              {choices.map((item) => {
                const active = current ? cities.has(item.name) : item.name === regionName;
                return (
                  <button
                    type="button"
                    key={item.name}
                    aria-pressed={active}
                    onClick={() => {
                      if ('cities' in item) {
                        if (item.name !== regionName) setCities(new Set());
                        setRegionName(item.name);
                        setChoosingCity(true);
                        setQuery('');
                      } else {
                        setCities((previous) => {
                          const next = new Set(previous);
                          if (next.has(item.name)) next.delete(item.name);
                          else next.add(item.name);
                          return next;
                        });
                      }
                    }}
                  >
                    {item.symbol && (
                      <DestinationIcon
                        key={item.symbol.path}
                        symbol={item.symbol.path}
                        kind={item.symbol.kind}
                      />
                    )}
                    <span className="destination-name">{item.name}</span>
                    {'listed' in item && !item.listed && <small>No stays listed</small>}
                    <span aria-hidden="true" className={current ? 'city-check' : undefined}>
                      {current ? active && '✓' : '›'}
                    </span>
                  </button>
                );
              })}
              {!choices.length && (
                <p role="status">
                  {term
                    ? 'No matches. Try another spelling.'
                    : 'No locations listed. Go back or enter a city or state under Going to.'}
                </p>
              )}
            </div>
          </>
        )}
        <footer>
          <button
            type="button"
            onClick={() => {
              if (!choosingCity) return onClose();
              setQuery('');
              setChoosingCity(false);
            }}
          >
            ← Back
          </button>
          <a href="https://www.geonames.org/" target="_blank" rel="noreferrer">
            GeoNames
          </a>
          <button
            type="button"
            disabled={!selected.length}
            onClick={() =>
              onConfirm(
                current?.name ?? '',
                selected.map((item) => ({ name: item.name, symbol: item.symbol?.path })),
                current?.symbol?.path,
              )
            }
          >
            Continue →
          </button>
        </footer>
      </div>
    </dialog>
  );
}
