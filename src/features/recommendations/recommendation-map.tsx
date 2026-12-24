'use client';
import { useCallback, useEffect, useRef, useState } from 'react';
import {
  Map,
  Marker,
  NavigationControl,
  ScaleControl,
  LngLatBounds,
  setWorkerUrl,
} from 'maplibre-gl';
import { locationOf, type Recommendation } from './types';

const duration = () => (window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 0 : 850);
type Pin = { point: [number, number]; label: string; index: number };

export default function RecommendationMap({
  matches,
  selected,
  onSelect,
}: {
  matches: Recommendation[];
  selected: number;
  onSelect: (index: number) => void;
}) {
  const container = useRef<HTMLDivElement>(null);
  const instance = useRef<Map | null>(null);
  const bounds = useRef(new LngLatBounds());
  const [error, setError] = useState(false);
  const [attempt, setAttempt] = useState(0);
  // Room and activity refreshes must not reset the user's map position.
  const pins = matches.flatMap((stay, index) => {
    const point = locationOf(stay);
    return point ? [{ point, index, label: stay.accommodation?.name || stay.destination }] : [];
  });
  const geometry = JSON.stringify(pins);
  const overview = useCallback((animate: boolean) => {
    if (!bounds.current.isEmpty())
      instance.current?.fitBounds(bounds.current, {
        padding: { top: 85, bottom: 70, left: 45, right: 65 },
        maxZoom: 15,
        duration: animate ? duration() : 0,
      });
  }, []);
  useEffect(() => {
    const node = container.current;
    if (!node) return;
    let map: Map;
    try {
      setWorkerUrl('/map-assets/worker.mjs');
      map = new Map({
        container: node,
        center: [0, 20],
        zoom: 1,
        style: 'https://tiles.openfreemap.org/styles/liberty',
      });
    } catch {
      const frame = requestAnimationFrame(() => setError(true));
      return () => cancelAnimationFrame(frame);
    }
    instance.current = map;
    map.addControl(new NavigationControl(), 'top-right');
    map.addControl(new ScaleControl({ maxWidth: 90 }), 'bottom-left');
    map.scrollZoom.disable();
    let checkCoverage = true;
    map.on('error', () => {
      checkCoverage = true;
      if (!map.getStyle()?.layers?.length) setError(true);
    });
    const timeout = window.setTimeout(() => {
      if (!map.isStyleLoaded()) setError(true);
    }, 15000);
    map.on('idle', () => {
      window.clearTimeout(timeout);
      // Failed tile requests also leave the map idle. Avoid querying every
      // feature after normal pans once we know geography is rendering.
      if (checkCoverage) {
        checkCoverage = !map.queryRenderedFeatures().length;
        setError(checkCoverage);
      }
    });
    bounds.current = new LngLatBounds();
    const markers: Pin[] = JSON.parse(geometry);
    markers.forEach(({ point, index, label }) => {
      bounds.current.extend(point);
      const pin = node.ownerDocument.createElement('button');
      pin.className = 'rec-pin';
      pin.type = 'button';
      pin.textContent = String(index + 1);
      pin.title = label;
      pin.setAttribute('aria-label', 'Explore ' + label + ', recommendation ' + (index + 1));
      pin.onclick = () => {
        if (pin.getAttribute('aria-pressed') === 'true')
          map.flyTo({ center: point, zoom: 15, duration: duration() });
        else onSelect(index);
      };
      new Marker({ element: pin }).setLngLat(point).addTo(map);
    });
    overview(false);
    return () => {
      window.clearTimeout(timeout);
      instance.current = null;
      map.remove();
    };
  }, [geometry, onSelect, overview, attempt]);
  const previous = useRef(selected);
  useEffect(() => {
    container.current
      ?.querySelectorAll('.rec-pin')
      .forEach((pin) =>
        pin.setAttribute('aria-pressed', String(pin.textContent === String(selected + 1))),
      );
    if (previous.current === selected) return;
    previous.current = selected;
    const point = locationOf(matches[selected]);
    if (point) instance.current?.flyTo({ center: point, zoom: 15, duration: duration() });
  }, [matches, selected, attempt]);
  const point = locationOf(matches[selected]);
  return (
    <div className="rec-atlas">
      <div className="rec-map" ref={container} aria-label="Map of recommended stays" />
      <select
        className="rec-map-picker"
        aria-label="Explore a stay on the map"
        value={selected}
        onChange={(event) => onSelect(Number(event.target.value))}
      >
        {!point && (
          <option value={selected} disabled>
            Choose a mapped stay
          </option>
        )}
        {pins.map(({ index, label }) => (
          <option key={index} value={index}>
            #{index + 1} · {label}
          </option>
        ))}
      </select>
      <button className="rec-overview" type="button" onClick={() => overview(true)}>
        Fit all
      </button>
      {error && (
        <div className="rec-map-status" role="status">
          Street map unavailable.
          <button
            className="link"
            onClick={() => {
              setError(false);
              setAttempt(attempt + 1);
            }}
          >
            Retry
          </button>
          {point && (
            <a
              className="link"
              href={
                'https://www.google.com/maps/search/?api=1&query=' +
                encodeURIComponent(point[1] + ',' + point[0])
              }
              target="_blank"
              rel="noreferrer"
            >
              Open map ↗
            </a>
          )}
        </div>
      )}
    </div>
  );
}
