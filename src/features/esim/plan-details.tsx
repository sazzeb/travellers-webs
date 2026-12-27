import { useState } from 'react';
import { CountryFlag } from '@/components/ui/country-flag';
import { carrier, describeAllowance, type EsimPlan, type PricedPlan } from './carrier';

export function activation(plan: EsimPlan) {
  if (plan.test)
    return 'Test service only. New plans start after test payment. Repeat bundles queue behind the same plan.';
  return plan.autostart === true
    ? 'Starts automatically on connection to a supported network with data roaming enabled.'
    : plan.autostart === false
      ? 'Automatic activation is off. Check the activation instructions before use.'
      : 'Activation timing not supplied by the carrier.';
}

export function cost(value: number, currency: string) {
  return (
    currency +
    ' ' +
    new Intl.NumberFormat('en-US', {
      style: 'decimal',
      minimumFractionDigits: 2,
      maximumFractionDigits: 3,
    }).format(value)
  );
}

export function PlanSummary({ plan }: { plan: PricedPlan }) {
  const price = plan.price;
  const data = plan.allowances.filter((a) => a.type === 'DATA');
  const gb =
    data.length === 1 && !data[0].unlimited && data[0].amount
      ? data[0].amount / (data[0].unit === 'BYTES' ? 1_000_000_000 : 1000)
      : 0;
  const voice = plan.allowances.filter((a) => a.type === 'VOICE');
  const sms = plan.allowances.filter((a) => a.type === 'SMS');
  return (
    <>
      <div className="sim-title">
        <div>
          <strong>{data.map(describeAllowance).join(' + ') || plan.name}</strong>
          <small>{plan.name}</small>
        </div>
        <div className="sim-price">
          <strong>{cost(price.amount, price.currency)}</strong>
          <small>Plan total</small>
        </div>
      </div>
      <div className="sim-facts">
        <span>
          {plan.days} {plan.days === 1 ? 'day' : 'days'}
        </span>
        <span>
          {plan.countries.length} {plan.countries.length === 1 ? 'destination' : 'destinations'}
        </span>
        {plan.speeds?.length ? <span>{plan.speeds.join(' / ')}</span> : null}
        <span>{voice.map(describeAllowance).join(' + ') || 'Cellular voice: not included'}</span>
        <span>{sms.map(describeAllowance).join(' + ') || 'SMS: not included'}</span>
      </div>
      <small>
        Average {cost(price.amount / plan.days, price.currency)} per plan day
        {gb > 0 ? ' · ' + cost(price.amount / gb, price.currency) + ' per GB' : ''}
      </small>
      <p>
        {activation(plan)}{' '}
        {plan.autorenew === false
          ? 'No automatic renewal.'
          : plan.autorenew === true
            ? 'Automatic renewal enabled.'
            : ''}
      </p>
    </>
  );
}

type Coverage = Pick<EsimPlan, 'networks' | 'networkSpeeds' | 'possibleNetworks'>;

