'use client';

import { SectionCard, SectionColumns } from '../account/section-controls';
import type { SavedTrip } from '../account/saved-trips';
import { bookings } from '../booking/orders';
import { formatPlanPrice } from './carrier';
import { Line } from './line';
import { PlanDetails } from './plan-details';
import { startEsimCheckout } from './esim-checkout';
import { PlanFinder } from './plan-finder';
import { useEsimAccount } from './use-esim-account';

import './esim.scss';

type EsimPageProps = { trips: SavedTrip[]; hidden: boolean };

export function EsimPage(props: EsimPageProps) {
  const { trips, hidden } = props;
  const { account, busy, error, notice, setSelected, line, reload, run, buy } = useEsimAccount();
  return (
    <div className="esim-account">
      <div className="sim-header">
        <div>
          <small>TRAVELWISE · MOBILE</small>
          <h2>One line, multiple trips</h2>
          <p>
            {account?.test
              ? 'Explore plans and manage test subscriptions across trips.'
              : 'Keep your eSIM installed and add compatible plans as you travel.'}
          </p>
        </div>
        <button
          className="account-control"
          disabled={busy}
          onClick={() =>
            void run(async () => {
              await reload();
            })
          }
        >
          Reload account
        </button>
      </div>
      {account?.test && (
        <p className="sim-review">
          <strong>Test subscriptions</strong>
          Use Stripe test checkout or your test wallet. No real charges, phone service or device
          installation.
        </p>
      )}
      {(error || notice || busy) && (
        <p className="sim-message" role={error ? 'alert' : 'status'}>
          {error || notice || 'Checking your eSIM…'}
        </p>
      )}
      {account ? (
        <SectionColumns
          left={
            <>
              {line && (
                <Line
                  key={line.id}
                  {...{ account, line, busy, run, reload, setSelected, hidden }}
                />
              )}
              <PlanFinder
                key={'planner:' + line?.id}
                defaultProfile={line?.snapshot?.state === 'deactivated' ? undefined : line?.id}
                {...{ account, trips, busy, run, buy, hidden }}
              />
            </>
          }
          right={
            <>
              {account.test ? (
                <SectionCard title="How test subscriptions work">
                  <p>
                    Choose a bundle, review the price and confirm payment. One payment covers every
                    listed country.
                  </p>
                  <p>
                    After payment, check your test line, allowances and expiry here. You can turn it
                    off and on, or add another bundle.
                  </p>
                </SectionCard>
              ) : (
                <SectionCard title="Connect on arrival">
                  <ol>
                    <li>
                      On Wi-Fi, install the eSIM on an unlocked, compatible phone. Keep it installed
                      between trips.
                    </li>
                    <li>
                      Select it for mobile data. Enable roaming on this line only, and use automatic
                      network selection. Turn off data switching to avoid home-line charges.
                    </li>
                    <li>
                      In a covered country, your phone connects to a partner network when available.
                      If it doesn’t, check coverage and select a listed network in phone settings.
                    </li>
                  </ol>
                  <small>
                    Plan validity and carrier inactivity rules still apply. Suspension does not
                    pause expiry.
                  </small>
                </SectionCard>
              )}
              <SectionCard title="Plan history">
                {!account.orders.length && <p>No plans purchased yet.</p>}
                {account.orders.map((o) => (
                  <article className="sim-receipt" key={o.id}>
                    <strong>{o.plan.name}</strong>
                    <p>
                      {new Date(o.created).toLocaleDateString()} · {account.test && 'Test · '}
                      {o.status}
                      {o.method && ' · ' + (o.method === 'stripe' ? 'Stripe' : 'Wallet')}
                      {!hidden && ' · ' + formatPlanPrice(o.amount)}
                    </p>
                    {o.profile && (
                      <small>
                        eSIM ••{account.profiles.find((p) => p.id === o.profile)?.suffix}
                      </small>
                    )}
                    <PlanDetails
                      plan={o.plan}
                      names={account.countries}
                      total={hidden ? undefined : formatPlanPrice(o.amount)}
                    />
                    {account.test && o.status === 'checkout' && (
                      <div className="sim-chips">
                        <button
                          disabled={busy}
                          onClick={() => void run(() => startEsimCheckout(o.id))}
                        >
                          Resume checkout
                        </button>
                        <button
                          disabled={busy}
                          onClick={() =>
                            void run(async () => {
                              await bookings('/refresh', { id: o.id });
                              await reload();
                            })
                          }
                        >
                          Check payment
                        </button>
                      </div>
                    )}
                    {o.status === 'processing' &&
                      (o.traceable ? (
                        <button
                          className="account-control"
                          disabled={busy}
                          onClick={() => void run(() => buy(o.id))}
                        >
                          Check order
                        </button>
                      ) : (
                        <small>
                          Funds reserved. If unresolved, contact support with order {o.id}. Do not
                          buy again.
                        </small>
                      ))}
                  </article>
                ))}
              </SectionCard>
            </>
          }
        />
      ) : (
        !error && <p>Loading your eSIM account…</p>
      )}
    </div>
  );
}
