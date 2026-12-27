import { PlanCheckoutReview } from './plan-checkout-review';
import { useState } from 'react';
import { SectionCard } from '../account/section-controls';
import type { SavedTrip } from '../account/saved-trips';
import { CountryFlag } from '@/components/ui/country-flag';
import {
  carrier,
  getLineCoverage,
  formatPlanPrice,
  findPlans,
  type EsimPlanSearch,
  type EsimAccount,
  type EsimPlan,
  type EsimQuote,
} from './carrier';
import { CountryPicker } from './country-picker';
import { cost, PlanDetails, PlanSummary } from './plan-details';
import { startEsimCheckout } from './esim-checkout';

type RunPlanAction = (task: () => Promise<void>) => Promise<void>;

export function PlanFinder({
  account,
  defaultProfile,
  trips,
  busy,
  run,
  buy,
  hidden,
}: {
  account: EsimAccount;
  defaultProfile?: string;
  trips: SavedTrip[];
  busy: boolean;
  run: RunPlanAction;
  buy: (id: string) => Promise<void>;
  hidden: boolean;
}) {
  const list = Object.entries(account.countries).sort((a, b) => a[1].localeCompare(b[1]));
  const [countries, setCountries] = useState<string[]>([]);
  const [days, setDays] = useState('14');
  const [voice, setVoice] = useState(false);
  const [sms, setSms] = useState(false);
  const [profile, setProfile] = useState(defaultProfile ?? '');
  const [results, setPlans] = useState<EsimPlanSearch>();
  const plans = results?.plans;
  const covered = (plan: EsimPlan) => countries.filter((code) => plan.countries.includes(code));
  const skipped = (plan: EsimPlan) => countries.filter((code) => !plan.countries.includes(code));
  const names = (codes: string[]) => codes.map((code) => account.countries[code]).join(', ');
  const first = plans?.[0];
  const partial = first && skipped(first).length > 0;
  const excluded = countries.filter(
    (code) => !plans?.some((plan) => plan.countries.includes(code)),
  );
  const [offer, setOffer] = useState<{ plan: EsimPlan; quote: EsimQuote }>();
  const [limit, setLimit] = useState(8);
  function reset() {
    setOffer(undefined);
    setPlans(undefined);
    setLimit(8);
  }
  function include(code: string) {
    if (code && !countries.includes(code)) {
      reset();
      setCountries([...countries, code]);
    }
  }
  const baseRoute = { countries, days: Number(days), ...(account.test && { test: true }) };
  const route = { ...baseRoute, voice, ...(sms && { sms }) };
  function search(allServices = false, destinations = countries) {
    reset();
    setCountries(destinations);
    if (allServices) {
      setVoice(false);
      setSms(false);
    }
    void run(async () =>
      setPlans(
        await findPlans({
          ...(allServices ? { ...baseRoute, voice: false } : route),
          countries: destinations,
        }),
      ),
    );
  }
  const pending = account.orders.some((o) => o.status === 'processing');
  const existing = account.profiles.filter(
    (p) =>
      countries.length &&
      getLineCoverage(account, p).some((plan) =>
        countries.every((c) => plan.countries.includes(c)),
      ),
  );
  return (
    <SectionCard title="Find a plan for your route">
      <div className="tw-panel">
        <p>
          Include any stopovers where you need service. If no plan covers your whole route, we’ll
          show plans that cover the most countries for your full trip.
        </p>
        <form
          onSubmit={(e) => {
            e.preventDefault();
            search();
          }}
        >
          <fieldset disabled={busy} className="sim-fields">
            <CountryPicker
              countries={list.filter(([code]) => !countries.includes(code))}
              onAdd={include}
            />
            {!!trips.length && (
              <div className="sim-chips">
                {trips.map((t) => {
                  const code = list.find(
                    ([c, n]) =>
                      c === t.country.toUpperCase() || n.toLowerCase() === t.country.toLowerCase(),
                  )?.[0];
                  return code && !countries.includes(code) ? (
                    <button
                      key={t.id}
                      type="button"
                      className="account-control"
                      onClick={() => include(code)}
                    >
                      + {t.destination} · <CountryFlag code={code} />
                      {t.country}
                    </button>
                  ) : null;
                })}
              </div>
            )}
            {!!countries.length && (
              <div className="sim-chips">
                {countries.map((code) => (
                  <button
                    type="button"
                    key={code}
                    aria-label={'Remove ' + account.countries[code]}
                    onClick={() => {
                      reset();
                      setCountries(countries.filter((c) => c !== code));
                    }}
                  >
                    <CountryFlag code={code} />
                    {account.countries[code]} ×
                  </button>
                ))}
              </div>
            )}
            <label>
              Travel days
              <input
                type="number"
                required
                min="1"
                max="365"
                value={days}
                onChange={(e) => {
                  reset();
                  setDays(e.target.value);
                }}
              />
            </label>
            <label className="sim-check">
              <input
                type="checkbox"
                checked={voice}
                onChange={(e) => {
                  reset();
                  setVoice(e.target.checked);
                }}
              />
              {account.test ? 'Test cellular voice' : 'Include cellular voice minutes'}
            </label>
            <label className="sim-check">
              <input
                type="checkbox"
                checked={sms}
                onChange={(e) => {
                  reset();
                  setSms(e.target.checked);
                }}
              />
              {account.test ? 'Test SMS' : 'Include SMS texts'}
            </label>
            <small>
              {account.test
                ? 'For data-only bundles, these options simulate 60 voice minutes and 100 SMS at no extra test cost. They do not add carrier service.'
                : 'All plans include mobile data. App calls, messaging, music and video use data.'}
            </small>
            {account.profiles.length > 0 && (
              <label>
                {account.test ? 'Test line' : 'Install on'}
                <select
                  value={profile}
                  onChange={(e) => {
                    setProfile(e.target.value);
                    setOffer(undefined);
                  }}
                >
                  {account.profiles.map((p) => (
                    <option key={p.id} value={p.id} disabled={p.snapshot?.state === 'deactivated'}>
                      Reuse eSIM ••{p.suffix}
                    </option>
                  ))}
                  <option value="">New eSIM</option>
                </select>
              </label>
            )}
            <button className="tw-btn" disabled={!countries.length || !account.connected}>
              {results ? 'Refresh prices' : 'Find plans'}
              {countries.length
                ? ' · ' + countries.length + (countries.length === 1 ? ' country' : ' countries')
                : ''}
            </button>
          </fieldset>
        </form>
        {existing.map((p) => (
          <p key={p.id} className="sim-review">
            eSIM ••{p.suffix} already lists all these countries. Check service, remaining allowances
            and expiry before buying another plan.
          </p>
        ))}
        {!account.connected ? (
          <p role="status">Carrier plans are not connected yet. Purchases are unavailable.</p>
        ) : !account.sales ? (
          <p role="status">Browsing only. Checkout is not configured.</p>
        ) : null}
        {results && !plans?.length && (
          <div className="sim-review" role="status">
            <strong>
              {countries.length === 1
                ? `${names(countries)} is not covered by any matching plan for ${days} ${days === '1' ? 'day' : 'days'}.`
                : 'No matching plan covers any selected country for the full trip.'}
            </strong>
            {(voice || sms) && (
              <>
                <p>
                  No plan includes{' '}
                  {[voice && 'cellular voice', sms && 'SMS'].filter(Boolean).join(' and ')} for this
                  route and duration.
                </p>
                <button className="account-control" disabled={busy} onClick={() => search(true)}>
                  Show all data plans
                </button>
              </>
            )}
            {!!results.nearby.length && (
              <>
                <p>
                  Nearby countries with matching plans. These plans do not cover {names(countries)}.
                </p>
                <div className="sim-chips">
                  {results.nearby.map((code) => (
                    <button key={code} disabled={busy} onClick={() => search(false, [code])}>
                      <CountryFlag code={code} />
                      Search {account.countries[code]} instead
                    </button>
                  ))}
                </div>
              </>
            )}
          </div>
        )}
        {partial && (
          <div className="sim-review" role="status">
            <strong>
              Partial coverage · {covered(first).length} of {countries.length} countries
            </strong>
            {excluded.length > 0 ? (
              <>
                <p>
                  Skipped: {names(excluded)}. No plan shown covers {names(excluded)}.
                </p>
                <div className="sim-chips">
                  {excluded.map((code) => (
                    <button key={code} disabled={busy} onClick={() => search(false, [code])}>
                      <CountryFlag code={code} />
                      Search {account.countries[code]} separately
                    </button>
                  ))}
                </div>
              </>
            ) : (
              <p>Coverage varies by plan. Check which countries each plan skips.</p>
            )}
          </div>
        )}
        {!!plans?.length && (
          <div>
            <strong>
              {plans.length} matching {plans.length === 1 ? 'plan' : 'plans'} · Lowest price first
            </strong>
            <small>
              Catalogue prices cover one plan, not a daily charge. The final price is checked before
              payment.
            </small>
            {!plans.some((p) => p.allowances.some((a) => a.type !== 'DATA')) && (
              <p>
                These plans do not include cellular voice or SMS. Use internet calling and messaging
                apps over data.
              </p>
            )}
          </div>
        )}
        {plans?.slice(0, limit).map((plan) => (
          <article key={plan.code} className="sim-offer">
            <PlanSummary plan={plan} />
            {partial && (
              <div className="sim-review">
                <strong>Covered on your route: {names(covered(plan))}</strong>
                <p>Not covered: {names(skipped(plan))}</p>
              </div>
            )}
            {account.sales && plan.price.currency !== 'USD' && (
              <p>Checkout requires a USD price.</p>
            )}
            {account.sales &&
              plan.price.currency === 'USD' &&
              (offer?.plan === plan ? (
                <PlanCheckoutReview
                  plan={plan}
                  quote={offer.quote}
                  profileLabel={
                    profile
                      ? 'Add to ••' + account.profiles.find((p) => p.id === profile)?.suffix
                      : 'New eSIM'
                  }
                  testMode={!!account.test}
                  hidden={hidden}
                  busy={busy}
                  paymentDisabled={busy || pending}
                  onCancel={() => setOffer(undefined)}
                  onStripePayment={() => void run(() => startEsimCheckout(offer.quote.id))}
                  onWalletPayment={() =>
                    void run(async () => {
                      setOffer(undefined);
                      await buy(offer.quote.id);
                    })
                  }
                />
              ) : (
                <button
                  className="tw-btn"
                  disabled={busy || pending}
                  onClick={() =>
                    void run(async () => {
                      setOffer(undefined);
                      const quote = await carrier<EsimQuote>('/quote', {
                        ...route,
                        countries: covered(plan),
                        code: plan.code,
                        profile: profile || null,
                      });
                      setOffer({ plan, quote });
                    })
                  }
                >
                  {account.test ? 'Subscribe in test mode' : 'Subscribe'} ·{' '}
                  {cost(plan.price.amount, plan.price.currency)}
                </button>
              ))}
            <PlanDetails
              plan={plan}
              names={account.countries}
              route={covered(plan)}
              total={
                offer?.plan === plan
                  ? formatPlanPrice(offer.quote.amount)
                  : cost(plan.price.amount, plan.price.currency)
              }
            />
          </article>
        ))}
        {plans && plans.length > limit && (
          <button className="account-control" onClick={() => setLimit(limit + 8)}>
            More plans
          </button>
        )}
      </div>
    </SectionCard>
  );
}
