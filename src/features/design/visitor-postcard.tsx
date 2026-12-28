'use client';

import { useSyncExternalStore } from 'react';
import type { DesignLayer } from './types';
import { lookupVisitor, noLocation, type Postcard } from './visitor-conditions';

const refreshInterval = 15 * 60_000;
const retryInterval = 60_000;
let cached: Postcard | undefined;
let expires = 0;
const listeners = new Set<() => void>();
let interval: number;

function publish(card: Postcard) {
  cached = card;
  listeners.forEach((listener) => listener());
}

async function refresh() {
  if (Date.now() < expires) return;
  expires = Infinity;
  const card = await lookupVisitor((location) => {
    // Display the photo immediately, without waiting for weather and culture services.
    if (!cached || cached.city !== location.city || cached.countryCode !== location.countryCode)
      publish(location);
  }).catch(() => noLocation);
  expires = Date.now() + (card.weatherSource ? refreshInterval : retryInterval);
  publish(card);
}

function subscribe(listener: () => void) {
  listeners.add(listener);
  if (listeners.size === 1) {
    void refresh();
    interval = window.setInterval(refresh, retryInterval);
  }
  return () => {
    listeners.delete(listener);
    if (!listeners.size) window.clearInterval(interval);
  };
}

const inactive = () => () => {};

export function useVisitorPostcard(enabled = true) {
  return useSyncExternalStore(
    enabled ? subscribe : inactive,
    () => cached,
    () => undefined,
  );
}

export function VisitorPostcardText({
  layer,
  field,
  postal = false,
}: {
  layer: DesignLayer;
  field: 'city' | 'country' | 'region' | 'temperature' | 'culture';
  postal?: boolean;
}) {
  const card = useVisitorPostcard();
  const value = postal
    ? (card?.country && card[field].toUpperCase()) || ''
    : (card?.[field] ?? '…');
  return (
    <div
      className="design-layer visitor-postcard-text"
      data-design-name={layer.name}
      title={
        field === 'temperature' && card?.weatherSource
          ? `Current temperature: ${value} · ${card.weatherSource}`
          : value
      }
      style={{
        ...layer.style,
        ...(field === 'culture' && { whiteSpace: 'normal', color: '#625360', fontSize: 16 }),
        ...(postal && {
          fontSize: Math.min(
            Number(layer.style.fontSize),
            (layer.style.width / Math.max(1, Array.from(value).length)) * 1.25,
          ),
          letterSpacing: '0.04em',
        }),
        ...(!postal &&
          field === 'city' && {
            fontSize: Math.min(100, 760 / Math.max(1, Array.from(value).length)),
            letterSpacing: '-0.045em',
            color: '#3b224a',
          }),
      }}
    >
      {value}
    </div>
  );
}
