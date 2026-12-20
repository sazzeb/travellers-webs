'use client';
import { useCallback, useEffect, useRef, useState } from 'react';
import { Map, Marker, NavigationControl, LngLatBounds, setWorkerUrl } from 'maplibre-gl';
import { locationOf, type Recommendation } from './types';

const duration = () => (window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 0 : 850);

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
  const overview = useCallback((animate: boolean) => {
    if (!bounds.current.isEmpty())
      instance.current?.fitBounds(bounds.current, {
        padding: 50,
        maxZoom: 13,
        duration: animate ? duration() : 0,
      });
  }, []);
  useEffect(() => {
    if (!container.current) return;
    let map: Map;
    try {
      setWorkerUrl('/map-assets/worker.mjs');

      map = new Map({
        container: container.current,
        center: [0, 20],
        zoom: 1,
        style: {
          version: 8,
          sources: {
            streets: {
              type: 'raster',
              tiles: ['https://tile.openstreetmap.org/{z}/{x}/{y}.png'],
              tileSize: 256,
              maxzoom: 19,
              attribution:
                '© <a href="https://www.openstreetmap.org/copyright">OpenStreetMap contributors</a>',
            },
          },
          layers: [{ id: 'streets', type: 'raster', source: 'streets' }],
        },
      });
    } catch {
      const frame = requestAnimationFrame(() => setError(true));
      return () => cancelAnimationFrame(frame);
    }
    instance.current = map;
    map.addControl(new NavigationControl({ showCompass: false }), 'top-right');
    map.scrollZoom.disable();
    map.on('error', () => setError(true));
    map.on('idle', () => {
      if (map.isSourceLoaded('streets') && map.areTilesLoaded()) setError(false);
    });
    bounds.current = new LngLatBounds();
    matches.forEach((match, index) => {
      const point = locationOf(match);
      if (!point) return;
      bounds.current.extend(point);
      const pin = container.current!.ownerDocument.createElement('button');
      pin.className = 'rec-pin';
      pin.type = 'button';
      pin.textContent = String(index + 1);
      pin.setAttribute(
        'aria-label',
        'Explore ' + match.destination + ', recommendation ' + (index + 1),
      );
      pin.onclick = () => onSelect(index);
      new Marker({ element: pin }).setLngLat(point).addTo(map);
    });
    overview(false);
    return () => {
      instance.current = null;
      map.remove();
    };
  }, [matches, onSelect, overview]);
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
    if (point) instance.current?.flyTo({ center: point, zoom: 12, duration: duration() });
  }, [matches, selected]);
  return (
    <div className="rec-atlas">
      <div className="rec-map" ref={container} aria-label="Map of recommended stays" />
      <button className="rec-overview" type="button" onClick={() => overview(true)}>
        Fit all
      </button>
      {error && (
        <p className="rec-map-status" role="status">
          Street map unavailable. Explore the ranked list instead.
        </p>
      )}
    </div>
  );
}
