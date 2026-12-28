'use client';

import Image from 'next/image';
import { createContext, useContext, type ReactNode, type CSSProperties } from 'react';
import { rateText, type Rate } from './stay-currency';
import { shuffle, useWeeklySelection, type Pool } from './weekly-selection';
import './weekly-stays.scss';

export type Stay = {
  id: string;
  name: string;
  type: string;
  city: string;
  lat?: number;
  lon?: number;
  country: string;
  countryName: string;
  price: Rate;
  url: string;
  photo: string;
  photoSource: string;
  source: string | null;
  attribution: string | null;
};

export const stayEndpoint = '/api/weekly-stays';
function selectStays(pool: Pool & { stays: Stay[] }) {
  return shuffledStays(pool.stays);
}

function useStayPool(enabled: boolean) {
  return useWeeklySelection(enabled ? stayEndpoint : null, selectStays, (all) => all);
}

export const StayContext = createContext<ReturnType<typeof useStayPool> | null>(null);

export function WeeklyStayProvider({ children }: { children: ReactNode }) {
  const pool = useStayFeed();
  return <StayContext.Provider value={pool}>{children}</StayContext.Provider>;
}

export function useStayFeed(enabled = true) {
  const shared = useContext(StayContext);
  const standalone = useStayPool(enabled && !shared);
  return shared ?? standalone;
}

export function stayCity(stay: Stay) {
  return stay.city.replace(' (' + stay.countryName + ')', '');
}

export function shuffledStays(stays: Stay[]) {
  if (stays.length !== 32 || new Set(stays.map((stay) => stay.country)).size !== 32)
    throw new Error('Incomplete weekly selection');
  return shuffle(stays);
}

function StayCard({ stay, price, onError }: { stay: Stay; price: Rate; onError: () => void }) {
  const rate = rateText(price);
  const city = stayCity(stay);
  const location = city === stay.countryName ? city : city + ' · ' + stay.countryName;
  const label = stay.price.label?.replace(/^for /i, '').trim();
  const room =
    label && !/^(?:prices range|with room rates starting|per room)$/i.test(label)
      ? label[0].toUpperCase() + label.slice(1)
      : '';
  const basis =
    stay.price.unit === 'night'
      ? room
        ? room + ' · Per night'
        : 'Per night'
      : room || (stay.price.currency === price.currency ? 'Published rate' : 'Converted rate');
  const source = stay.price.source_url || stay.source || stay.url;
  return (
    <article className="weekly-stay">
      <a className="weekly-stay-main" href={stay.url} target="_blank" rel="noreferrer">
        <div className="weekly-stay-picture">
          <Image
            unoptimized
            src={stayEndpoint + '?photo=' + stay.photo}
            alt=""
            width={960}
            height={540}
            onError={onError}
          />
          <span>{stay.type}</span>
          <b aria-hidden="true">↗</b>
        </div>
        <h3 title={stay.name}>{stay.name}</h3>
        <p title={location}>{location}</p>
        <div className="weekly-stay-offer">
          <div>
            <strong data-currency={price.currency} className={rate.length > 13 ? 'compact' : ''}>
              {rate}
            </strong>
            <small title={basis}>{basis}</small>
          </div>
          <span>
            View stay <span aria-hidden="true">→</span>
          </span>
        </div>
      </a>
      <footer>
        <a href={source} target="_blank" rel="noreferrer" title={stay.attribution || undefined}>
          {source.includes('wikivoyage.org/') ? 'Wikivoyage · CC BY-SA' : 'Rate source'}
        </a>
        <a href={stay.photoSource} target="_blank" rel="noreferrer">
          Photo credit
        </a>
      </footer>
    </article>
  );
}

export function WeeklyStays({ style, layerId }: { style: CSSProperties; layerId?: string }) {
  const { cards, failed, retry, discard } = useStayFeed();
  return (
    <section
      aria-labelledby="weekly-stays-title"
      data-design-id={layerId}
      data-design-name="Check out the accommodations"
      className="design-layer weekly-stays"
      style={style}
    >
      <span aria-hidden="true" className="design-fill" />
      <h2 id="weekly-stays-title">Check out the accommodations</h2>
      {failed ? (
        <div role="status">
          Accommodations are temporarily unavailable. <button onClick={retry}>Try again</button>
        </div>
      ) : cards ? (
        <div className="weekly-stays-grid">
          {cards.slice(0, 8).map(({ item: stay, price }) => (
            <StayCard key={stay.id} stay={stay} price={price} onError={() => discard(stay.id)} />
          ))}
        </div>
      ) : (
        <div role="status">Loading accommodations…</div>
      )}
    </section>
  );
}
