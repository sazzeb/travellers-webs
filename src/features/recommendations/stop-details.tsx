import { useId, useState, type ReactNode } from 'react';
import { Icon } from '@/components/ui/icon';
import { detail } from './listing-values';
import type { Visit } from './types';

const drawings = {
  ticket: 'M2 5h20v5a2 2 0 0 0 0 4v5H2v-5a2 2 0 0 0 0-4ZM14 5v2m0 4v2m0 4v2',
  route:
    'M8 18a3 3 0 1 1-6 0 3 3 0 1 1 6 0Zm8-12a3 3 0 1 1 6 0 3 3 0 1 1-6 0ZM8 18h9a3 3 0 0 0 0-6H7a3 3 0 0 1 0-6h9',
  down: 'm6 9 6 6 6-6',
  timer: 'M10 2h4m-2 12 3-3m5 3a8 8 0 1 1-16 0 8 8 0 0 1 16 0Z',
  external: 'M5 19 19 5M8 5h11v11',
  info: 'M22 12a10 10 0 1 1-20 0 10 10 0 0 1 20 0ZM12 11v5m0-9v.1',
  minus: 'M5 12h14',
  flag: 'M4 22V4c5-6 10 5 16-1v11c-6 6-11-5-16 1',
  edit: 'm4 16-1 5 5-1L21 7q2-2-2-5-1-1-3 1ZM14 5l5 5',
};

function Mark({ name }: { name: keyof typeof drawings }) {
  return (
    <svg
      aria-hidden="true"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      <path d={drawings[name]} />
    </svg>
  );
}

function Panel({ venue = false, children }: { venue?: boolean; children: ReactNode }) {
  const id = useId();
  const [state, setState] = useState<'initial' | 'open' | 'closed'>('initial');
  const open = state === 'open';
  return (
    <>
      <button
        type="button"
        className="twHead"
        data-venue-toggle={venue || undefined}
        aria-expanded={open}
        aria-controls={id}
        onClick={() => setState(open ? 'closed' : 'open')}
      >
        <Mark name={venue ? 'ticket' : 'route'} />
        {venue ? 'Venue and booking details' : 'Travel & schedule'}
        <Mark name="down" />
      </button>
      <div className="twPane" id={id} inert={!open} aria-hidden={!open}>
        <div>
          <div className="twInner">{state !== 'initial' && children}</div>
        </div>
      </div>
    </>
  );
}

function text(value: unknown) {
  return typeof value === 'string' ? value.trim() : '';
}
function web(value: unknown) {
  if (!text(value)) return undefined;
  try {
    const url = new URL(text(value));
    return ['http:', 'https:'].includes(url.protocol) && !url.username && !url.password
      ? url.href
      : undefined;
  } catch {
    return undefined;
  }
}
function External({
  url,
  children,
  action = false,
}: {
  url: unknown;
  children: ReactNode;
  action?: boolean;
}) {
  const href = web(url);
  if (!href) return null;
  return (
    <a href={href} className={action ? 'cta' : undefined} target="_blank" rel="noopener noreferrer">
      {children}
      {action ? <Icon name="arrow" /> : <Mark name="external" />}
    </a>
  );
}
function minutes(value: unknown) {
  const m = /^(\d{1,2}):([0-5]\d)(?: \(\+(\d+)d\))?$/.exec(text(value));
  return m ? Number(m[1]) * 60 + Number(m[2]) + Number(m[3] ?? 0) * 1440 : null;
}
function clock(t: number) {
  const local = ((t % 1440) + 1440) % 1440;
  const h = Math.floor(local / 60);
  return (
    (h % 12 || 12) +
    ':' +
    String(local % 60).padStart(2, '0') +
    (h < 12 ? ' AM' : ' PM') +
    (t < 0 ? ' · prev day' : t >= 1440 ? ' · next day' : '')
  );
}
function lengthLabel(t: number) {
  return [Math.floor(t / 60) ? Math.floor(t / 60) + 'h' : '', t % 60 || !t ? (t % 60) + 'm' : '']
    .filter(Boolean)
    .join(' ');
}
function timing(stop: Visit) {
  const start = minutes(stop.start);
  let end = minutes(stop.end);
  if (start != null && end != null && end < start) end += 1440;
  return { start, end };
}
function gap(t: number) {
  return !t ? 'No gap' : lengthLabel(Math.abs(t)) + (t < 0 ? ' overlap' : ' available');
}
const money = new Intl.NumberFormat('en-US', {
  style: 'currency',
  currency: 'USD',
  minimumFractionDigits: 0,
  maximumFractionDigits: 2,
});
function bookingPrice(stop: Visit, guests: number | undefined) {
  const p = stop.place;
  if (p?.kind === 'buy') return null;
  const per = p?.visit_price_per_person_usd;
  const total =
    typeof stop.estimated_party_price_usd === 'number'
      ? stop.estimated_party_price_usd
      : typeof per === 'number' && guests
        ? per * guests
        : undefined;
  if (total != null) {
    const formula =
      typeof per === 'number' && guests && Math.abs(per * guests - total) < 0.01
        ? money.format(per) + ' × ' + guests + (guests === 1 ? ' traveler' : ' travelers') + ' · '
        : '';
    return {
      value: total === 0 ? 'Free' : money.format(total),
      note: total === 0 ? 'No charge in this plan' : formula + 'Estimated total',
    };
  }
  const tag = stop.price_tag;
  if (tag && tag.basis !== 'Not verified') return { value: tag.label, note: tag.basis };
  if (typeof per === 'number') return { value: money.format(per), note: 'Per traveler' };
  return { value: 'Check price', note: 'Confirm current rates with the venue' };
}

