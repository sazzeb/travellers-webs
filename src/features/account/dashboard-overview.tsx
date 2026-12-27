import Link from 'next/link';
import { type ReactNode } from 'react';
import { Icon } from '@/components/ui/icon';
import { EsimSummary } from '../esim/esim-summary';
import type { Traveler } from '@/features/auth/platform-session';
import { CurrentTrip } from './current-trip';
import { BudgetButton, useBudget } from '../booking/wallet-context';
import type { SavedTrip } from './saved-trips';
import { inspiration, plannerAmount, type Planner, type Edit } from './planner';

function OverviewCard({
  title,
  children,
  href,
  action = 'Manage',
}: {
  title: string;
  children: ReactNode;
  href: string;
  action?: string;
}) {
  return (
    <section className="tw-card">
      <div className="tw-between">
        <h2>{title}</h2>
        <Link href={href}>
          {action}
          <Icon
            name="arrow"
            size={18}
            style={{ transform: action === 'Manage' ? 'rotate(-45deg)' : undefined }}
          />
        </Link>
      </div>
      {children}
    </section>
  );
}

export function BudgetCard({
  data,
  edit,
  expanded = false,
}: {
  data: Planner;
  edit: Edit;
  expanded?: boolean;
}) {
  const amount = plannerAmount(data.hidden);
  const budget = useBudget(data.spent);
  return (
    <section className="tw-wallet">
      <svg className="tw-waves" viewBox="0 0 400 320" preserveAspectRatio="none" aria-hidden="true">
        {Array.from({ length: 24 }, (_, i) => (
          <path
            key={i}
            d={`M100 ${365 - i * 5} Q295 ${320 - i * 13} 340 ${155 - i * 8} T460 ${65 - i * 6}`}
            fill="none"
            stroke="white"
            opacity=".19"
            strokeWidth=".8"
          />
        ))}
      </svg>
      <div className="tw-between">
        <strong>
          <Icon name="wallet" />
          Trip budget
          {budget?.mode === 'test' && ' · Stripe sandbox'}
        </strong>
        <button
          className="tw-pill"
          aria-label={data.hidden ? 'Show balance' : 'Hide balance'}
          onClick={() => edit({ hidden: !data.hidden })}
        >
          <Icon name={data.hidden ? 'lock' : 'eye'} size={18} />
        </button>
      </div>
      <div>
        Remaining budget<h2>{budget ? amount(budget.remaining) : '—'}</h2>
        <div className="tw-meter">
          <span
            style={{
              width:
                (data.hidden || !budget?.funded
                  ? 0
                  : Math.min(100, (100 * (budget.spent + budget.reserved)) / budget.funded)) + '%',
            }}
          />
        </div>
        {budget && (
          <div className="tw-between">
            <small>{amount(budget.spent)} spent</small>
            {budget.reserved > 0 && <small>{amount(budget.reserved)} reserved</small>}
            <small>{amount(budget.funded)} budget</small>
          </div>
        )}
      </div>
      <div className="tw-row">
        {expanded ? (
          <Link className="tw-btn" href="#funds">
            <Icon name="plus" size={17} />
            Manage funds
          </Link>
        ) : (
          <BudgetButton>
            <Icon name="plus" size={17} />
          </BudgetButton>
        )}
        <Link className="tw-pill" href={expanded ? '/account' : '/account/wallet'}>
          {expanded ? 'Overview' : 'Open wallet'} <Icon name="arrow" size={18} />
        </Link>
      </div>
    </section>
  );
}

function TravelCrew({ friends }: { friends: Planner['friends'] }) {
  if (!friends.length) return null;
  return (
    <div className="tw-avatars" aria-label={friends.map((f) => f.name).join(', ')}>
      {friends.slice(0, 3).map(({ name: friend }, index) => (
        <span key={index} title={friend}>
          {friend
            .trim()
            .split(/\s+/)
            .slice(0, 2)
            .map((part) => part[0])
            .join('')
            .toUpperCase()}
        </span>
      ))}
      {friends.length > 3 && <span>+{friends.length - 3}</span>}
    </div>
  );
}

type OverviewProps = {
  data: Planner;
  edit: Edit;
  trip?: SavedTrip;
  today: string;
};

