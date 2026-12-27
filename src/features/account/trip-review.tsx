import { currencyFormatter } from '@/lib/currency';
import { useState } from 'react';
import { Icon } from '@/components/ui/icon';
import { firstInterest, labels, icons, type ReviewField } from './trip-steps';

import './trip-review.scss';

export function TripReview({
  choices,
  issue,
  from,
  to,
  go,
}: {
  choices: ReviewField[][];
  issue: string;
  from: string;
  to: string;
  go: (index: number) => void;
}) {
  const [tab, setTab] = useState(0);
  const tabs = [choices.slice(0, firstInterest), choices.slice(firstInterest)];
  const counts = tabs.map((sections) => sections.filter((items) => items.length).length);
  const field = (index: number, label: string) =>
    choices[index].find((item) => item.label === label)?.value ?? '';
  const currency = field(3, 'Currency').match(/^[A-Z]{3}\b/)?.[0] ?? 'USD';
  const budget = currencyFormatter(currency);
  function display(index: number, value: string) {
    if (index === 1 && /^\d{4}-\d{2}-\d{2}$/.test(value)) {
      return new Date(value).toLocaleDateString('en-US', {
        month: 'short',
        day: 'numeric',
        year: 'numeric',
        timeZone: 'UTC',
      });
    }
    return index === 3 && /^\d+$/.test(value) ? budget.format(Number(value)) : value;
  }
  const stats = [
    [
      'Travel dates',
      [field(1, 'Departure date'), field(1, 'Return date')]
        .filter(Boolean)
        .map((date) => display(1, date))
        .join(' – '),
    ],
    ['Travel party', field(2, 'Party type')],
    ['Budget', display(3, field(3, 'Maximum budget'))],
  ];
  return (
    <section className="trip-review">
      <div className="review-ticket">
        <div className="review-route">
          <div>
            <small>Leaving from</small>
            <b>{from}</b>
          </div>
          <span aria-hidden="true">
            <svg viewBox="0 0 24 24" width="21" height="21" fill="currentColor">
              <path d="M22 11 14 8 9 1H6l3 8-6 1-2-3H0l1 5-1 5h1l2-3 6 1-3 8h3l5-7 8-3q3-1 0-2Z" />
            </svg>
          </span>
          <div>
            <small>Destination</small>
            <b>{to}</b>
          </div>
        </div>
        <div className="review-stats">
          {stats.map(([title, value], i) => (
            <button key={title} onClick={() => go(i + 1)} aria-label={'Change ' + labels[i + 1]}>
              <small>
                <Icon name={icons[i + 1]} size={16} />
                {title}
              </small>
              <strong>{value || 'Add details'}</strong>
            </button>
          ))}
        </div>
      </div>
      <div role="status" className="review-status">
        <Icon name={issue ? 'list' : 'check'} size={16} />
        <strong>{issue || 'Ready to search'}</strong>
        <span>
          {counts[0] + counts[1]} of {choices.length} sections filled
        </span>
      </div>
      <div className="review-tabs">
        {['Trip basics', 'Interests & needs'].map((name, i) => (
          <button key={name} aria-pressed={tab === i} onClick={() => setTab(i)}>
            {name} <span>{counts[i]}</span>
          </button>
        ))}
      </div>
      <div className="review-rows" key={tab}>
        {tabs[tab].map((items, index) => {
          const i = tab === 0 ? index : index + tabs[0].length;
          return (
            <article key={labels[i]}>
              <span className="review-icon">
                <Icon name={icons[i]} />
              </span>
              <div>
                <strong>{labels[i]}</strong>
                {items.length ? (
                  <dl>
                    {items.map(({ label, value }) => (
                      <div key={label}>
                        <dt>{label}</dt>
                        <dd>{display(i, value)}</dd>
                      </div>
                    ))}
                  </dl>
                ) : (
                  <p>No selections</p>
                )}
              </div>
              <button onClick={() => go(i)} aria-label={'Edit ' + labels[i]}>
                Edit
              </button>
            </article>
          );
        })}
      </div>
    </section>
  );
}