function Venue({ stop, area, guests }: { stop: Visit; area: string; guests?: number }) {
  const p = stop.place ?? {};
  const name = text(p.name) || text(stop.label) || 'Activity';
  const { start, end } = timing(stop);
  const price = bookingPrice(stop, guests);
  const site = web(p.website),
    booking = web(p.booking_url),
    source = web(p.source);
  const tags = Array.isArray(p.tags) ? p.tags.map(text).filter(Boolean) : [];
  const category =
    text(p.event_category) ||
    tags[0] ||
    {
      eat: 'Restaurant',
      drink: 'Food & dining',
      buy: 'Shopping',
      see: 'Attraction',
      event: 'Event',
    }[text(p.kind)] ||
    'Activity';
  const rating = typeof p.rating_out_of_five === 'number' ? '★ ' + p.rating_out_of_five : '';
  const coords = typeof p.lat === 'number' && typeof p.lon === 'number' ? p.lat + ', ' + p.lon : '';
  const city = text(p.city);
  const location =
    [text(p.address), city && !text(p.address).includes(city) ? city : '', text(p.country)]
      .filter(Boolean)
      .join(', ') || area;
  const map =
    'https://www.google.com/maps/search/?api=1&query=' +
    encodeURIComponent(coords || name + ', ' + location);
  const extra = p.details as Record<string, unknown> | undefined;
  const information = [
    detail('Directions', extra?.directions),
    detail('Booking policies', p.booking_policies),
    detail('Menu items', p.menu_items),
    detail('Upgrades', p.upgrades),
    detail('Confirm with venue', stop.needs_confirmation),
  ].filter(Boolean);
  const photos = new Set<string>();
  for (const field of [
    p.photo_credits,
    extra?.photo_credits,
    p.photo_sources,
    extra?.photo_sources,
    p.photos,
  ]) {
    if (!field) continue;
    const urls = typeof field === 'object' ? Object.values(field) : [field];
    for (const raw of urls) {
      const url = web(raw);
      if (url) photos.add(url);
    }
  }
  const phone = text(p.phone);
  const published = text(p.published_price);
  const badge = !price
    ? 'Shopping'
    : price.value === 'Free'
      ? 'Free entry'
      : p.kind === 'event' && booking
        ? 'Ticketed event'
        : booking
          ? 'Reservation preview'
          : 'Venue information';
  const menu = web(p.menu);
  const priceSource = web(stop.price_tag?.source);
  const [action, actionText] =
    [
      [booking, p.kind === 'event' ? 'Review tickets' : 'Review booking'],
      [site, 'Visit website'],
      [menu, 'View menu'],
      [priceSource || source, 'View listing'],
    ].find(([url]) => url) ?? [];
  return (
    <>
      <div className="twTop">
        <div>
          <b className="twTitle">{name}</b>
          <span className="twCaption">
            {[category.charAt(0).toUpperCase() + category.slice(1), rating]
              .filter(Boolean)
              .join(' · ')}
          </span>
        </div>
        <span className="twBadge">
          {price?.value === 'Free' ? <Icon name="check" /> : <Mark name="ticket" />}
          {badge}
        </span>
      </div>
      {text(p.description) && <p>{text(p.description)}</p>}
      <div className="twSplit">
        <div>
          <span className="twLabel">
            <Icon name="pin" />
            Location
          </span>
          {location}
          <span className="twCaption">
            {coords
              ? [p.lat, p.lon].map((n) => Number(n).toFixed(5)).join(', ')
              : !p.address
                ? 'Meeting point unconfirmed'
                : ''}
          </span>
          <div className="twLinks">
            <External url={map}>Search map</External>
            {!price && booking !== site && <External url={booking}>Booking</External>}
            {(!price || site !== action) && <External url={site}>Website</External>}
            {menu !== site && (!price || menu !== action) && <External url={menu}>Menu</External>}
            {phone && /\d/.test(phone) && (
              <a href={'tel:' + phone.replace(/[^0-9+]/g, '')}>{phone}</a>
            )}
          </div>
        </div>
        <div>
          <span className="twLabel">
            <Icon name="clock" />
            Opening hours
          </span>
          {text(p.hours) || 'Confirm with venue'}
          {start != null && (
            <span className="twCaption">
              Planned visit · {clock(start)}
              {end != null ? ' – ' + clock(end) : ''}
            </span>
          )}
        </div>
      </div>
      {price && published && published !== price.value && (
        <p>
          <b>Published rates</b>
          <br />
          {published}
        </p>
      )}
      {price && (
        <div className="twBox twTop">
          <div>
            <div className={'twTotal' + (price.value.length > 25 ? ' twLong' : '')}>
              {price.value}
            </div>
            <span className="twCaption">{price.note}</span>
          </div>
          <External url={action} action>
            {actionText}
          </External>
        </div>
      )}
      {information.length > 0 && (
        <details className="twSources">
          <summary>More venue information</summary>
          <dl>{information}</dl>
        </details>
      )}
      <details className="twSources">
        <summary>Source &amp; photo credits</summary>
        {!source &&
          !priceSource &&
          !photos.size &&
          !text(p.attribution) &&
          !web(p.seat_map) &&
          'No source or photo credits supplied.'}
        {[text(p.attribution), p.last_updated ? 'Updated ' + text(p.last_updated) : '', ...tags]
          .filter(Boolean)
          .join(' · ')}
        <div className="twLinks">
          <External url={source}>Listing source</External>
          {priceSource !== source && <External url={priceSource}>Price source</External>}
          <External url={p.seat_map}>Seat map</External>
          {[...photos].map((url, i) => (
            <External url={url} key={url}>
              Photo reference {i + 1}
            </External>
          ))}
        </div>
      </details>
    </>
  );
}

