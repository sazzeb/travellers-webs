'use client';

import Image from 'next/image';
import { useState } from 'react';
import { arrange, mapWidth, mapHeight, spreadStays, type Marker } from './stay-map-layout';
import { rateText } from './stay-currency';
import { stayCity, stayEndpoint, useStayFeed } from './weekly-stays';
import type { DesignLayer } from './types';
import './weekly-stay-map.scss';

function SelectedStay({ marker, discard }: { marker: Marker; discard: (id: string) => void }) {
  const { item, price } = marker.card;
  const location =
    marker.city === item.countryName ? marker.city : marker.city + ', ' + item.countryName;
  const amount = rateText(price);
  return (
    <article className="mapped-stay" aria-live="polite" aria-atomic="true">
      <a
        className="mapped-photo"
        href={item.photoSource}
        target="_blank"
        rel="noreferrer"
        aria-label={'Photo credit: ' + item.name}
        title="Photo credit"
      >
        <Image
          key={item.photo}
          src={stayEndpoint + '?photo=' + item.photo}
          unoptimized
          width={335}
          height={154}
          alt={item.name}
          onError={() => discard(item.id)}
        />
      </a>
      <strong>Selected stay</strong>
      <h3
        title={item.name}
        style={{ fontSize: Math.min(26, Math.max(18, 600 / item.name.length)) }}
      >
        {item.name}
      </h3>
      <p title={location}>{location}</p>
      <div className="mapped-type">
        <svg
          width="17"
          height="17"
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth="1.8"
          strokeLinecap="round"
          strokeLinejoin="round"
          aria-hidden="true"
        >
          <path d="M3 19V6m0 10h18v3m0-3v-4a3 3 0 0 0-3-3h-6v7" />
          <circle cx="7.5" cy="11" r="2.5" />
        </svg>
        {item.type}
      </div>
      <a
        className="mapped-rate"
        href={item.price.source_url || item.source || item.url}
        title={item.attribution || 'Rate source'}
        target="_blank"
        rel="noreferrer"
      >
        <b data-currency={price.currency} className={amount.length > 16 ? 'compact' : ''}>
          {amount}
        </b>
        <span>{price.unit === 'night' ? '/ night' : '/ room'}</span>
      </a>
      <a className="mapped-link" href={item.url} target="_blank" rel="noreferrer">
        View this stay <span aria-hidden="true">→</span>
      </a>
    </article>
  );
}

export function WeeklyStayMap({ layer }: { layer: DesignLayer }) {
  const { cards, failed, retry, discard } = useStayFeed();
  const [chosen, setChosen] = useState<string>();
  const background = layer.children?.[0]?.fills?.[0]?.image;
  const labels = layer.children?.filter((c) => c.text && c.style.left < mapWidth) ?? [];
  const pins = spreadStays(cards ?? []);
  const markers = arrange(
    pins,
    labels.map((c) => c.style),
    ({ card }) => ({
      city: stayCity(card.item),
      rate: rateText({ ...card.price, maximum: card.price.minimum }),
    }),
  );
  const active =
    markers.find((m) => m.card.item.id === chosen) ??
    markers.find((m) => m.card === pins[0]?.card) ??
    markers[0];
  const unavailable = failed || (!!cards && markers.length < 10);

  return (
    <section
      className="design-layer weekly-stay-map"
      style={{ ...layer.style, backgroundColor: layer.fills?.[0]?.color }}
      data-design-id={layer.id}
      data-design-name={layer.name}
      aria-label={layer.name}
    >
      <div
        className="stay-atlas"
        style={{ backgroundImage: 'url("' + background + '")', width: mapWidth, height: mapHeight }}
      >
        {labels.map((c) => (
          <span
            key={c.key}
            aria-hidden="true"
            style={{
              ...c.style,
              position: 'absolute',
              whiteSpace: 'nowrap',
              left: c.style.left - 1,
              top: c.style.top - 1,
            }}
          >
            {c.text}
          </span>
        ))}
        {!unavailable && active && (
          <>
            <svg className="stay-leaders" width={mapWidth} height={mapHeight} aria-hidden="true">
              {markers.map(({ x, y, box, card }) => (
                <g key={card.item.id} className={card === active.card ? 'selected' : ''}>
                  <line
                    x1={x}
                    y1={y}
                    x2={Math.max(box.left + 13, Math.min(x, box.left + box.width - 13))}
                    y2={box.top + box.height / 2}
                  />
                  <circle cx={x} cy={y} r="4.5" />
                </g>
              ))}
            </svg>
            {markers.map(({ card, box, city, rate, x, y }) => {
              const title =
                city +
                ', ' +
                card.item.countryName +
                ' · ' +
                card.item.name +
                ' · ' +
                rateText(card.price);
              return (
                <button
                  key={card.item.id}
                  type="button"
                  style={box}
                  className="stay-pin"
                  aria-label={title}
                  title={title}
                  aria-pressed={card === active.card}
                  onClick={() => setChosen(card.item.id)}
                >
                  <span>{city}</span> {rate}
                  <i
                    aria-hidden="true"
                    style={{ left: x - box.left - 10, top: y - box.top - 10 }}
                  />
                </button>
              );
            })}
            <div className="stay-legend">
              <span>Selected stay</span>
              <span>Other stays · {active.card.price.currency}</span>
            </div>
          </>
        )}
      </div>
      {unavailable ? (
        <div role="status">
          Map stays are temporarily unavailable. <button onClick={retry}>Try again</button>
        </div>
      ) : active ? (
        <SelectedStay marker={active} discard={discard} />
      ) : (
        <div role="status">Loading stays…</div>
      )}
    </section>
  );
}
