import { useRef } from 'react';
import { BookButton } from '../booking/checkout';
import { duration, stopName } from './itinerary';
import { MealLinks, VisitPrice, StopPhoto } from './stop-content';
import { StopDetails } from './stop-details';
import { isDining, type Recommendation, type Visit } from './types';
import { countryName, travelerCount } from './trip-summary';

export function TimelineStop({
  id,
  compact,
  match,
  stop: s,
  bookingDay,
  date,
  tag,
  previous,
  next,
  edit,
  addMeal,
  travel,
  onTravel,
}: {
  id?: string;
  compact?: boolean;
  match: Recommendation;
  stop: Visit;
  bookingDay?: string | null;
  date: string;
  tag?: string;
  previous?: Visit;
  next?: Visit;
  edit: () => void;
  addMeal?: () => void;
  travel?: number | null;
  onTravel: (value: number | null) => void;
}) {
  const { place, start, end } = s;
  const country = countryName(match.country);
  const guests = travelerCount(match);
  const optional = !!addMeal;
  const card = useRef<HTMLDivElement>(null);
  function focusStop() {
    const toggle = card.current?.querySelector<HTMLButtonElement>('[data-venue-toggle]');
    if (!toggle) return;
    if (toggle.getAttribute('aria-expanded') !== 'true') toggle.click();
    toggle.scrollIntoView({ block: 'center' });
  }
  return (
    <div
      id={id}
      className={'slot' + (optional ? ' meal-idea' : '') + (isDining(s) ? ' dining-stop' : '')}
    >
      <div className="rail">
        <time>{String(start ?? 'Flexible')}</time>
      </div>
      <div className="stop" ref={card}>
        {compact ? null : optional ? (
          <div>
            <StopPhoto stop={s} />
          </div>
        ) : (
          <button aria-label={'View ' + stopName(s)} onClick={focusStop}>
            <StopPhoto stop={s} />
          </button>
        )}
        <div className="body">
          <div className="row">
            <span className="tag">
              {tag ??
                (optional
                  ? 'MEAL IDEA'
                  : isDining(s)
                    ? 'FOOD & DINING'
                    : place?.kind === 'event'
                      ? 'EVENT'
                      : 'ACTIVITY')}{' '}
              {duration(s) != null ? ' · ' + duration(s) + ' min' : ''}
            </span>
            {!optional && <button onClick={edit}>Edit</button>}
          </div>
          <h4>{stopName(s)}</h4>
          <div className="trail">
            {[
              place?.address,
              end ? 'Until ' + String(end) : '',
              isDining(s) && s.hours_status === 'confirm_with_venue' ? 'Confirm hours' : '',
            ]
              .filter(Boolean)
              .join(' · ')}
          </div>
          <MealLinks stop={s} />
          <div className="row">
            <VisitPrice stop={s} />
            <BookButton stop={s} day={bookingDay} />
            {optional ? (
              <button className="pill" onClick={addMeal}>
                Add {s.label?.toLowerCase()}
              </button>
            ) : (
              <button className="pill" onClick={focusStop}>
                View details
              </button>
            )}
          </div>
        </div>
        <StopDetails
          stop={s}
          guests={guests}
          area={[match.destination, country].filter(Boolean).join(', ')}
          schedule={{
            date,
            previous,
            next,
            origin:
              typeof s.from_name === 'string'
                ? s.from_name
                : s.from_id === match.id
                  ? match.accommodation?.name
                  : undefined,
            travel,
            onTravel,
            editTime: edit,
          }}
        />
      </div>
    </div>
  );
}

export function StopForm({
  target,
  save,
  remove,
}: {
  target?: Visit;
  save: (stop: Visit) => void;
  remove?: () => void;
}) {
  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        const data = new FormData(e.currentTarget);
        const updated: Visit = {
          ...target,
          label: String(data.get('label')),
          start: String(data.get('start')),
          end: String(data.get('end')),
        };
        if (!target?.label && updated.label === target?.place?.name) delete updated.label;
        if (updated.end !== target?.end) delete updated.leave;
        save(updated);
      }}
    >
      <label className="field">
        Label
        <input
          name="label"
          required
          defaultValue={target?.label ?? String(target?.place?.name ?? '')}
        />
      </label>
      <label className="field">
        Start
        <input type="time" required name="start" defaultValue={String(target?.start ?? '')} />
      </label>
      <label className="field">
        End
        <input type="time" required name="end" defaultValue={String(target?.end ?? '')} />
      </label>
      <button className="cta wide">Save stop</button>
      {remove && (
        <button type="button" className="link" onClick={remove}>
          Remove stop
        </button>
      )}
    </form>
  );
}
