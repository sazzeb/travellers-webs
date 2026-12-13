'use client';
import { useEffect, useRef, useState, type CSSProperties } from 'react';
import type { DesignAction, DesignVariables } from './types';

type Field = 'departure' | 'return';
const fmt = (day: Date, options: Intl.DateTimeFormatOptions) =>
  day.toLocaleDateString('en-US', options);
const monthAt = (day: Date, offset = 0) => new Date(day.getFullYear(), day.getMonth() + offset, 1);
const keyOf = (day: Date) =>
  [
    day.getFullYear(),
    String(day.getMonth() + 1).padStart(2, '0'),
    String(day.getDate()).padStart(2, '0'),
  ].join('-');
const parse = (key: string) => new Date(key + 'T12:00:00');
const label = (key: string) => fmt(parse(key), { month: 'short', day: 'numeric', year: 'numeric' });

function Month({
  month,
  move,
  start,
  end,
  select,
  minimum = '',
}: {
  month: Date;
  move: (offset: number) => void;
  start: string;
  end: string;
  select?: (key: string) => void;
  minimum?: string;
}) {
  const count = new Date(month.getFullYear(), month.getMonth() + 1, 0).getDate();
  return (
    <section className="trip-month">
      <header>
        <button type="button" aria-label="Previous month" onClick={() => move(-1)}>
          ‹
        </button>
        <strong>{fmt(month, { month: 'long', year: 'numeric' })}</strong>
        <button type="button" aria-label="Next month" onClick={() => move(1)}>
          ›
        </button>
      </header>
      <div className="month-grid">
        {['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'].map((day) => (
          <small key={day}>{day}</small>
        ))}
        {Array.from({ length: month.getDay() }, (_, i) => (
          <span key={'blank' + i} />
        ))}
        {Array.from({ length: count }, (_, i) => {
          const key = keyOf(new Date(month.getFullYear(), month.getMonth(), i + 1));
          const className =
            key === start || key === end
              ? 'endpoint'
              : key > start && start && key < end
                ? 'in-range'
                : '';
          return select ? (
            <button
              type="button"
              key={key}
              className={className}
              disabled={key < minimum}
              aria-pressed={key === start || key === end}
              aria-label={label(key)}
              onClick={() => select(key)}
            >
              {i + 1}
            </button>
          ) : (
            <span key={key} className={className}>
              {i + 1}
            </span>
          );
        })}
      </div>
    </section>
  );
}

function Preview({ date, start, end }: { date: string; start: string; end: string }) {
  const [month, setMonth] = useState(() => monthAt(parse(date)));
  return <Month month={month} move={(n) => setMonth(monthAt(month, n))} start={start} end={end} />;
}

function Picker({
  field,
  initial,
  minimum,
  close,
  confirm,
}: {
  field: Field;
  initial: string;
  minimum: string;
  close: () => void;
  confirm: (key: string) => void;
}) {
  const dialog = useRef<HTMLDialogElement>(null);
  const [draft, setDraft] = useState(initial);
  const [month, setMonth] = useState(() => monthAt(parse(initial)));
  useEffect(() => {
    const el = dialog.current;
    el?.showModal();
    return () => el?.close();
  }, []);
  return (
    <dialog
      className="trip-date-dialog"
      ref={dialog}
      aria-label={'Choose ' + field + ' date'}
      onCancel={close}
    >
      <header>
        <small>{parse(draft).getFullYear()}</small>
        <strong>{fmt(parse(draft), { weekday: 'short', month: 'short', day: 'numeric' })}</strong>
      </header>
      <Month
        month={month}
        move={(n) => setMonth(monthAt(month, n))}
        start={draft}
        end=""
        select={setDraft}
        minimum={minimum}
      />
      <footer>
        <button type="button" onClick={close}>
          Cancel
        </button>
        <button type="button" onClick={() => confirm(draft)}>
          OK
        </button>
      </footer>
    </dialog>
  );
}

export function TripDates({
  style,
  variables,
  onAction,
}: {
  style: CSSProperties;
  variables: DesignVariables;
  onAction: (actions: DesignAction[]) => void;
}) {
  const [field, setField] = useState<Field | null>(null);
  const start = variables['61:289'] ? String(variables.departureISO ?? '') : '';
  const end = variables['61:293'] ? String(variables.returnISO ?? '') : '';
  const today = keyOf(new Date());
  const minimum = field === 'return' && start > today ? start : today;
  function confirm(key: string) {
    const values: Record<string, string | boolean> =
      field === 'departure'
        ? { departureISO: key, '61:288': label(key), '61:289': true }
        : { returnISO: key, '61:292': label(key), '61:293': true };
    if (field === 'departure' && end && end < key)
      Object.assign(values, { returnISO: '', '61:292': 'Choose return date', '61:293': false });
    onAction(
      Object.entries(values).map(([variable, value]) => ({
        kind: 'SET_VARIABLE',
        variable,
        value,
      })),
    );
    setField(null);
  }
  const initial = (field === 'departure' ? start : end) || minimum;
  return (
    <div className="trip-date-controls" style={{ ...style, position: 'absolute' }}>
      {(['departure', 'return'] as const).map((kind) => {
        const date = kind === 'departure' ? start : end;
        return (
          <div key={kind}>
            <button type="button" className="date-trigger" onClick={() => setField(kind)}>
              <strong>{kind === 'departure' ? 'Departure date' : 'Return date'}</strong>
              <span>{date ? label(date) : 'Choose ' + kind + ' date'}</span>
            </button>
            {date && <Preview key={date} date={date} start={start} end={end} />}
          </div>
        );
      })}
      {field && (
        <Picker
          field={field}
          initial={initial < minimum ? minimum : initial}
          minimum={minimum}
          close={() => setField(null)}
          confirm={confirm}
        />
      )}
    </div>
  );
}
