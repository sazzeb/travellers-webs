import { usePhotoFallback } from './use-photo-fallback';
import { Icon } from '@/components/ui/icon';
import { isDining, type Visit } from './types';
import { web, mapSearch } from './venue-links';

export function price(stop: Visit) {
  if (stop.place?.kind === 'buy') return null;
  return (
    stop.price_tag?.label ??
    (typeof stop.estimated_party_price_usd === 'number'
      ? 'USD ' + stop.estimated_party_price_usd
      : 'Price unavailable')
  );
}

export function MealLinks({ stop }: { stop: Visit }) {
  const p = stop.place;
  if (!p || !isDining(stop)) return null;
  const links = new Map<string, string>();
  for (const [label, url] of [
    ['Menu', p.menu],
    ['Reservations', p.booking_url],
    ['Website', p.website],
  ] as const) {
    if (typeof url !== 'string' || !/^https?:\/\//i.test(url.trim())) continue;
    const href = web(url);
    if (href && !links.has(href)) links.set(href, label);
  }
  const address = [p.name, p.address, p.city, p.country].filter(Boolean).join(', ');
  if (address) links.set(mapSearch(address), 'Map');
  return (
    <div className="meal-links">
      {[...links].map(([url, label]) => (
        <a
          key={url}
          href={url}
          target="_blank"
          rel="noopener noreferrer"
          aria-label={label + ' for ' + String(p.name)}
        >
          {label} ↗
        </a>
      ))}
    </div>
  );
}

export function VisitPrice({ stop }: { stop: Visit }) {
  const label = price(stop);
  if (!label) return null;
  const tag = stop.price_tag;
  const source = tag?.source;
  const basis =
    tag?.basis ??
    (typeof stop.estimated_party_price_usd === 'number' ? 'Party estimate' : 'Not verified');
  return (
    <div className="visit-price">
      <b>{label}</b>
      {source && /^https?:\/\//i.test(source) ? (
        <a href={source} target="_blank" rel="noreferrer">
          {basis} · View source ↗
        </a>
      ) : (
        <small>{basis}</small>
      )}
    </div>
  );
}

export function StopPhoto({ stop, compact = false }: { stop: Visit; compact?: boolean }) {
  const { available, reject } = usePhotoFallback();
  const src =
    Array.isArray(stop.place?.photos) &&
    stop.place.photos.find((u: unknown) => available(u) && /^https?:\/\//i.test(u));
  const skip = () => reject(src);
  return src ? (
    <img
      key={src}
      src={src}
      referrerPolicy="no-referrer"
      loading="lazy"
      alt={String(stop.place?.name || 'Activity')}
      onError={skip}
      onLoad={(e) => {
        if (e.currentTarget.naturalWidth < 100 || e.currentTarget.naturalHeight < 80) skip();
      }}
    />
  ) : compact ? null : (
    <span className="venue-icon">
      <Icon name={stop.place?.kind === 'event' ? 'calendar' : 'pin'} />
    </span>
  );
}
