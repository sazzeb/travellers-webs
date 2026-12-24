'use client';

import { useEffect, useState } from 'react';
import type { DesignLayer } from './types';

import { lookupVisitor, noLocation, type Postcard } from './visitor-conditions';

const refreshInterval = 15 * 60_000;
const retryInterval = 60_000;
let cached: Promise<Postcard> | undefined;
let expires = 0;

function currentPostcard() {
  if (!cached || Date.now() >= expires) {
    expires = Infinity;
    cached = lookupVisitor()
      .catch(() => noLocation)
      .then((card) => {
        expires = Date.now() + (card.weatherSource ? refreshInterval : retryInterval);
        return card;
      });
  }
  return cached;
}

export function useVisitorPostcard(enabled = true) {
  const [card, setCard] = useState<Postcard>();
  useEffect(() => {
    if (!enabled) return;
    let active = true;
    const update = () =>
      currentPostcard().then((value) => {
        if (active) setCard(value);
      });
    void update();
    const interval = window.setInterval(update, retryInterval);
    return () => {
      active = false;
      window.clearInterval(interval);
    };
  }, [enabled]);
  return card;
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
