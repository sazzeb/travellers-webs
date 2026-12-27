import { text } from './venue-links';
import { Icon } from '@/components/ui/icon';
import type { Visit } from './types';
import { DetailIcon } from './stop-detail-controls';
import {
  visitTimeRange,
  parseScheduleMinutes,
  formatScheduleGap,
  formatClockTime,
  formatDuration,
} from './visit-time';

export type StopScheduleProps = {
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

export function StopSchedule({
  stop,
  previous,
  next,
  origin,
  area,
  date,
  travel,
  onTravel,
  editTime,
}: StopScheduleProps) {
  const { start, end } = visitTimeRange(stop);
  const previousEnd = previous ? visitTimeRange(previous).end : null;
  const nextStart = parseScheduleMinutes(next?.start);
  const depart = parseScheduleMinutes(stop.depart);
  const leave = parseScheduleMinutes(stop.leave);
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
      : formatScheduleGap(before - (t ?? 0)) +
        (t == null ? ' between stops, including travel.' : ' after allowing for travel.');
  const points = [
    [start == null ? '—' : t == null ? 'Set travel time' : formatClockTime(start - t), 'Depart'],
    [start == null ? '—' : formatClockTime(start), 'Start visit'],
    [
      end == null ? '—' : formatClockTime(end),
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
            <DetailIcon name="timer" />
            {formatDuration(end - start)} visit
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
              <DetailIcon name="route" />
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
              <DetailIcon name="minus" />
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
          <DetailIcon name="info" />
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
            <DetailIcon name="flag" />
            {next ? 'Next stop' : 'Last stop of the day'}
          </span>
          {next ? (
            <>
              {text(next.place?.name) || text(next.label) || 'Stop'}
              {nextStart != null && (
                <span className="twCaption">
                  {formatClockTime(nextStart)}
                  {end != null ? ' · ' + formatScheduleGap(nextStart - end) + ' before travel' : ''}
                </span>
              )}
            </>
          ) : (
            <span className="twCaption">No further activities planned.</span>
          )}
        </div>
        <button type="button" className="twLink" onClick={editTime}>
          <DetailIcon name="edit" />
          Edit time
        </button>
      </div>
      <div className="twNote">
        <Icon name="clock" />
        <span>
          {leave != null ? 'Leave venue at ' + formatClockTime(leave) + '. ' : ''}
          {stop.hours_status === 'confirmed'
            ? 'Hours confirmed.'
            : 'Confirm opening hours with the venue.'}{' '}
          Times are suggested.
        </span>
      </div>
    </>
  );
}