export function PlanDetails({
  plan,
  names,
  route = [],
  total,
}: {
  plan: EsimPlan;
  names: Record<string, string>;
  route?: string[];
  total?: string;
}) {
  const [extra, setExtra] = useState<Coverage>();
  const [loading, setLoading] = useState(false);
  const [failed, setFailed] = useState(false);
  const [expanded, setExpanded] = useState(false);
  const [query, setQuery] = useState('');
  const coverage = extra ?? plan;
  const country = (code: string) => names[code] || code;
  const codes = plan.countries
    .slice()
    .sort(
      (a, b) =>
        Number(route.includes(b)) - Number(route.includes(a)) ||
        country(a).localeCompare(country(b)),
    );
  async function load() {
    if (loading || extra || plan.detailed) return;
    setLoading(true);
    setFailed(false);
    try {
      setExtra(await carrier<Coverage>('/coverage', { code: plan.code }));
    } catch {
      setFailed(true);
    } finally {
      setLoading(false);
    }
  }
  return (
    <details
      className="sim-details"
      onToggle={(event) => {
        const open = event.currentTarget.open;
        setExpanded(open);
        if (open && plan.countries.some((c) => !plan.networks[c]?.length)) void load();
      }}
    >
      <summary>Plan details, coverage & networks</summary>
      {expanded && (
        <>
          <dl>
            <dt>Validity</dt>
            <dd>
              {plan.days} {plan.days === 1 ? 'day' : 'days'} · {activation(plan)} Suspending service
              does not extend the end date.
            </dd>
            <dt>Included</dt>
            <dd>{plan.allowances.map(describeAllowance).join(' · ')}</dd>
            {!plan.allowances.some((a) => a.type === 'VOICE') && (
              <>
                <dt>Calls</dt>
                <dd>No cellular minutes listed. App calls and video use data.</dd>
              </>
            )}
            {!plan.allowances.some((a) => a.type === 'SMS') && (
              <>
                <dt>Texting</dt>
                <dd>No SMS allowance listed. Messaging apps use data.</dd>
              </>
            )}
            {plan.allowances.some((a) => a.type === 'DATA' && a.unlimited) && (
              <>
                <dt>Unlimited data</dt>
                <dd>
                  Fair-use limits may reduce speeds. The catalogue does not specify a guaranteed
                  streaming speed.
                </dd>
              </>
            )}
            <dt>Renewal</dt>
            <dd>
              {plan.autorenew === false
                ? 'One-time plan. Add a compatible bundle for more service.'
                : plan.autorenew
                  ? 'Automatic renewal enabled.'
                  : 'Not specified.'}
            </dd>
            <dt>Device</dt>
            <dd>
              {plan.test
                ? 'No device installation, phone number or real network service in test mode.'
                : 'Unlocked, eSIM-compatible phone. Use Wi-Fi to install. Keep data roaming off on this line until you want service.'}
            </dd>
            <dt>Plan ID</dt>
            <dd>
              {plan.code}
              {plan.profileName ? ' · ' + plan.profileName : ''}
            </dd>
          </dl>
          <strong>Covered destinations ({codes.length})</strong>
          {total && (
            <p>
              One {total} payment covers the entire bundle. Data is shared across destinations, not
              purchased per network.
            </p>
          )}
          <small>Network availability and speeds vary by location and device.</small>
          {loading && <p role="status">Loading roaming partners…</p>}
          {failed && (
            <p>
              Partner details unavailable.{' '}
              <button className="account-control" onClick={() => void load()}>
                Retry
              </button>
            </p>
          )}
          {codes.length > 8 && (
            <input
              aria-label="Filter covered destinations"
              type="search"
              placeholder="Find a country or network"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
            />
          )}
          <ul className="sim-networks">
            {codes
              .filter((c) =>
                [
                  country(c),
                  c,
                  ...(coverage.networks[c] ?? []),
                  ...Object.keys(coverage.possibleNetworks?.[c] ?? {}),
                ]
                  .join(' ')
                  .toLowerCase()
                  .includes(query.trim().toLowerCase()),
              )
              .map((c) => (
                <li key={c}>
                  <div className="sim-country-total">
                    <strong>
                      <CountryFlag code={c} />
                      {country(c)}
                      {route.includes(c) ? ' · Your route' : ''}
                    </strong>
                    {total && <small>Included in {total} total</small>}
                  </div>
                  {coverage.networks[c]?.length
                    ? coverage.networks[c].map((name) => (
                        <span key={name}>
                          {name} <small>{coverage.networkSpeeds?.[c]?.[name]?.join(' / ')}</small>
                        </span>
                      ))
                    : !loading && <span>Covered · network not specified</span>}
                  {Object.entries(coverage.possibleNetworks?.[c] ?? {}).map(([name, speeds]) => (
                    <span key={'possible:' + name}>
                      {name} · limited availability {speeds.join(' / ')}
                    </span>
                  ))}
                </li>
              ))}
          </ul>
        </>
      )}
    </details>
  );
}
