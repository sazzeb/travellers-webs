import { useState } from 'react';
import { activityLabel, isDining, type ItineraryDay } from './types';
import { dayPlan, minutes, stopName, duration } from './itinerary';
import { price } from './stop-content';
import { Zoom } from './zoom';

export function DailyTimelineChart({
  destination,
  days,
  active,
  selectDay,
  plan,
  total,
  focusStop,
}: {
  destination: string;
  days: ItineraryDay[];
  active: number;
  selectDay: (index: number) => void;
  plan: ReturnType<typeof dayPlan>;
  total: number;
  focusStop: (index: number) => void;
}) {
  const [zoom, setZoom] = useState(100);
  const { stops, outings } = plan;
  const meals = stops.length - outings;
  const slots = stops.flatMap((s, i) => {
    const start = minutes(s.start),
      length = duration(s);
    return start == null || length == null ? [] : [{ s, i, start, length }];
  });
  const end = Math.max(1440, ...slots.map((slot) => slot.start + slot.length));
  return (
    <div className="daily-chart">
      <section id="xdaily">
        <div id="dailyTabs">
          <a href="#xcompare">Trip scores</a>
          <a href="#xdaily">Daily timeline</a>
        </div>
        <div className="row">
          <div>
            <div className="eyebrow">DAILY TIMELINE</div>
            <h2>
              {destination} · Day {plan.day}
            </h2>
            <div className="small">
              {activityLabel(outings)} · {meals} dining {meals === 1 ? 'stop' : 'stops'} · {total}{' '}
              min scheduled
            </div>
          </div>
          <div className="flex">
            <div className="xmode" id="xdates">
              {days.map((d, i) => (
                <button key={i} aria-pressed={active === i} onClick={() => selectDay(i)}>
                  Day {d.day}
                </button>
              ))}
            </div>
            <Zoom zoom={zoom} setZoom={setZoom} />
          </div>
        </div>
        <div className="xpanel">
          <div className="xscroll">
            <div id="xdplot" className="xplot" style={{ width: zoom + '%' }}>
              <div className="xline xhead">
                <span>Local time</span>
                <div className="xtrack last">
                  {[0, 6, 12, 18].map((t) => (
                    <b key={t} style={{ left: (t * 6000) / end + '%' }}>
                      {t}:00
                    </b>
                  ))}
                </div>
                <span>Price info</span>
              </div>
              {slots.map(({ s, i, start, length }) => (
                <button key={i} className="xline" onClick={() => focusStop(i)}>
                  <span className="xtitle">
                    {stopName(s)}
                    <small>{String(s.start)}</small>
                  </span>
                  <div className="xtrack">
                    <i
                      className={s.place?.kind === 'event' ? 'event' : isDining(s) ? 'dining' : ''}
                      style={{
                        left: (start * 100) / end + '%',
                        width: (length * 100) / end + '%',
                      }}
                    />
                  </div>
                  <span className="timeline-price" title={price(s) ?? undefined}>
                    {price(s)}
                  </span>
                </button>
              ))}
              {!slots.length && (
                <a className="pill" href="#planner">
                  Plan a stop ↑
                </a>
              )}
            </div>
          </div>
          <div className="xkey">
            <b>Activity</b>
            <b>Event</b>
            <b className="dining">Food &amp; dining</b> Select a stop for details.
          </div>
        </div>
      </section>
    </div>
  );
}