export function TripHero({
  data,
  trip,
  today,
  expanded = false,
}: Omit<OverviewProps, 'edit'> & { expanded?: boolean }) {
  const chosen = trip ?? inspiration;
  const active = chosen.days.findIndex((day) => day.date === today);
  const start = chosen.days[0]?.date;
  const end = chosen.days.at(-1)?.date;
  const dates =
    start && end && Number.isFinite(Date.parse(start)) && Date.parse(end) >= Date.parse(start)
      ? new Intl.DateTimeFormat('en-US', {
          month: 'short',
          day: 'numeric',
          year: 'numeric',
          timeZone: 'UTC',
        }).formatRange(new Date(start), new Date(end))
      : '';
  return (
    <section className="tw-hero" aria-label="Featured trip">
      {chosen.image && (
        <img
          alt=""
          referrerPolicy="no-referrer"
          src={chosen.image}
          onError={(event) => {
            event.currentTarget.hidden = true;
          }}
        />
      )}
      <div className="tw-between">
        <strong>
          <Icon name="plane" size={18} />
          {trip ? (active >= 0 ? 'Current trip' : 'Saved trip') : 'Trip inspiration'}
        </strong>
        <TravelCrew friends={data.friends} />
      </div>
      <div>
        <small>
          {chosen.country} {dates && '　/　' + dates}
        </small>
        <h2>{chosen.destination}</h2>
        <div className="tw-between">
          <span>
            <Icon name="calendar" size={19} />
            {trip
              ? active >= 0
                ? 'Day ' + (active + 1) + ' of ' + chosen.days.length
                : chosen.name
              : 'One-day itinerary'}
          </span>
          <Link href={expanded ? '#itinerary' : '/account/trips'} className="tw-btn">
            View trip <Icon name="arrow" size={18} style={{ transform: 'rotate(-45deg)' }} />
          </Link>
        </div>
      </div>
    </section>
  );
}

export function DashboardOverview({
  data,
  edit,
  trip,
  today,
  now,
  account,
}: OverviewProps & {
  now: Date;
  account: Traveler & { scope?: string };
}) {
  return (
    <div className="tw-summary">
      <div className="tw-stack">
        <TripHero {...{ data, trip, today }} />
        {trip ? (
          <CurrentTrip
            key={JSON.stringify([account.id, trip.id, trip.savedAt])}
            user={account.id}
            scope={account.scope ?? ''}
            now={now}
            trip={trip}
            dashboard={{ compact: data.compact }}
          />
        ) : (
          <OverviewCard title="Sample itinerary" href="/account/trips" action="View all">
            {inspiration.days[0].stops.map((stop, index) => (
              <Link className="tw-stop" key={index} href={'/account/trips#stop-' + index}>
                {stop.image && !data.compact ? (
                  <img
                    src={stop.image}
                    referrerPolicy="no-referrer"
                    alt=""
                    onError={(e) => {
                      e.currentTarget.hidden = true;
                    }}
                  />
                ) : (
                  <Icon name="pin" />
                )}
                <span>
                  <strong>{stop.name}</strong>
                  <small>{stop.info}</small>
                </span>
                <Icon name="chevron" size={18} />
              </Link>
            ))}
          </OverviewCard>
        )}
      </div>
      <div className="tw-stack">
        <BudgetCard data={data} edit={edit} />
        <OverviewCard title="My eSIM" href="/account/esim">
          <EsimSummary />
        </OverviewCard>
        <OverviewCard title="Travel crew" href="/account/friends">
          <div className="tw-row tw-crew">
            <span>
              <Icon name="friends" size={22} />
            </span>
            <div>
              <strong>
                {data.friends.length} companion{data.friends.length === 1 ? '' : 's'}
              </strong>
              <small>
                {data.friends.map((f) => f.name).join(', ') || 'Add your travel companions.'}
              </small>
            </div>
            <TravelCrew friends={data.friends} />
          </div>
        </OverviewCard>
        {data.reminders && (
          <OverviewCard title="Next payment" href="/account/wallet" action="Wallet">
            {data.bills[0] ? (
              <div className="tw-between tw-item">
                <div>
                  <strong>{data.bills[0].name}</strong>
                  <small>{data.bills[0].date}</small>
                </div>
                <strong>{plannerAmount(data.hidden)(data.bills[0].amount)}</strong>
              </div>
            ) : (
              <p>All caught up</p>
            )}
          </OverviewCard>
        )}
      </div>
    </div>
  );
}