type ScheduleProps = {
  stop: Visit;
  previous?: Visit;
  next?: Visit;
  origin?: string;
  area: string;
  date: string;
  travel: number | null | undefined;
  onTravel: (value: number | null) => void;
  editTime: () => void;
};

function Schedule({
  stop,
  previous,
  next,
  origin,
  area,
  date,
  travel,
  onTravel,
  editTime,
}: ScheduleProps) {
  const { start, end } = timing(stop);
  const previousEnd = previous ? timing(previous).end : null;
  const nextStart = minutes(next?.start);
  const depart = minutes(stop.depart);
  const leave = minutes(stop.leave);
  const estimate =
    typeof stop.travel_minutes === 'number'
      ? stop.travel_minutes
      : start != null && depart != null
        ? (start - depart + 1440) % 1440
        : null;
  const t = travel === undefined ? estimate : travel;
  const before = previousEnd != null && start != null ? start - previousEnd : null;
  const info =
    before == null
      ? t == null
        ? 'Enter a travel estimate to calculate when to leave.'
        : 'Departure uses your travel estimate.'
      : gap(before - (t ?? 0)) +
        (t == null ? ' between stops, including travel.' : ' after allowing for travel.');
  const points = [
    [start == null ? '—' : t == null ? 'Set travel time' : clock(start - t), 'Depart'],
    [start == null ? '—' : clock(start), 'Start visit'],
    [
      end == null ? '—' : clock(end),
      stop.end_time_estimated === false ? 'End visit' : 'Estimated end',
    ],
  ];
  const update = (n: number) => onTravel(Math.max(0, Math.min(1440, Math.round(n))));
  return (
    <>
      <div className="twTop">
        <div>
          <b className="twTitle">{date}</b>
          <span className="twCaption">{area} · Local time</span>
        </div>
        {start != null && end != null && (
          <span className="twBadge">
            <Mark name="timer" />
            {lengthLabel(end - start)} visit
          </span>
        )}
      </div>
      <div className="twRoute" aria-live="polite">
        {points.map(([value, label]) => (
          <div key={label}>
            <strong>{value}</strong>
            <span className="twCaption">{label}</span>
          </div>
        ))}
      </div>
      <div className="twBox">
        <div className="twTop">
          <div>
            <span className="twLabel">
              <Mark name="route" />
              Travel time
            </span>
            <span className="twCaption">
              From{' '}
              {origin ||
                text(previous?.place?.name) ||
                text(previous?.label) ||
                'your starting point'}
            </span>
          </div>
          <div className="twInputs">
            <button
              type="button"
              aria-label="Decrease travel time"
              onClick={() => update((t ?? 0) - 5)}
            >
              <Mark name="minus" />
            </button>
            <input
              type="number"
              min={0}
              max={1440}
              step={1}
              placeholder="—"
              aria-label="Travel time in minutes"
              value={t ?? ''}
              onChange={(e) =>
                e.target.value === '' ? onTravel(null) : update(e.target.valueAsNumber)
              }
            />
            min
            <button
              type="button"
              aria-label="Increase travel time"
              onClick={() => update((t ?? 0) + 5)}
            >
              <Icon name="plus" />
            </button>
          </div>
        </div>
        <div className="twNote">
          <Mark name="info" />
          <span>
            {typeof stop.estimated_miles === 'number' ? info.replace(/\.$/, '') : info}
            {typeof stop.estimated_miles === 'number'
              ? ' · ' + stop.estimated_miles + ' mi estimated'
              : ''}
          </span>
        </div>
      </div>
      <div className="twTop">
        <div>
          <span className="twLabel">
            <Mark name="flag" />
            {next ? 'Next stop' : 'Last stop of the day'}
          </span>
          {next ? (
            <>
              {text(next.place?.name) || text(next.label) || 'Stop'}
              {nextStart != null && (
                <span className="twCaption">
                  {clock(nextStart)}
                  {end != null ? ' · ' + gap(nextStart - end) + ' before travel' : ''}
                </span>
              )}
            </>
          ) : (
            <span className="twCaption">No further activities planned.</span>
          )}
        </div>
        <button type="button" className="twLink" onClick={editTime}>
          <Mark name="edit" />
          Edit time
        </button>
      </div>
      <div className="twNote">
        <Icon name="clock" />
        <span>
          {leave != null ? 'Leave venue at ' + clock(leave) + '. ' : ''}
          {stop.hours_status === 'confirmed'
            ? 'Hours confirmed.'
            : 'Confirm opening hours with the venue.'}{' '}
          Times are suggested.
        </span>
      </div>
    </>
  );
}

type DetailProps = {
  stop: Visit;
  area: string;
  guests?: number;
  schedule?: Omit<ScheduleProps, 'stop' | 'area'>;
};
export function StopDetails({ stop, area, guests, schedule }: DetailProps) {
  return (
    <div className="twFold">
      <Panel venue>
        <Venue stop={stop} area={area} guests={guests} />
      </Panel>
      {schedule && (
        <Panel>
          <Schedule stop={stop} area={area} {...schedule} />
        </Panel>
      )}
    </div>
  );
}
